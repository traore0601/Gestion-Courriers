import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Mail, FileText, Download, Calendar, Loader, X, Eye, RefreshCw } from 'lucide-react';
import { authFetch, marquerCourrierEntrantLu } from '../../api/apiClient.js';
import { useAuth } from '../../context/AuthContext.jsx';

// Rafraîchissement automatique de la liste (ms)
const AUTO_REFRESH_MS = 30000;

// Mémoire locale « lu » pour les courriers reçus en copie (ampliateur)
const STORAGE_KEY_PREFIX = 'boite_reception_dg_lus_v2_';

function getReadKey(c) {
  return `entrant-${c.id}@${c.date_creation || c.date_transmission || ''}`;
}

function loadReadIds(userKey) {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${userKey}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveReadIds(userKey, ids) {
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${userKey}`, JSON.stringify(ids));
  } catch {
    // stockage local indisponible : on ignore
  }
}

const STATUT_LABELS = {
  arrive: 'Arrivé',
  a_assigner: 'À assigner',
  transmis: 'Transmis',
  en_cours: 'En cours de traitement',
  en_attente: 'En attente de précision',
  traite: 'Traité',
  archive: 'Archivé',
};

/** « Non lu » est prioritaire sur le statut serveur (qui vaut « transmis » à l'arrivée). */
function getStatutAffiche(c, estLu) {
  if (!estLu) return 'Non lu';
  if (c.statut === 'traite' || c.statut === 'archive') return STATUT_LABELS[c.statut];
  if (c.statut === 'en_attente') return STATUT_LABELS.en_attente;
  return 'En cours de traitement';
}

function getStatutBadge(label) {
  switch (label) {
    case 'Non lu':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Traité':
    case 'Archivé':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'En attente de précision':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    default:
      return 'bg-amber-50 text-amber-800 border-amber-200';
  }
}

const PRIORITE_LABELS = {
  normale: 'Normale',
  importante: 'Importante',
  urgente: 'Urgente',
  tres_urgente: 'Très urgente',
};

const BoitedeReception = () => {
  const { user } = useAuth();
  const userKey = user?.id || user?.email || 'default';

  const [courriers, setCourriers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('Tout');
  const [selected, setSelected] = useState(null);
  const [readIds, setReadIds] = useState(() => loadReadIds(userKey));
  const [erreur, setErreur] = useState(null);
  const isFetchingRef = useRef(false);

  useEffect(() => {
    setReadIds(loadReadIds(userKey));
  }, [userKey]);

  const monPersonnelId = useMemo(() => {
    const p = user?.personnel;
    const id = typeof p === 'object' && p !== null ? p.id : p;
    return id != null ? Number(id) : null;
  }, [user]);

  const fetchCourriersRecus = useCallback(async ({ silent = false } = {}) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    if (!silent) setLoading(true);
    try {
      const response = await authFetch('http://127.0.0.1:8000/api/courriers-entrants/');
      if (response.ok) {
        const data = await response.json();
        const list = Array.isArray(data) ? data : data?.results || [];
        setCourriers(list);
        setSelected((prev) => (prev ? list.find((c) => c.id === prev.id) || prev : prev));
      } else if (!silent) {
        setErreur('Impossible de charger les courriers reçus.');
      }
    } catch (error) {
      console.error('Erreur réseau :', error);
      if (!silent) setErreur('Erreur réseau : impossible de contacter le serveur.');
    } finally {
      if (!silent) setLoading(false);
      isFetchingRef.current = false;
    }
  }, []);

  // Chargement initial + rafraîchissement automatique
  useEffect(() => {
    fetchCourriersRecus();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') fetchCourriersRecus({ silent: true });
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(intervalId);
  }, [fetchCourriersRecus]);

  /** Le DG est-il le destinataire PRINCIPAL de ce courrier ? */
  const isDestinatairePrincipal = (c) =>
    monPersonnelId != null && c?.personnel != null && Number(c.personnel) === monPersonnelId;

  /** Reçu en copie uniquement → consultation seule */
  const isAmpliateur = (c) =>
    !isDestinatairePrincipal(c) &&
    monPersonnelId != null &&
    Boolean(c.ampliateurs_details?.some((amp) => Number(amp.personnel) === monPersonnelId));

  /**
   * Lu / non lu :
   *  - destinataire principal → uniquement le serveur (est_lu)
   *  - ampliateur → mémoire locale du navigateur
   */
  const isCourrierLu = (c) => {
    if (isDestinatairePrincipal(c)) return Boolean(c.est_lu);
    return readIds.includes(getReadKey(c));
  };

  const applyPatch = (id, patch) => {
    setCourriers((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    setSelected((prev) => (prev?.id === id ? { ...prev, ...patch } : prev));
  };

  const markAsRead = (c) => {
    if (isCourrierLu(c)) return;

    if (isDestinatairePrincipal(c)) {
      applyPatch(c.id, { est_lu: true }); // affichage immédiat
      marquerCourrierEntrantLu(c.id)
        .then((maj) => {
          setErreur(null);
          applyPatch(c.id, {
            est_lu: Boolean(maj?.est_lu),
            date_lecture: maj?.date_lecture || null,
          });
        })
        .catch((err) => {
          console.error(err);
          applyPatch(c.id, { est_lu: false });
          setErreur(err.message);
        });
      return;
    }

    const next = Array.from(new Set([...readIds, getReadKey(c)]));
    setReadIds(next);
    saveReadIds(userKey, next);
  };

  const ouvrirCourrier = (c) => {
    setSelected(c);
    markAsRead(c);
  };

  const getBadgePriorite = (p) => {
    switch (p?.toLowerCase()) {
      case 'tres_urgente':
      case 'urgente':
        return 'bg-red-600 text-white';
      case 'importante':
        return 'bg-amber-600 text-white';
      default:
        return 'bg-blue-600 text-white';
    }
  };

  const nonLusCount = courriers.filter((c) => !isCourrierLu(c)).length;

  // Filtrage selon l'onglet
  const filteredCourriers = courriers.filter((c) => {
    const lu = isCourrierLu(c);
    if (filter === 'Non lus') return !lu;
    if (filter === 'Urgent') return c.priorite === 'urgente' || c.priorite === 'tres_urgente';
    if (filter === 'En cours') return lu && getStatutAffiche(c, lu) === 'En cours de traitement';
    if (filter === 'À traiter') return !lu || c.statut === 'a_assigner' || c.statut === 'arrive';
    return true;
  });

  return (
    <div className="w-full">
      <main className={`w-full transition-all ${selected ? 'lg:pr-[440px]' : ''}`}>
        <div className="p-4 border-b border-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-800">Courriers Reçus</h2>
              {nonLusCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-600 text-white tabular-nums">
                  {nonLusCount} non lu(s)
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => fetchCourriersRecus()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 hover:bg-slate-200/70 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
              Actualiser
            </button>
          </div>

          {erreur && (
            <div className="flex items-center justify-between gap-3 px-3 py-2 bg-rose-50 border border-rose-200 border-l-4 border-l-rose-600 text-rose-900 text-xs font-medium">
              <span>{erreur}</span>
              <button
                type="button"
                onClick={() => setErreur(null)}
                className="p-1 hover:bg-rose-100 cursor-pointer"
                aria-label="Fermer le message"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex space-x-3 text-xs">
            {['Tout', 'Non lus', 'Urgent', 'En cours', 'À traiter'].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={`font-semibold cursor-pointer ${
                  filter === item
                    ? 'text-red-600 border-b-2 border-red-600'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                [{item}]
              </button>
            ))}
          </div>
        </div>

        {/* Tableau */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center items-center p-8 text-slate-500 gap-2">
              <Loader className="w-5 h-5 animate-spin" />
              <span>Chargement des courriers reçus...</span>
            </div>
          ) : filteredCourriers.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs">
              Aucun courrier trouvé pour cette sélection.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold sticky top-0">
                <tr>
                  <th className="p-3">Date du Courrier</th>
                  <th className="p-3">Expéditeur</th>
                  <th className="p-3">Objet</th>
                  <th className="p-3">Numéro d'Ordre / Réf.</th>
                  <th className="p-3">Rôle</th>
                  <th className="p-3">Priorité</th>
                  <th className="p-3">Pièces Jointes</th>
                  <th className="p-3">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredCourriers.map((c) => {
                  const enCopie = isAmpliateur(c);
                  const lu = isCourrierLu(c);
                  const statut = getStatutAffiche(c, lu);
                  const isSelected = selected?.id === c.id;
                  const rowBg = isSelected
                    ? 'bg-blue-100/80'
                    : !lu
                      ? 'bg-blue-50/75 hover:bg-blue-100/60'
                      : 'bg-white hover:bg-slate-50';
                  const weight = !lu ? 'font-bold text-slate-900' : 'font-medium text-slate-700';

                  return (
                    <tr
                      key={c.id}
                      onClick={() => ouvrirCourrier(c)}
                      className={`transition cursor-pointer ${rowBg}`}
                      title="Cliquez pour ouvrir le courrier"
                    >
                      <td className="p-3 whitespace-nowrap text-slate-600">
                        <span className="flex items-center gap-1.5">
                          {!lu && <span className="w-1.5 h-1.5 bg-blue-600 inline-block shrink-0" />}
                          <span className={weight}>{c.date}</span>
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`flex items-center gap-1.5 ${weight}`}>
                          <Mail className="w-3.5 h-3.5 text-slate-400" /> {c.nom_expediteur} (
                          {c.structure_expediteur || 'N/A'})
                        </span>
                      </td>
                      <td className={`p-3 ${weight}`}>{c.objet}</td>
                      <td className={`p-3 ${weight}`}>{c.reference || c.numero_ordre}</td>
                      <td className="p-3">
                        {enCopie ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700">
                            Ampliateur (Copie)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-green-100 text-green-700">
                            Destinataire
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${getBadgePriorite(c.priorite)}`}
                        >
                          {PRIORITE_LABELS[c.priorite] || c.priorite}
                        </span>
                      </td>
                      <td className="p-3" onClick={(e) => e.stopPropagation()}>
                        {c.pieces_jointes && c.pieces_jointes.length > 0 ? (
                          <div className="flex flex-col gap-1">
                            {c.pieces_jointes.map((pj) => (
                              <a
                                key={pj.id}
                                href={pj.url_complete}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => markAsRead(c)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 border border-slate-300 rounded hover:bg-slate-200 cursor-pointer text-[10px]"
                              >
                                <FileText className="w-3 h-3 text-blue-600" />
                                <span className="font-semibold text-slate-700 truncate max-w-[100px]">
                                  {pj.nom_original}
                                </span>
                                <Download className="w-3 h-3 text-slate-500" />
                              </a>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[10px]">Aucune</span>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-block px-2 py-0.5 border text-[10px] uppercase tracking-wide ${getStatutBadge(
                            statut
                          )} ${!lu ? 'font-bold' : 'font-semibold'}`}
                        >
                          {statut}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* Panneau de détail */}
      {selected && (
        <aside className="fixed top-0 right-0 w-full sm:w-[440px] h-full bg-white shadow-2xl border-l border-slate-300 z-50 flex flex-col text-xs">
          <div className="p-5 bg-blue-600 text-white flex justify-between items-start gap-3">
            <div>
              <span className="text-[10px] font-mono font-bold bg-blue-900/60 px-2 py-0.5">
                Réf : {selected.reference || selected.numero_ordre}
              </span>
              <h3 className="text-sm font-bold mt-1.5 leading-snug">
                {selected.objet || 'Sans objet'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="p-1.5 text-blue-100 hover:text-white hover:bg-blue-700 cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            <div className="bg-slate-50 p-3 border border-slate-200 space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                Expéditeur
              </span>
              <p className="font-semibold text-slate-900">
                {selected.nom_expediteur}
                {selected.structure_expediteur ? ` (${selected.structure_expediteur})` : ''}
              </p>
              {selected.fonction_expediteur && (
                <p className="text-slate-500">{selected.fonction_expediteur}</p>
              )}
              {selected.ville_expediteur && (
                <p className="text-slate-500">Ville : {selected.ville_expediteur}</p>
              )}
            </div>

            <div className="bg-slate-50 p-3 border border-slate-200 space-y-1">
              <p>
                <strong>Date du courrier :</strong> {selected.date || 'N/A'}
              </p>
              {selected.delai_de_reponse && (
                <p className="text-amber-800 font-semibold">
                  Réponse attendue avant le {selected.delai_de_reponse}
                </p>
              )}
              <p>
                <strong>Priorité :</strong>{' '}
                {PRIORITE_LABELS[selected.priorite] || selected.priorite}
              </p>
              <p>
                <strong>Statut :</strong> {getStatutAffiche(selected, isCourrierLu(selected))}
              </p>
              {selected.instruction && (
                <p className="pt-2 mt-2 border-t border-slate-200">
                  <strong>Instruction :</strong> {selected.instruction}
                </p>
              )}
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Pièces jointes
              </p>
              {selected.pieces_jointes?.length > 0 ? (
                <div className="space-y-2">
                  {selected.pieces_jointes.map((pj) => (
                    <a
                      key={pj.id}
                      href={pj.url_complete}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2.5 bg-blue-50/70 hover:bg-blue-100/70 border border-blue-200 text-blue-800 font-semibold"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        <span className="truncate">{pj.nom_original}</span>
                      </span>
                      <Download className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 italic p-3 bg-slate-50 border border-dashed border-slate-300">
                  Aucune pièce jointe liée.
                </p>
              )}
            </div>
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
            {isAmpliateur(selected) ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-purple-700 bg-purple-50 border border-purple-200">
                <Eye className="w-3.5 h-3.5" />
                Reçu en copie — consultation uniquement
              </span>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
            >
              Fermer
            </button>
          </div>
        </aside>
      )}
    </div>
  );
};

export default BoitedeReception;
