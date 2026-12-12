import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  RefreshCw,
  Plus,
  FileText,
  Paperclip,
  Eye,
  Calendar,
  Filter,
  X,
  AlertCircle,
  Clock,
  ChevronDown,
  ChevronRight,
  Send,
  Bell,
  Pencil,
  Trash2,
  MoreVertical,
} from 'lucide-react';
import { authFetch } from '../api/apiClient.js';

const ORDRE_PERIODES = [
  "Aujourd'hui",
  'Hier',
  'Avant-hier',
  'Ce mois-ci',
  'Mois dernier',
  'Plus ancien',
];

const STATUT_MAP = {
  arrive: {
    label: 'Enregistré',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  enregistre: {
    label: 'Enregistré',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  'enregistré': {
    label: 'Enregistré',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  envoye: {
    label: 'Envoyé',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  'envoyé': {
    label: 'Envoyé',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  transmis: {
    label: 'Transmis',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  en_cours: {
    label: 'En cours',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  'en cours': {
    label: 'En cours',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  traite: {
    label: 'Traité',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  'traité': {
    label: 'Traité',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  cloture: {
    label: 'Clôturé',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

const getStatutInfo = (courrier) => {
  const raw = String(courrier?.statut || courrier?.etat || '')
    .toLowerCase()
    .trim();

  if (STATUT_MAP[raw]) return STATUT_MAP[raw];
  if (raw.includes('envoy')) {
    return {
      label: 'Envoyé',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (raw.includes('transmi')) {
    return {
      label: 'Transmis',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    label: courrier?.statut || 'Enregistré',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  };
};

const getActionsDisponibles = (courrier) => {
  const raw = String(courrier?.statut || courrier?.etat || '')
    .toLowerCase()
    .trim();
  const estEnvoye = raw.includes('envoy') || raw.includes('transmi');

  return [
    {
      id: 'voir',
      label: 'Voir détails',
      Icon: Eye,
      itemClass: 'text-slate-700 hover:bg-slate-100',
    },
    {
      id: 'modifier',
      label: 'Modifier',
      Icon: Pencil,
      itemClass: 'text-slate-700 hover:bg-slate-100',
    },
    {
      id: 'envoyer',
      label:
        courrier?.action_a_mener ||
        (estEnvoye ? 'Suivre envoi' : 'Envoyer'),
      Icon: Send,
      itemClass: 'text-blue-700 hover:bg-blue-50 font-semibold',
    },
    {
      id: 'rappeler',
      label: 'Rappeler',
      Icon: Bell,
      itemClass: 'text-amber-800 hover:bg-amber-50 font-semibold',
    },
    {
      id: 'supprimer',
      label: 'Supprimer',
      Icon: Trash2,
      itemClass: 'text-rose-700 hover:bg-rose-50 font-semibold',
    },
  ];
};

const getDestinataireLabel = (courrier) => {
  return (
    courrier?.structure_destinataire ||
    courrier?.nom_destinataire ||
    courrier?.destinataire ||
    '-'
  );
};

const formatNumDate = (dateString) => {
  if (!dateString) return '-';
  if (typeof dateString === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateString.trim())) {
    const [annee, mois, jour] = dateString.trim().split('-');
    return `${jour}/${mois}/${annee}`;
  }
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return '-';
  const jour = String(d.getDate()).padStart(2, '0');
  const mois = String(d.getMonth() + 1).padStart(2, '0');
  const annee = d.getFullYear();
  return `${jour}/${mois}/${annee}`;
};

const getCategorieTemporelle = (dateString) => {
  if (!dateString) return 'Plus ancien';

  const dateEnregistrement = new Date(dateString);
  if (isNaN(dateEnregistrement.getTime())) return 'Plus ancien';

  const maintenant = new Date();
  const aujourdhui = new Date(
    maintenant.getFullYear(),
    maintenant.getMonth(),
    maintenant.getDate()
  );
  const cible = new Date(
    dateEnregistrement.getFullYear(),
    dateEnregistrement.getMonth(),
    dateEnregistrement.getDate()
  );

  const diffMs = aujourdhui - cible;
  const diffJours = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffJours === 0) return "Aujourd'hui";
  if (diffJours === 1) return 'Hier';
  if (diffJours === 2) return 'Avant-hier';

  if (
    dateEnregistrement.getMonth() === maintenant.getMonth() &&
    dateEnregistrement.getFullYear() === maintenant.getFullYear()
  ) {
    return 'Ce mois-ci';
  }

  const moisDernier = new Date(maintenant.getFullYear(), maintenant.getMonth() - 1, 1);
  if (
    dateEnregistrement.getMonth() === moisDernier.getMonth() &&
    dateEnregistrement.getFullYear() === moisDernier.getFullYear()
  ) {
    return 'Mois dernier';
  }

  return 'Plus ancien';
};

function ListeCourriersSortants({
  onNewClick,
  onEditCourrier,
  onRemindCourrier,
}) {
  const [courriers, setCourriers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [filtrePriorite, setFiltrePriorite] = useState('tous');

  const [selectedCourrier, setSelectedCourrier] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [collapsedSections, setCollapsedSections] = useState({});
  const [openMenuId, setOpenMenuId] = useState(null);
  const [actionFeedback, setActionFeedback] = useState(null);

  const fetchCourriers = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await authFetch('http://127.0.0.1:8000/api/courriers-sortants/');
      if (!response.ok) throw new Error('Impossible de charger les courriers sortants');
      const data = await response.json();

      const listData = Array.isArray(data)
        ? data
        : data?.results && Array.isArray(data.results)
          ? data.results
          : [];

      setCourriers(listData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourriers();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedCourrier(null);
        setOpenMenuId(null);
      }
    };
    const handleClickOutside = () => {
      setOpenMenuId(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('click', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('click', handleClickOutside);
    };
  }, []);

  const toggleSection = (periode) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [periode]: !prev[periode],
    }));
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce courrier sortant ?')) {
      return;
    }

    setDeletingId(id);
    try {
      const response = await authFetch(`http://127.0.0.1:8000/api/courriers-sortants/${id}/`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setCourriers((prev) => prev.filter((c) => c.id !== id));
        if (selectedCourrier?.id === id) setSelectedCourrier(null);
        setActionFeedback('Courrier départ supprimé.');
      } else {
        alert('Erreur lors de la suppression du courrier.');
      }
    } catch (err) {
      console.error('Erreur de suppression :', err);
      alert('Impossible de joindre le serveur.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleActionSelect = async (actionId, courrier) => {
    setOpenMenuId(null);

    if (actionId === 'voir') {
      setSelectedCourrier(courrier);
      return;
    }

    if (actionId === 'modifier') {
      if (typeof onEditCourrier === 'function') {
        onEditCourrier(courrier);
      } else {
        setSelectedCourrier(courrier);
      }
      return;
    }

    if (actionId === 'envoyer') {
      const destinataireNom = getDestinataireLabel(courrier);
      setCourriers((prev) =>
        prev.map((item) =>
          item.id === courrier.id ? { ...item, statut: 'Envoyé' } : item
        )
      );
      setActionFeedback(
        `Courrier ${courrier.reference || courrier.id} marqué comme envoyé (${destinataireNom}).`
      );
      return;
    }

    if (actionId === 'rappeler') {
      if (typeof onRemindCourrier === 'function') {
        onRemindCourrier(courrier);
      } else {
        const destinataireNom = getDestinataireLabel(courrier);
        setActionFeedback(
          `Rappel envoyé à ${destinataireNom} pour le courrier ${courrier.reference || courrier.id}.`
        );
      }
      return;
    }

    if (actionId === 'supprimer') {
      await handleDelete(courrier.id);
    }
  };

  const safeCourriers = Array.isArray(courriers) ? courriers : [];

  const courriersFiltres = useMemo(() => {
    const term = searchTerm.toLowerCase();
    const dateFinMax = dateFin ? new Date(`${dateFin}T23:59:59`) : null;
    const dateDebutMin = dateDebut ? new Date(`${dateDebut}T00:00:00`) : null;

    return safeCourriers.filter((c) => {
      if (!c) return false;

      const matchText =
        !term ||
        (c.reference && String(c.reference).toLowerCase().includes(term)) ||
        (c.objet && String(c.objet).toLowerCase().includes(term)) ||
        (c.structure_destinataire &&
          String(c.structure_destinataire).toLowerCase().includes(term)) ||
        (c.nom_destinataire && String(c.nom_destinataire).toLowerCase().includes(term));

      const dateAjout = c.date_creation ? new Date(c.date_creation) : null;

      const matchDateDebut = dateDebutMin ? Boolean(dateAjout && dateAjout >= dateDebutMin) : true;
      const matchDateFin = dateFinMax ? Boolean(dateAjout && dateAjout <= dateFinMax) : true;

      let matchPriorite = true;
      if (filtrePriorite !== 'tous') {
        matchPriorite = c.priorite?.toLowerCase() === filtrePriorite.toLowerCase();
      }

      return matchText && matchDateDebut && matchDateFin && matchPriorite;
    });
  }, [safeCourriers, searchTerm, dateDebut, dateFin, filtrePriorite]);

  const courriersTries = useMemo(() => {
    return [...courriersFiltres].sort((a, b) => {
      const timeA = a?.date_creation ? new Date(a.date_creation).getTime() : 0;
      const timeB = b?.date_creation ? new Date(b.date_creation).getTime() : 0;
      return timeB - timeA;
    });
  }, [courriersFiltres]);

  const courriersGroupes = useMemo(() => {
    return courriersTries.reduce((acc, c) => {
      const categorie = getCategorieTemporelle(c?.date_creation);
      if (!acc[categorie]) acc[categorie] = [];
      acc[categorie].push(c);
      return acc;
    }, {});
  }, [courriersTries]);

  const resetFilters = () => {
    setSearchTerm('');
    setDateDebut('');
    setDateFin('');
    setFiltrePriorite('tous');
  };

  return (
    <div className="w-full min-h-screen space-y-5 font-sans text-slate-800 bg-slate-50 p-4 sm:p-6 overflow-x-clip">
      {/* En-tête corporatif slate & bleu */}
      <div className="bg-white border border-slate-200 border-l-4 border-l-blue-600 rounded-none p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 bg-blue-600 text-white rounded-none flex items-center justify-center shrink-0 mt-0.5">
            <Send className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-700 block">
              Registre Expédition • Secrétariat
            </span>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Courriers Départs
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Enregistrement et suivi des courriers expédiés ({courriersFiltres.length} sur{' '}
              {safeCourriers.length})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={fetchCourriers}
            className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 hover:bg-slate-200/70 rounded-none transition inline-flex items-center gap-1.5 cursor-pointer"
            title="Actualiser la liste"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : 'text-slate-600'}`} />
            <span className="hidden sm:inline">Actualiser</span>
          </button>

          <button
            type="button"
            onClick={onNewClick}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-none text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau courrier départ</span>
          </button>
        </div>
      </div>

      {actionFeedback && (
        <div className="p-3 bg-blue-50 border border-blue-200 border-l-4 border-l-blue-600 rounded-none flex items-center justify-between gap-3 text-blue-900 text-xs">
          <span className="font-medium">{actionFeedback}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="p-1 text-blue-700 hover:bg-blue-100 rounded-none cursor-pointer"
            aria-label="Fermer le message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Barre de filtres rectangulaire */}
      <div className="bg-white p-4 border border-slate-200 rounded-none space-y-3 shadow-2xs">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Réf., objet, destinataire..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 bg-slate-50 focus:bg-white transition"
            />
          </div>

          <div className="flex items-center gap-1.5 border border-slate-200 rounded-none px-2.5 py-1.5 bg-slate-50 focus-within:bg-white focus-within:border-blue-600 transition">
            <span className="text-[11px] text-slate-500 font-semibold shrink-0">Du :</span>
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
              className="bg-transparent text-xs text-slate-700 w-full focus:outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-1.5 border border-slate-200 rounded-none px-2.5 py-1.5 bg-slate-50 focus-within:bg-white focus-within:border-blue-600 transition">
            <span className="text-[11px] text-slate-500 font-semibold shrink-0">Au :</span>
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="date"
              value={dateFin}
              onChange={(e) => setDateFin(e.target.value)}
              className="bg-transparent text-xs text-slate-700 w-full focus:outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={filtrePriorite}
              onChange={(e) => setFiltrePriorite(e.target.value)}
              className="w-full text-xs font-medium border border-slate-200 rounded-none px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 bg-slate-50 focus:bg-white text-slate-700 cursor-pointer transition"
            >
              <option value="tous">Toutes les priorités</option>
              <option value="Normale">Normale</option>
              <option value="Haute">Haute (Urgente)</option>
              <option value="Basse">Basse</option>
            </select>
          </div>
        </div>

        {(searchTerm || dateDebut || dateFin || filtrePriorite !== 'tous') && (
          <div className="flex justify-end pt-1 border-t border-slate-100">
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-rose-600 hover:underline inline-flex items-center gap-1 font-semibold cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Réinitialiser les filtres</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 border-l-4 border-l-rose-600 rounded-none flex items-center gap-3 text-rose-800 text-xs">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          <p>{error}. Vérifiez la connexion au backend Django.</p>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-slate-500 bg-white rounded-none border border-slate-200 shadow-2xs">
          <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-2 text-blue-600" />
          <p className="text-xs font-medium">Chargement des courriers sortants...</p>
        </div>
      ) : courriersTries.length === 0 ? (
        <div className="p-12 text-center text-slate-500 bg-white rounded-none border border-dashed border-slate-300 shadow-2xs space-y-2">
          <FileText className="w-10 h-10 mx-auto text-slate-300" />
          <p className="text-sm font-bold text-slate-800">Aucun courrier sortant trouvé</p>
          <p className="text-xs text-slate-400">
            {searchTerm || dateDebut || dateFin
              ? 'Essayez de modifier vos filtres.'
              : 'Cliquez sur + Nouveau courrier départ pour en ajouter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6 pb-8">
          {ORDRE_PERIODES.map((periode) => {
            const listeSect = courriersGroupes[periode];
            if (!listeSect || listeSect.length === 0) return null;

            const isCollapsed = Boolean(collapsedSections[periode]);

            return (
              <div key={periode} className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-white px-3.5 py-2 rounded-none border border-slate-200 w-fit shadow-2xs">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  <span>Ajouté : {periode}</span>
                  <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[10px] px-2 py-0.5 rounded-none font-bold">
                    {listeSect.length}
                  </span>
                </div>

                <div className="bg-white rounded-none border border-slate-200 shadow-2xs overflow-visible">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                        <th className="p-3 w-10 text-center">
                          <button
                            type="button"
                            onClick={() => toggleSection(periode)}
                            className="p-1 hover:bg-slate-200 text-slate-700 rounded-none transition-colors cursor-pointer inline-flex items-center justify-center"
                            title={isCollapsed ? 'Afficher la section' : 'Masquer la section'}
                            aria-expanded={!isCollapsed}
                          >
                            {isCollapsed ? (
                              <ChevronRight className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </th>
                        <th className="p-3">Réf.</th>
                        <th className="p-3">Objet</th>
                        <th className="p-3">Date d&apos;envoi</th>
                        <th className="p-3">Destinataire</th>
                        <th className="p-3">Mode Expédition</th>
                        <th className="p-3">Statut</th>
                        <th className="p-3 text-center w-16">Actions</th>
                      </tr>
                    </thead>
                    {!isCollapsed && (
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {listeSect.map((c, idx) => {
                          const rowKey = c.id || `${periode}-${idx}`;
                          const destinataireNom = getDestinataireLabel(c);
                          const statutInfo = getStatutInfo(c);
                          const actions = getActionsDisponibles(c);
                          const isMenuOpen = openMenuId === rowKey;
                          const nbPj = Array.isArray(c?.pieces_jointes) ? c.pieces_jointes.length : 0;

                          return (
                            <tr
                              key={rowKey}
                              className="hover:bg-blue-50/40 transition-colors"
                            >
                              <td className="p-3 text-center text-slate-300 select-none">•</td>

                              <td
                                className="p-3 font-mono font-bold text-blue-700 whitespace-nowrap"
                                title={c.reference || 'Sans référence'}
                              >
                                {c.reference || '-'}
                              </td>

                              <td
                                className="p-3 text-slate-900 font-semibold max-w-[240px]"
                                title={c.objet || 'Sans objet'}
                              >
                                <div className="truncate">{c.objet || 'Sans objet'}</div>
                                {nbPj > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 font-normal mt-0.5">
                                    <Paperclip className="w-3 h-3 text-blue-600" />
                                    {nbPj} pièce{nbPj > 1 ? 's' : ''} jointe{nbPj > 1 ? 's' : ''}
                                  </span>
                                )}
                              </td>

                              <td className="p-3 text-slate-700 font-medium whitespace-nowrap">
                                {formatNumDate(c.date)}
                              </td>

                              <td className="p-3">
                                <div className="flex flex-col min-w-0">
                                  <span
                                    className="font-semibold text-slate-900 truncate"
                                    title={destinataireNom}
                                  >
                                    {destinataireNom}
                                  </span>
                                  {c.nom_destinataire &&
                                    c.structure_destinataire &&
                                    c.nom_destinataire !== c.structure_destinataire && (
                                      <span
                                        className="text-[10px] text-slate-500 truncate"
                                        title={c.nom_destinataire}
                                      >
                                        {c.nom_destinataire}
                                      </span>
                                    )}
                                </div>
                              </td>

                              <td className="p-3 font-medium text-slate-700 whitespace-nowrap">
                                <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded-none text-[11px]">
                                  {c.mode_expedition || '-'}
                                </span>
                              </td>

                              <td className="p-3 whitespace-nowrap">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-wide border ${statutInfo.badgeClass}`}
                                >
                                  {statutInfo.label}
                                </span>
                              </td>

                              <td className="p-3 whitespace-nowrap text-center relative">
                                <button
                                  type="button"
                                  disabled={deletingId === c.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuId(isMenuOpen ? null : rowKey);
                                  }}
                                  className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-slate-100 rounded-none inline-flex items-center justify-center transition cursor-pointer disabled:opacity-50"
                                  title="Options du courrier"
                                  aria-label="Options du courrier"
                                  aria-expanded={isMenuOpen}
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </button>

                                {isMenuOpen && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute right-4 top-10 w-44 bg-white border border-slate-200 shadow-lg rounded-none z-30 py-1 text-left"
                                  >
                                    {actions.map((act) => {
                                      const ActIcon = act.Icon;
                                      return (
                                        <button
                                          key={act.id}
                                          type="button"
                                          onClick={() => handleActionSelect(act.id, c)}
                                          className={`w-full px-3 py-2 text-xs flex items-center gap-2 transition-colors cursor-pointer ${act.itemClass}`}
                                        >
                                          <ActIcon className="w-3.5 h-3.5 shrink-0" />
                                          <span>{act.label}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    )}
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Détails rectangulaire slate & bleu */}
      {selectedCourrier && (
        <div
          onClick={() => setSelectedCourrier(null)}
          className="fixed inset-0 bg-slate-900/45 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-none max-w-2xl w-full shadow-2xl border border-slate-300 overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="bg-blue-600 text-white px-6 py-4 flex justify-between items-start gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 bg-blue-900/60 text-blue-50 text-[10px] font-mono font-bold rounded-none">
                    {selectedCourrier.reference || 'SANS RÉFÉRENCE'}
                  </span>
                  <span
                    className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-none border ${
                      getStatutInfo(selectedCourrier).badgeClass
                    }`}
                  >
                    {getStatutInfo(selectedCourrier).label}
                  </span>
                </div>
                <h2 className="text-base font-bold text-white mt-2">
                  {selectedCourrier.structure_destinataire || 'Organisme non renseigné'}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCourrier(null)}
                className="p-1.5 text-blue-100 hover:text-white hover:bg-blue-700 rounded-none transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-none">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">Référence</p>
                  <p className="font-mono font-bold text-slate-900 mt-0.5">
                    {selectedCourrier.reference || 'Aucune'}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-none">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">Date d&apos;envoi</p>
                  <p className="font-bold text-blue-700 mt-0.5">
                    {formatNumDate(selectedCourrier.date)}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-none">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">Mode d&apos;expédition</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selectedCourrier.mode_expedition || 'Non renseigné'}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-none">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">À l&apos;attention de</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selectedCourrier.nom_destinataire || 'Non renseigné'}
                  </p>
                </div>
                <div className="sm:col-span-2 p-3 bg-slate-50 border border-slate-200 rounded-none">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">Email Destinataire</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selectedCourrier.email_destinataire || 'Non renseigné'}
                  </p>
                </div>
                <div className="sm:col-span-2 bg-slate-50 p-3.5 rounded-none border border-slate-200">
                  <p className="text-slate-400 font-semibold uppercase text-[10px] mb-1">Objet du courrier</p>
                  <p className="text-slate-900 font-semibold leading-relaxed">
                    {selectedCourrier.objet || 'Aucun'}
                  </p>
                </div>
                {selectedCourrier.description && (
                  <div className="sm:col-span-2 bg-slate-50 p-3.5 rounded-none border border-slate-200">
                    <p className="text-slate-400 font-semibold uppercase text-[10px] mb-1">Description / Notes</p>
                    <p className="text-slate-700 leading-relaxed">
                      {selectedCourrier.description}
                    </p>
                  </div>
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
                          <Paperclip className="w-4 h-4 text-blue-600 shrink-0" />
                          <span className="truncate">{pj.nom_original || 'Document joint'}</span>
                        </span>
                        <span className="text-[11px] text-blue-700 font-medium shrink-0 ml-2">
                          Ouvrir / Télécharger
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

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleDelete(selectedCourrier.id)}
                disabled={deletingId === selectedCourrier.id}
                className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs rounded-none transition-colors cursor-pointer disabled:opacity-50"
              >
                {deletingId === selectedCourrier.id ? 'Suppression...' : 'Supprimer'}
              </button>

              <button
                type="button"
                onClick={() => setSelectedCourrier(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-none transition-colors cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ListeCourriersSortants;