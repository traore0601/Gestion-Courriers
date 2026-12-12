import React, { useState, useEffect, useMemo } from 'react';
import {
  Mail,
  FileText,
  Download,
  Loader,
  X,
  Shield,
  Clock,
  RefreshCw,
  MoreVertical,
  Eye,
  PlayCircle,
  UserPlus,
  CheckCircle,
  Send,
  Inbox,
  Search,
} from 'lucide-react';
import { authFetch, marquerCourrierEntrantLu } from '../../api/apiClient.js';
import { useAuth } from '../../context/AuthContext.jsx';

// v2 : nouvelle clé pour ignorer les anciennes lectures mémorisées
// (elles étaient enregistrées par simple numéro et pouvaient marquer
// « lu » un nouveau courrier qui réutilisait un ancien numéro).
const STORAGE_KEY_PREFIX = 'boite_reception_lus_v2_';

/** Clé unique d'un courrier pour la mémoire locale « lu » (numéro + date de création). */
function getReadKey(c) {
  return `${c.uid}@${c.date_creation || c.date_transmission || ''}`;
}

function loadReadIds(userId) {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${userId || 'default'}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveReadIds(userId, ids) {
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${userId || 'default'}`, JSON.stringify(ids));
  } catch {
    // Ignorer si le stockage local est indisponible
  }
}

function formatDateTimeReception(item) {
  const raw =
    item?.date_reception ||
    item?.date_imputation ||
    item?.date_transmission ||
    item?.date_creation ||
    item?.created_at ||
    item?.date;

  if (!raw) return '-';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);

  const hasTime = typeof raw === 'string' && (raw.includes('T') || raw.includes(':'));

  const datePart = d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  if (!hasTime) return datePart;

  const timePart = d.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return `${datePart} ${timePart}`;
}

function formatEcheance(item) {
  const echeance =
    item?.date_echeance || item?.echeance || item?.date_limite || item?.delai_de_reponse;
  if (!echeance) return null;

  const d = new Date(echeance);
  if (Number.isNaN(d.getTime())) return String(echeance);

  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
  });
}

function getStatutTraitementLabel(item, estLu) {
  if (item?.statut_local) return item.statut_local;

  // 1) Un courrier pas encore ouvert est TOUJOURS « Non lu »,
  //    même si son statut serveur est « transmis ».
  if (!estLu) {
    return 'Non lu';
  }

  // 2) Une fois ouvert, on affiche l'avancement réel
  const raw = String(item?.statut_display || item?.statut || '').toLowerCase().trim();

  if (raw.includes('trait') || raw.includes('clotur') || raw.includes('clôtur')) {
    return 'Traité';
  }
  if (raw.includes('valid') || raw.includes('sign')) {
    return 'En attente de validation';
  }
  return 'En cours de traitement';
}

function getStatutTraitementBadge(label) {
  switch (label) {
    case 'Traité':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'En attente de validation':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    case 'En cours de traitement':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Non lu':
    default:
      return 'bg-blue-50 text-blue-700 border-blue-200';
  }
}

function normalizeCourrier(item, typeCourrier) {
  const isInterne = typeCourrier === 'interne';
  const baseId = item?.id ?? Math.random().toString(36).slice(2);
  const uid = `${typeCourrier}-${baseId}`;
  const refCode =
    item?.reference ||
    item?.numero_ordre ||
    (isInterne ? `INT-${baseId}` : `ENT-${baseId}`);

  return {
    ...item,
    uid,
    id: item?.id ?? uid,
    typeCourrier,
    refCode,
    // Pour un courrier entrant, `est_lu` = lecture par le DESTINATAIRE PRINCIPAL
    // uniquement : il ne doit pas marquer le courrier comme lu chez un ampliateur.
    // Il est donc évalué dans le composant (voir isCourrierLu).
    isReadServer:
      typeCourrier === 'interne'
        ? Boolean(item?.est_lu ?? item?.lu ?? item?.is_read ?? false)
        : false,
  };
}

const BoitedeReception = () => {
  const { user } = useAuth();
  const userKey = user?.id || user?.personnel || user?.email || 'default';

  const [courriers, setCourriers] = useState([]);
  const [readIds, setReadIds] = useState(() => loadReadIds(userKey));
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('Tout');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourrier, setSelectedCourrier] = useState(null);
  const [openMenuUid, setOpenMenuUid] = useState(null);
  const [actionModal, setActionModal] = useState(null);
  const [actionNote, setActionNote] = useState('');
  const [actionCible, setActionCible] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  useEffect(() => {
    setReadIds(loadReadIds(userKey));
  }, [userKey]);

  useEffect(() => {
    const closeMenu = () => setOpenMenuUid(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  const fetchCourriersRecus = async () => {
    setLoading(true);
    try {
      const [resEntrants, resInternes] = await Promise.all([
        authFetch('http://127.0.0.1:8000/api/courriers-entrants/'),
        authFetch('http://127.0.0.1:8000/api/courriers-internes/').catch(() => null),
      ]);

      const merged = [];

      if (resEntrants && resEntrants.ok) {
        const dataEntrants = await resEntrants.json();
        const listEntrants = Array.isArray(dataEntrants)
          ? dataEntrants
          : dataEntrants?.results || [];
        listEntrants.forEach((c) => merged.push(normalizeCourrier(c, 'entrant')));
      } else {
        console.error('Erreur lors de la récupération des courriers entrants');
      }

      if (resInternes && resInternes.ok) {
        const dataInternes = await resInternes.json();
        const listInternes = Array.isArray(dataInternes)
          ? dataInternes
          : dataInternes?.results || [];
        listInternes.forEach((c) => merged.push(normalizeCourrier(c, 'interne')));
      }

      merged.sort((a, b) => {
        const dA =
          a?.date_reception ||
          a?.date_imputation ||
          a?.date_transmission ||
          a?.date_creation ||
          a?.date ||
          0;
        const dB =
          b?.date_reception ||
          b?.date_imputation ||
          b?.date_transmission ||
          b?.date_creation ||
          b?.date ||
          0;
        return new Date(dB).getTime() - new Date(dA).getTime();
      });

      setCourriers(merged);
    } catch (error) {
      console.error('Erreur réseau :', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourriersRecus();
  }, []);

  // Identifiant du Personnel lié à l'utilisateur connecté
  const monPersonnelId = useMemo(() => {
    const p = user?.personnel;
    const id = typeof p === 'object' && p !== null ? p.id : p;
    return id != null ? Number(id) : null;
  }, [user]);

  /** L'utilisateur connecté est-il le destinataire PRINCIPAL de ce courrier entrant ? */
  const isDestinatairePrincipal = (c) =>
    c?.typeCourrier === 'entrant' &&
    monPersonnelId != null &&
    c?.personnel != null &&
    Number(c.personnel) === monPersonnelId;

  /**
   * Lu / non lu :
   *  - Destinataire principal d'un courrier entrant → UNIQUEMENT le serveur (est_lu).
   *  - Ampliateur / courrier interne → mémoire locale du navigateur.
   */
  const isCourrierLu = (c) => {
    if (isDestinatairePrincipal(c)) return Boolean(c.est_lu);
    return c.isReadServer || readIds.includes(getReadKey(c));
  };

  const applyPatch = (uid, patch) => {
    setCourriers((prev) =>
      prev.map((item) => (item.uid === uid ? { ...item, ...patch } : item))
    );
    setSelectedCourrier((prev) => (prev?.uid === uid ? { ...prev, ...patch } : prev));
  };

  const markAsRead = (c) => {
    if (isCourrierLu(c)) return;

    if (isDestinatairePrincipal(c)) {
      // Affichage immédiat (fond blanc + statut qui change)…
      applyPatch(c.uid, { est_lu: true });
      // …puis enregistrement serveur : c'est ce qui grise « Modifier » chez la secrétaire.
      marquerCourrierEntrantLu(c.id)
        .then((maj) =>
          applyPatch(c.uid, {
            est_lu: Boolean(maj?.est_lu),
            date_lecture: maj?.date_lecture || null,
          })
        )
        .catch((err) => console.error('Lecture non enregistrée côté serveur :', err));
      return;
    }

    // Ampliateur : lecture mémorisée seulement dans son navigateur
    const next = Array.from(new Set([...readIds, getReadKey(c)]));
    setReadIds(next);
    saveReadIds(userKey, next);
  };

  const handleSelectCourrier = (c) => {
    setOpenMenuUid(null);
    setSelectedCourrier(c);
    markAsRead(c);
  };

  const handleActionClick = (actionName, c, e) => {
    e.stopPropagation();
    setOpenMenuUid(null);
    markAsRead(c);

    if (actionName === 'Ouvrir') {
      setSelectedCourrier(c);
      return;
    }

    // Sécurité : un ampliateur ne peut que consulter
    if (isLectureSeule(c)) return;

    setActionCible('');
    setActionNote('');
    setActionModal({ action: actionName, courrier: c });
  };

  const handleConfirmAction = async (e) => {
    e.preventDefault();
    if (!actionModal) return;

    const { action, courrier } = actionModal;
    setSubmittingAction(true);

    try {
      const endpointBase =
        courrier.typeCourrier === 'interne'
          ? `http://127.0.0.1:8000/api/courriers-internes/${courrier.id}/`
          : `http://127.0.0.1:8000/api/courriers-entrants/${courrier.id}/`;

      let nextStatutLabel = null;
      let payload = {};

      if (action === 'Traiter') {
        nextStatutLabel = 'En cours de traitement';
        payload = { statut: 'en_cours', instruction: actionNote || courrier.instruction };
      } else if (action === 'Valider') {
        nextStatutLabel = 'Traité';
        payload = { statut: 'traite', instruction: actionNote || courrier.instruction };
      } else if (action === 'Inviter') {
        payload = { invite: actionCible, note_invitation: actionNote };
      } else if (action === 'Transférer') {
        nextStatutLabel = 'En cours de traitement';
        payload = { destination_transfert: actionCible, instruction: actionNote };
      }

      if (nextStatutLabel) {
        await authFetch(endpointBase, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch(() => null);
      }

      setCourriers((prev) =>
        prev.map((item) =>
          item.uid === courrier.uid
            ? {
                ...item,
                statut_local: nextStatutLabel || item.statut_local,
                instruction: actionNote || item.instruction,
              }
            : item
        )
      );

      if (selectedCourrier?.uid === courrier.uid) {
        setSelectedCourrier((prev) => ({
          ...prev,
          statut_local: nextStatutLabel || prev.statut_local,
          instruction: actionNote || prev.instruction,
        }));
      }

      setActionModal(null);
    } finally {
      setSubmittingAction(false);
    }
  };

  const getPrioriteLabel = (p, confidentiel) => {
    if (confidentiel || String(p || '').toLowerCase().includes('confid')) {
      return 'Confidentiel';
    }
    if (p === 'tres_urgente' || p === 'urgente') return 'Urgent';
    return p || 'Normal';
  };

  const isAmpliateur = (courrier) => {
    if (monPersonnelId == null) return false;
    return Boolean(
      courrier.ampliateurs_details?.some(
        (amp) => Number(amp.personnel) === monPersonnelId
      )
    );
  };

  /**
   * Ampliateur = simple copie : il consulte uniquement.
   * Aucune action (traiter, valider, inviter, transférer) ne lui est proposée.
   */
  const isLectureSeule = (courrier) =>
    isAmpliateur(courrier) && !isDestinatairePrincipal(courrier);

  const getProvenanceInfo = (c) => {
    if (c.typeCourrier === 'interne') {
      const serviceEmetteur =
        c.expediteur_service || c.expediteur_nom || c.service_emetteur || 'Service interne';
      return {
        principal: serviceEmetteur,
        secondaire: c.expediteur_nom && c.expediteur_service ? c.expediteur_nom : null,
      };
    }

    const expediteur = c.nom_expediteur || c.expediteur || 'Expéditeur inconnu';
    const structure = c.structure_expediteur ? ` (${c.structure_expediteur})` : '';
    const transmisSecretariat =
      Boolean(c.transmis_par_secretariat) ||
      Boolean(c.date_imputation) ||
      Boolean(c.date_transmission) ||
      String(c.statut || '').toLowerCase().includes('transmi') ||
      String(c.statut || '').toLowerCase().includes('imput');

    return {
      principal: `${expediteur}${structure}`,
      secondaire: transmisSecretariat ? 'Transmis par le Secrétariat' : null,
    };
  };

  const nonLusCount = useMemo(
    () => courriers.filter((c) => !isCourrierLu(c)).length,
    [courriers, readIds, monPersonnelId]
  );

  const filteredCourriers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return courriers.filter((c) => {
      const lu = isCourrierLu(c);
      const statutTraitement = getStatutTraitementLabel(c, lu);
      const prov = getProvenanceInfo(c).principal.toLowerCase();

      if (q) {
        const matchRef = String(c.refCode || '').toLowerCase().includes(q);
        const matchObj = String(c.objet || '').toLowerCase().includes(q);
        const matchProv = prov.includes(q);
        if (!matchRef && !matchObj && !matchProv) return false;
      }

      if (filter === 'Non lus') return !lu;
      if (filter === 'Urgent') {
        return (
          c.priorite === 'urgente' ||
          c.priorite === 'tres_urgente' ||
          c.priorite?.toLowerCase() === 'haute' ||
          Boolean(c.confidentialite)
        );
      }
      if (filter === 'En cours') {
        return (
          c.statut === 'en_cours' ||
          statutTraitement === 'En cours de traitement' ||
          statutTraitement === 'En attente de validation'
        );
      }
      if (filter === 'À traiter') {
        return (
          c.statut === 'a_assigner' ||
          c.statut === 'arrive' ||
          statutTraitement === 'Non lu'
        );
      }
      return true;
    });
  }, [courriers, filter, readIds, searchQuery, monPersonnelId]);

  const menuActions = [
    { label: 'Ouvrir', Icon: Eye },
    { label: 'Traiter', Icon: PlayCircle },
    { label: 'Inviter', Icon: UserPlus },
    { label: 'Valider', Icon: CheckCircle },
    { label: 'Transférer', Icon: Send },
  ];

  return (
    <div className="w-full flex h-screen overflow-hidden bg-slate-50 font-sans text-slate-800">
      {/* Conteneur principal */}
      <main
        className={`flex-1 flex flex-col h-full transition-all duration-300 overflow-hidden ${
          selectedCourrier ? 'mr-[450px] lg:mr-[500px]' : ''
        }`}
      >
        {/* En-tête corporatif slate & bleu */}
        <header className="p-4 sm:px-6 sm:py-5 border-b border-slate-200 bg-white space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 bg-blue-600 text-white rounded-none flex items-center justify-center shrink-0 mt-0.5">
                <Inbox className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-700 block">
                  Espace Traitement • Circuit Courrier
                </span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                    Boîte de réception
                  </h1>
                  {nonLusCount > 0 && (
                    <span className="px-2 py-0.5 rounded-none text-[10px] font-bold bg-blue-600 text-white tabular-nums">
                      {nonLusCount} non lu(s)
                    </span>
                  )}
                  <span className="text-xs text-slate-400 tabular-nums">
                    ({filteredCourriers.length} affichés)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Réf., objet, provenance..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-none focus:bg-white focus:border-blue-600 focus:outline-none w-52 sm:w-60 transition"
                />
              </div>

              <button
                type="button"
                onClick={fetchCourriersRecus}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 hover:bg-slate-200/70 rounded-none transition cursor-pointer"
                title="Actualiser la boîte de réception"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : 'text-slate-600'}`}
                />
                <span>Actualiser</span>
              </button>
            </div>
          </div>

          {/* Barre de filtres */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
            {['Tout', 'Non lus', 'Urgent', 'En cours', 'À traiter'].map((item) => {
              const active = filter === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={`px-3 py-1 text-xs font-semibold rounded-none border transition cursor-pointer ${
                    active
                      ? 'bg-blue-50 text-blue-700 border-blue-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </header>

        {/* Tableau */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="flex justify-center items-center p-12 text-slate-500 gap-2.5 bg-white border border-slate-200 rounded-none">
              <Loader className="w-5 h-5 animate-spin text-blue-600" />
              <span className="text-xs font-medium">Chargement de la boîte de réception...</span>
            </div>
          ) : filteredCourriers.length === 0 ? (
            <div className="p-12 text-center text-slate-500 text-xs bg-white rounded-none border border-dashed border-slate-300">
              Aucun courrier trouvé pour cette sélection.
            </div>
          ) : (
            <div className="bg-white rounded-none border border-slate-200 shadow-2xs overflow-visible">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="p-3">Référence</th>
                    <th className="p-3">Objet</th>
                    <th className="p-3">Provenance</th>
                    <th className="p-3">Réception</th>
                    <th className="p-3">Statut de traitement</th>
                    <th className="p-3 text-center w-16">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredCourriers.map((c) => {
                    const lu = isCourrierLu(c);
                    const enCopie = isAmpliateur(c);
                    const isSelected = selectedCourrier?.uid === c.uid;
                    const provenance = getProvenanceInfo(c);
                    const dateReceptionStr = formatDateTimeReception(c);
                    const echeanceStr = formatEcheance(c);
                    const statutTraitement = getStatutTraitementLabel(c, lu);
                    const isConfidentiel = Boolean(
                      c.confidentialite ||
                        String(c.priorite || '').toLowerCase().includes('confid')
                    );
                    const isMenuOpen = openMenuUid === c.uid;

                    const rowBgClass = isSelected
                      ? 'bg-blue-100/80'
                      : !lu
                        ? 'bg-blue-50/75 hover:bg-blue-100/60'
                        : 'bg-white hover:bg-slate-50';

                    const textWeightClass = !lu
                      ? 'font-bold text-slate-900'
                      : 'font-normal text-slate-700';

                    return (
                      <tr
                        key={c.uid}
                        onClick={() => handleSelectCourrier(c)}
                        className={`transition cursor-pointer align-top ${rowBgClass}`}
                        title="Cliquez pour ouvrir le courrier dans le panneau latéral"
                      >
                        {/* Référence */}
                        <td className="p-3 whitespace-nowrap font-mono tabular-nums">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {!lu && (
                              <span
                                className="w-1.5 h-1.5 bg-blue-600 inline-block shrink-0"
                                title="Non lu"
                              />
                            )}
                            <span className={textWeightClass}>{c.refCode}</span>
                            {enCopie && (
                              <span
                                className={`font-sans px-1.5 py-0.5 rounded-none text-[10px] bg-purple-100 text-purple-700 border border-purple-200 ${
                                  !lu ? 'font-bold' : 'font-medium'
                                }`}
                              >
                                Copie
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Objet + Badge Confidentiel en dessous */}
                        <td className="p-3 max-w-[260px]">
                          <p
                            className={`truncate ${textWeightClass}`}
                            title={c.objet || 'Sans objet'}
                          >
                            {c.objet || 'Sans objet'}
                          </p>
                          {isConfidentiel && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-none bg-rose-600 text-white text-[10px] mt-1 ${
                                !lu ? 'font-bold' : 'font-medium'
                              }`}
                            >
                              <Shield className="w-3 h-3 text-white shrink-0" />
                              <span>Confidentiel</span>
                            </span>
                          )}
                        </td>

                        {/* Provenance */}
                        <td className="p-3 max-w-[240px]">
                          <div className="flex items-start gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                            <div className="min-w-0">
                              <p
                                className={`truncate ${textWeightClass}`}
                                title={provenance.principal}
                              >
                                {provenance.principal}
                              </p>
                              {provenance.secondaire && (
                                <p
                                  className={`text-[10px] text-slate-500 truncate mt-0.5 ${
                                    !lu ? 'font-bold text-slate-700' : 'font-normal'
                                  }`}
                                >
                                  {provenance.secondaire}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Date et heure de réception */}
                        <td className={`p-3 whitespace-nowrap tabular-nums ${textWeightClass}`}>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            {dateReceptionStr}
                          </span>
                        </td>

                        {/* Statut de traitement + Échéance en dessous */}
                        <td className="p-3 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-none border text-[10px] uppercase tracking-wide ${getStatutTraitementBadge(
                                statutTraitement
                              )} ${!lu ? 'font-bold' : 'font-semibold'}`}
                            >
                              {statutTraitement}
                            </span>
                            {echeanceStr && (
                              <span
                                className={`text-[10px] text-amber-800 tabular-nums ${
                                  !lu ? 'font-bold' : 'font-medium'
                                }`}
                              >
                                À traiter avant le {echeanceStr}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Action (3 points) */}
                        <td
                          className="p-3 text-center whitespace-nowrap relative"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuUid(isMenuOpen ? null : c.uid)
                            }
                            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-slate-200/70 rounded-none transition cursor-pointer inline-flex items-center justify-center"
                            title="Actions"
                            aria-expanded={isMenuOpen}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {isMenuOpen && (
                            <div className="absolute right-4 top-10 w-44 bg-white border border-slate-200 rounded-none shadow-lg z-40 py-1 text-left">
                              {(enCopie && !isDestinatairePrincipal(c)
                                ? menuActions.filter((a) => a.label === 'Ouvrir')
                                : menuActions
                              ).map(({ label, Icon }) => (
                                <button
                                  key={label}
                                  type="button"
                                  onClick={(e) => handleActionClick(label, c, e)}
                                  className="w-full px-3 py-2 text-xs text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2 transition-colors cursor-pointer font-medium"
                                >
                                  <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span>{label}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* --- MODAL D'ACTION (TRAITER / INVITER / VALIDER / TRANSFÉRER) --- */}
      {actionModal && (
        <div
          onClick={() => setActionModal(null)}
          className="fixed inset-0 bg-slate-900/45 z-50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmAction}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-none max-w-md w-full shadow-2xl border border-slate-300 text-xs overflow-hidden"
          >
            <div className="bg-blue-600 text-white px-5 py-4 flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-blue-50 bg-blue-900/60 px-2 py-0.5 rounded-none">
                  Action : {actionModal.action}
                </span>
                <h3 className="text-sm font-bold text-white mt-1.5">
                  {actionModal.courrier.refCode} — {actionModal.courrier.objet || 'Sans objet'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="p-1 text-blue-100 hover:text-white rounded-none hover:bg-blue-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {(actionModal.action === 'Inviter' || actionModal.action === 'Transférer') && (
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 block">
                    {actionModal.action === 'Inviter'
                      ? 'Personne ou service à inviter'
                      : 'Service ou destinataire du transfert'}
                  </label>
                  <input
                    type="text"
                    required
                    value={actionCible}
                    onChange={(e) => setActionCible(e.target.value)}
                    placeholder={
                      actionModal.action === 'Inviter'
                        ? 'Ex. Direction Financière, M. Koné...'
                        : 'Ex. Service Juridique, Direction Générale...'
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-none bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Observation / Instruction
                </label>
                <textarea
                  rows={3}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="Ajouter une note ou instruction..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-none bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600 resize-none"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-none cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submittingAction}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-none cursor-pointer disabled:opacity-50"
              >
                {submittingAction ? 'Validation...' : `Confirmer (${actionModal.action})`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* --- PANNEAU LATÉRAL COULISSANT --- */}
      {selectedCourrier && (
        <aside className="fixed top-0 right-0 w-[450px] lg:w-[500px] h-full bg-white shadow-2xl border-l border-slate-300 z-50 flex flex-col">
          {/* En-tête du panneau */}
          <div className="p-5 border-b border-blue-700 flex justify-between items-start bg-blue-600 text-white">
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="text-[10px] font-mono font-bold text-blue-50 bg-blue-900/60 px-2.5 py-0.5 rounded-none tabular-nums">
                  Réf : {selectedCourrier.refCode}
                </span>
                {selectedCourrier.numero_ordre && (
                  <span className="text-[10px] font-semibold text-blue-100 bg-blue-800/60 px-2.5 py-0.5 rounded-none tabular-nums">
                    Ordre : {selectedCourrier.numero_ordre}
                  </span>
                )}
              </div>
              <h3 className="text-sm font-bold text-white leading-snug">
                {selectedCourrier.objet || 'Sans objet'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCourrier(null)}
              className="text-blue-100 hover:text-white rounded-none p-1.5 hover:bg-blue-700 transition-colors cursor-pointer shrink-0"
              title="Fermer le panneau"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Corps des informations défilables */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-50 p-3 rounded-none border border-slate-200 space-y-1">
                <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                  Provenance
                </span>
                <p className="font-semibold text-slate-900">
                  {getProvenanceInfo(selectedCourrier).principal}
                </p>
                {selectedCourrier.fonction_expediteur && (
                  <p className="text-slate-500 text-[11px]">
                    {selectedCourrier.fonction_expediteur}
                  </p>
                )}
                {selectedCourrier.ville_expediteur && (
                  <p className="text-slate-500 text-[11px]">
                    Ville : {selectedCourrier.ville_expediteur}
                  </p>
                )}
                {getProvenanceInfo(selectedCourrier).secondaire && (
                  <p className="text-blue-700 text-[10px] font-semibold pt-0.5">
                    {getProvenanceInfo(selectedCourrier).secondaire}
                  </p>
                )}
              </div>

              <div className="bg-slate-50 p-3 rounded-none border border-slate-200 space-y-1">
                <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                  Réception &amp; Échéance
                </span>
                <p className="text-slate-700 tabular-nums">
                  <strong className="text-slate-800">Réception :</strong>{' '}
                  {formatDateTimeReception(selectedCourrier)}
                </p>
                <p className="text-slate-700 tabular-nums">
                  <strong className="text-slate-800">Date courrier :</strong>{' '}
                  {selectedCourrier.date || 'N/A'}
                </p>
                {formatEcheance(selectedCourrier) && (
                  <p className="text-amber-800 font-semibold tabular-nums">
                    À traiter avant le {formatEcheance(selectedCourrier)}
                  </p>
                )}
                {selectedCourrier.signataire && (
                  <p className="text-slate-700">
                    <strong className="text-slate-800">Signataire :</strong>{' '}
                    {selectedCourrier.signataire}
                  </p>
                )}
              </div>
            </div>

            <div className="bg-slate-50 p-3 rounded-none border border-slate-200 space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                Classification &amp; Traitement
              </span>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <p className="text-slate-700">
                  <strong className="text-slate-800">Priorité :</strong>{' '}
                  {getPrioriteLabel(
                    selectedCourrier.priorite,
                    selectedCourrier.confidentialite
                  )}
                </p>
                <p className="text-slate-700">
                  <strong className="text-slate-800">Statut :</strong>{' '}
                  {getStatutTraitementLabel(
                    selectedCourrier,
                    isCourrierLu(selectedCourrier)
                  )}
                </p>
              </div>
              {(selectedCourrier.instruction || selectedCourrier.description) && (
                <p className="text-slate-700 pt-2 border-t border-slate-200 mt-2 leading-relaxed">
                  <strong className="text-slate-800">Instruction / Notes :</strong>{' '}
                  {selectedCourrier.instruction || selectedCourrier.description}
                </p>
              )}
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Pièces jointes
              </p>
              {Array.isArray(selectedCourrier.pieces_jointes) &&
              selectedCourrier.pieces_jointes.length > 0 ? (
                <div className="space-y-2">
                  {selectedCourrier.pieces_jointes.map((pj, idx) => (
                    <a
                      key={pj.id || idx}
                      href={pj.url_complete || pj.repertoire_pj || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2.5 bg-blue-50/70 hover:bg-blue-100/70 border border-blue-200 rounded-none text-xs text-blue-800 font-semibold transition-colors"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        <span className="truncate">{pj.nom_original || 'Document joint'}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-blue-700 font-medium shrink-0 ml-2">
                        <Download className="w-3.5 h-3.5" />
                        <span>Ouvrir</span>
                      </span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic p-3 bg-slate-50 border border-dashed border-slate-300 rounded-none">
                  Aucune pièce jointe liée.
                </p>
              )}
            </div>
          </div>

          {/* Pied du panneau avec actions */}
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 flex-wrap">
            {isLectureSeule(selectedCourrier) ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-purple-700 bg-purple-50 border border-purple-200 rounded-none">
                <Eye className="w-3.5 h-3.5" />
                Reçu en copie — consultation uniquement
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => handleActionClick('Traiter', selectedCourrier, e)}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-none cursor-pointer"
                >
                  Traiter
                </button>
                <button
                  type="button"
                  onClick={(e) => handleActionClick('Valider', selectedCourrier, e)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-none cursor-pointer"
                >
                  Valider
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSelectedCourrier(null)}
              className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-none cursor-pointer"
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