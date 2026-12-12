import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  Plus,
  FileText,
  Paperclip,
  Eye,
  Calendar,
  X,
  AlertCircle,
  Clock,
  ChevronDown,
  ChevronRight,
  Bell,
  Inbox,
  Pencil,
  Send,
  MoreVertical,
  Trash2,
  CheckCheck,
} from 'lucide-react';

import { authFetch } from '../api/apiClient.js';

// Intervalle de rafraîchissement automatique de la liste (ms).
// Permet de griser « Modifier » dès que le destinataire lit le courrier,
// sans que la secrétaire ait à cliquer sur « Actualiser ».
const AUTO_REFRESH_MS = 30000;

const ORDRE_PERIODES = [
  "Aujourd'hui",
  'Hier',
  'Avant-hier',
  'Ce mois-ci',
  'Mois dernier',
  'Plus ancien',
];

const getStatutInfo = (courrier) => {
  const raw = String(
    courrier?.statut_transmission || courrier?.statut || courrier?.etat || ''
  )
    .toLowerCase()
    .trim();

  if (raw.includes('retard')) {
    return {
      label: 'En Retard',
      badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    };
  }

  if (
    courrier?.est_transmis === true ||
    raw.includes('transmi') ||
    raw.includes('envoy') ||
    raw.includes('imput') ||
    raw.includes('reception') ||
    raw.includes('réception') ||
    raw.includes('cours') ||
    raw.includes('trait') ||
    raw.includes('clotur') ||
    raw.includes('clôtur')
  ) {
    return {
      label: 'Transmis',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }

  return {
    label: 'Enregistré',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
  };
};

/**
 * Le destinataire principal a-t-il déjà ouvert (lu) le courrier ?
 * Source de vérité : le champ `deja_lu` calculé par le backend
 * (est_lu / date_lecture / réaffectation / statut avancé).
 */
const isCourrierDejaLu = (courrier) => {
  if (!courrier) return false;

  if (typeof courrier.deja_lu === 'boolean') {
    return courrier.deja_lu;
  }

  // Repli si l'API ne renvoie pas `deja_lu`
  if (courrier.est_lu === true || courrier.est_reaffecte === true) return true;
  if (courrier.date_lecture) return true;

  const statutRaw = String(courrier.statut || '').toLowerCase().trim();
  return ['en_cours', 'traite', 'archive'].includes(statutRaw);
};

/**
 * Règle « Modifier » :
 *  - Enregistré                       → modifiable
 *  - Transmis, pas encore lu          → modifiable
 *  - Transmis et déjà lu par le dest. → NON modifiable (grisé)
 */
const isModificationAutorisee = (courrier) => {
  const statutLabel = getStatutInfo(courrier).label;
  if (statutLabel === 'Enregistré') return true;
  return !isCourrierDejaLu(courrier);
};

const formatDateHeure = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getActionsDisponibles = (courrier) => {
  const isAlreadyTransmitted = getStatutInfo(courrier).label === 'Transmis';
  const canModify = isModificationAutorisee(courrier);

  return [
    {
      id: 'voir',
      label: 'Voir détails',
      Icon: Eye,
      disabled: false,
      disabledReason: '',
      itemClass: 'text-slate-700 hover:bg-slate-100 cursor-pointer',
    },
    {
      id: 'modifier',
      label: 'Modifier',
      Icon: Pencil,
      disabled: !canModify,
      disabledReason: !canModify
        ? 'Modification impossible : le destinataire a déjà lu ce courrier'
        : '',
      itemClass: !canModify
        ? 'text-slate-400 bg-slate-50/70 opacity-50 cursor-not-allowed'
        : 'text-slate-700 hover:bg-slate-100 cursor-pointer',
    },
    {
      id: 'transmettre',
      label: 'Transmettre',
      Icon: Send,
      disabled: isAlreadyTransmitted,
      disabledReason: isAlreadyTransmitted
        ? 'Ce courrier a déjà été transmis'
        : '',
      itemClass: isAlreadyTransmitted
        ? 'text-slate-400 bg-slate-50/70 opacity-50 cursor-not-allowed'
        : 'text-blue-700 hover:bg-blue-50 font-semibold cursor-pointer',
    },
    {
      id: 'rappeler',
      label: 'Rappeler',
      Icon: Bell,
      disabled: false,
      disabledReason: '',
      itemClass: 'text-amber-800 hover:bg-amber-50 font-semibold cursor-pointer',
    },
    {
      id: 'supprimer',
      label: 'Supprimer',
      Icon: Trash2,
      disabled: false,
      disabledReason: '',
      itemClass: 'text-rose-700 hover:bg-rose-50 font-semibold cursor-pointer',
    },
  ];
};

const getServiceDestinataireLabel = (courrier) => {
  return (
    courrier?.personnel?.structure?.nom_structure ||
    courrier?.personnel_detail?.structure?.nom_structure ||
    courrier?.personnel_detail?.nom_prenom ||
    courrier?.personnel?.nom_prenom ||
    courrier?.service_destinataire ||
    courrier?.structure_destinataire ||
    courrier?.destinataire_service ||
    courrier?.destinataire_nom ||
    courrier?.destinataire ||
    '-'
  );
};

const getDateArriveeAffichage = (dateString) => {
  if (!dateString) return '-';
  if (typeof dateString === 'string') {
    if (dateString.includes('T')) return dateString.split('T')[0];
    if (/^\d{4}-\d{2}-\d{2}/.test(dateString)) return dateString.slice(0, 10);
  }
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return String(dateString);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getCategorieTemporelle = (dateString) => {
  if (!dateString) return 'Plus ancien';

  const dateEnregistrement = new Date(dateString);
  if (Number.isNaN(dateEnregistrement.getTime())) return 'Plus ancien';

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

function ListeCourriersEntrants({
  onEditCourrier,
  onTransmitCourrier,
  onRemindCourrier,
}) {
  const navigate = useNavigate();

  const [courriers, setCourriers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [filtreStatut, setFiltreStatut] = useState('tous');

  const [selectedCourrier, setSelectedCourrier] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [collapsedSections, setCollapsedSections] = useState({});
  const [openMenuId, setOpenMenuId] = useState(null);
  const [actionFeedback, setActionFeedback] = useState(null);

  const isFetchingRef = useRef(false);

  /**
   * Charge la liste. En mode `silent`, pas de loader plein écran :
   * utilisé par le rafraîchissement automatique en arrière-plan.
   */
  const fetchCourriers = useCallback(async ({ silent = false } = {}) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const response = await authFetch('http://127.0.0.1:8000/api/courriers-entrants/');
      if (!response.ok) {
        throw new Error('Impossible de charger les courriers entrants');
      }
      const data = await response.json();
      const listData = Array.isArray(data)
        ? data
        : Array.isArray(data?.results)
          ? data.results
          : [];

      setCourriers(listData);
      setError(null);

      // Garde la fenêtre « Voir détails » synchronisée avec les nouvelles données
      setSelectedCourrier((prev) =>
        prev ? listData.find((c) => c.id === prev.id) || prev : prev
      );
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setLoading(false);
      isFetchingRef.current = false;
    }
  }, []);

  // Chargement initial + rafraîchissement automatique
  useEffect(() => {
    fetchCourriers();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchCourriers({ silent: true });
      }
    }, AUTO_REFRESH_MS);

    // Rafraîchit aussi dès que la secrétaire revient sur l'onglet
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchCourriers({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }, [fetchCourriers]);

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
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce courrier entrant ?')) {
      return;
    }

    setDeletingId(id);
    try {
      const response = await authFetch(
        `http://127.0.0.1:8000/api/courriers-entrants/${id}/`,
        {
          method: 'DELETE',
        }
      );

      if (response.ok) {
        setCourriers((prev) => prev.filter((c) => c.id !== id));
        if (selectedCourrier?.id === id) setSelectedCourrier(null);
        setActionFeedback('Courrier entrant supprimé.');
      } else {
        alert('Erreur lors de la suppression du courrier entrant.');
      }
    } catch (err) {
      console.error('Erreur de suppression :', err);
      alert('Impossible de joindre le serveur.');
    } finally {
      setDeletingId(null);
    }
  };

  /**
   * Avant d'ouvrir le formulaire de modification, on revérifie l'état
   * côté serveur : le destinataire a pu lire le courrier entre deux
   * rafraîchissements de la liste.
   */
  const verifierModificationServeur = async (courrier) => {
    try {
      const response = await authFetch(
        `http://127.0.0.1:8000/api/courriers-entrants/${courrier.id}/`
      );
      if (!response.ok) return courrier;
      const frais = await response.json();
      setCourriers((prev) => prev.map((c) => (c.id === frais.id ? frais : c)));
      return frais;
    } catch {
      return courrier;
    }
  };

  const handleActionSelect = async (actionId, courrier) => {
    const isAlreadyTransmitted = getStatutInfo(courrier).label === 'Transmis';
    const canModify = isModificationAutorisee(courrier);

    if (
      (actionId === 'transmettre' && isAlreadyTransmitted) ||
      (actionId === 'modifier' && !canModify)
    ) {
      return;
    }

    setOpenMenuId(null);

    if (actionId === 'modifier') {
      const frais = await verifierModificationServeur(courrier);
      if (!isModificationAutorisee(frais)) {
        setActionFeedback(
          `Le courrier ${frais.reference || frais.numero_ordre} vient d'être lu par son destinataire : il ne peut plus être modifié.`
        );
        return;
      }
      courrier = frais;
    }

    if (actionId === 'voir') {
      setSelectedCourrier(courrier);
      return;
    }

    if (actionId === 'modifier') {
      if (typeof onEditCourrier === 'function') {
        onEditCourrier(courrier);
      } else {
        navigate('nouveau', {
          state: { courrier, initialView: 'saisie', mode: 'edit' },
        });
      }
      return;
    }

    if (actionId === 'transmettre') {
      if (typeof onTransmitCourrier === 'function') {
        onTransmitCourrier(courrier);
      } else {
        navigate('nouveau', {
          state: { courrier, initialView: 'transmission' },
        });
      }
      return;
    }

    if (actionId === 'rappeler') {
      if (typeof onRemindCourrier === 'function') {
        onRemindCourrier(courrier);
      } else {
        const serviceLabel = getServiceDestinataireLabel(courrier);
        setActionFeedback(
          `Rappel envoyé à ${serviceLabel} pour le courrier ${courrier.reference || courrier.id}.`
        );
      }
      return;
    }

    if (actionId === 'supprimer') {
      await handleDelete(courrier.id);
    }
  };

  const safeCourriers = Array.isArray(courriers) ? courriers : [];

  const courriersTries = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const dateFinMax = dateFin ? new Date(`${dateFin}T23:59:59`) : null;
    const dateDebutMin = dateDebut ? new Date(`${dateDebut}T00:00:00`) : null;

    return safeCourriers
      .filter((c) => {
        if (!c) return false;

        const serviceDestLabel = getServiceDestinataireLabel(c);
        const statutLabel = getStatutInfo(c).label;

        const matchText =
          !term ||
          (c.reference && String(c.reference).toLowerCase().includes(term)) ||
          (c.objet && String(c.objet).toLowerCase().includes(term)) ||
          (c.nom_expediteur && String(c.nom_expediteur).toLowerCase().includes(term)) ||
          (c.structure_expediteur &&
            String(c.structure_expediteur).toLowerCase().includes(term)) ||
          serviceDestLabel.toLowerCase().includes(term) ||
          statutLabel.toLowerCase().includes(term);

        const dateRef = c.date_reception || c.date || c.date_creation;
        const dateObj = dateRef ? new Date(dateRef) : null;
        const matchDateDebut = dateDebutMin
          ? Boolean(dateObj && dateObj >= dateDebutMin)
          : true;
        const matchDateFin = dateFinMax
          ? Boolean(dateObj && dateObj <= dateFinMax)
          : true;

        const matchStatut = filtreStatut === 'tous' || statutLabel === filtreStatut;

        return matchText && matchDateDebut && matchDateFin && matchStatut;
      })
      .sort((a, b) => {
        const refA = a?.date_reception || a?.date_creation || a?.date;
        const refB = b?.date_reception || b?.date_creation || b?.date;
        const timeA = refA ? new Date(refA).getTime() : 0;
        const timeB = refB ? new Date(refB).getTime() : 0;
        return timeB - timeA;
      });
  }, [safeCourriers, searchTerm, dateDebut, dateFin, filtreStatut]);

  const courriersGroupes = useMemo(() => {
    return courriersTries.reduce((acc, c) => {
      const dateGroup = c?.date_reception || c?.date_creation || c?.date;
      const categorie = getCategorieTemporelle(dateGroup);
      if (!acc[categorie]) acc[categorie] = [];
      acc[categorie].push(c);
      return acc;
    }, {});
  }, [courriersTries]);

  const hasActiveFilters = Boolean(
    searchTerm.trim() || dateDebut || dateFin || filtreStatut !== 'tous'
  );

  const resetFilters = () => {
    setSearchTerm('');
    setDateDebut('');
    setDateFin('');
    setFiltreStatut('tous');
  };

  return (
    <div className="w-full min-h-screen space-y-5 font-sans text-slate-800 bg-slate-50 p-4 sm:p-6 overflow-x-clip">
      <div className="bg-white border border-slate-200 border-l-4 border-l-blue-600 rounded-none p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 bg-blue-600 text-white rounded-none flex items-center justify-center shrink-0 mt-0.5">
            <Inbox className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-700 block">
              Registre Réception • Secrétariat
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Derniers Courriers Entrants
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Affichage de {courriersTries.length} sur {safeCourriers.length}{' '}
              courrier(s)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => fetchCourriers()}
            className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 hover:bg-slate-200/70 rounded-none transition inline-flex items-center gap-1.5 cursor-pointer"
            title="Actualiser la liste"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : 'text-slate-600'}`}
            />
            <span className="hidden sm:inline">Actualiser</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('nouveau')}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-none text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau courrier entrant</span>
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

      <div className="bg-white p-4 border border-slate-200 rounded-none space-y-3 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Ref, expéditeur, objet, service..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 bg-slate-50 focus:bg-white transition"
            />
          </div>

          <div className="flex items-center gap-1.5 border border-slate-200 rounded-none px-2.5 py-1.5 bg-slate-50 focus-within:bg-white focus-within:border-blue-600 transition">
            <span className="text-[11px] text-slate-500 font-semibold shrink-0">
              Du :
            </span>
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
              className="bg-transparent text-xs text-slate-700 w-full focus:outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-1.5 border border-slate-200 rounded-none px-2.5 py-1.5 bg-slate-50 focus-within:bg-white focus-within:border-blue-600 transition">
            <span className="text-[11px] text-slate-500 font-semibold shrink-0">
              Au :
            </span>
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="date"
              value={dateFin}
              onChange={(e) => setDateFin(e.target.value)}
              className="bg-transparent text-xs text-slate-700 w-full focus:outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
              className="w-full text-xs font-medium border border-slate-200 rounded-none px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 bg-slate-50 focus:bg-white text-slate-700 cursor-pointer transition"
            >
              <option value="tous">Tous les statuts</option>
              <option value="Enregistré">Enregistré</option>
              <option value="Transmis">Transmis</option>
              <option value="En Retard">En Retard</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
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
          <p>{error}. Vérifiez la connexion au serveur backend.</p>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-slate-500 bg-white rounded-none border border-slate-200 shadow-2xs">
          <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-2 text-blue-600" />
          <p className="text-xs font-medium">Chargement de la liste des courriers...</p>
        </div>
      ) : courriersTries.length === 0 ? (
        <div className="p-12 text-center text-slate-500 bg-white rounded-none border border-dashed border-slate-300 shadow-2xs space-y-2">
          <FileText className="w-10 h-10 mx-auto text-slate-300" />
          <p className="text-sm font-bold text-slate-800">
            Aucun courrier ne correspond à vos critères
          </p>
          <p className="text-xs text-slate-400">
            {hasActiveFilters
              ? 'Modifiez la recherche, les dates ou réinitialisez les filtres.'
              : 'Cliquez sur « Nouveau courrier entrant » pour enregistrer un document.'}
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
                  <span>{periode}</span>
                  <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[10px] px-2 py-0.5 rounded-none font-bold">
                    {listeSect.length}
                  </span>
                </div>

                <div className="bg-white rounded-none border border-slate-200 shadow-2xs overflow-visible">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                        <th className="py-2.5 px-3 w-9 text-center">
                          <button
                            type="button"
                            onClick={() => toggleSection(periode)}
                            className="p-0.5 hover:bg-slate-200 text-slate-700 rounded-none transition-colors cursor-pointer inline-flex items-center justify-center"
                            title={
                              isCollapsed
                                ? 'Afficher la section'
                                : 'Masquer la section'
                            }
                            aria-expanded={!isCollapsed}
                          >
                            {isCollapsed ? (
                              <ChevronRight className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </th>
                        <th className="py-2.5 px-3">Ref</th>
                        <th className="py-2.5 px-3">Expéditeur</th>
                        <th className="py-2.5 px-3">Objet</th>
                        <th className="py-2.5 px-3">Date Arrivée</th>
                        <th className="py-2.5 px-3">Statut</th>
                        <th className="py-2.5 px-3">Service Destinataire</th>
                        <th className="py-2.5 px-3 text-center w-16">Actions</th>
                      </tr>
                    </thead>
                    {!isCollapsed && (
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {listeSect.map((c, idx) => {
                          const rowKey = c.id || `${periode}-${idx}`;
                          const expediteurNom = c.nom_expediteur || c.expediteur || '-';
                          const dateArriveeLabel = getDateArriveeAffichage(
                            c.date_reception || c.date_creation || c.date
                          );
                          const serviceDestinataireNom = getServiceDestinataireLabel(c);
                          const statutInfo = getStatutInfo(c);
                          const actions = getActionsDisponibles(c);
                          const isMenuOpen = openMenuId === rowKey;
                          const nbPj = Array.isArray(c?.pieces_jointes)
                            ? c.pieces_jointes.length
                            : 0;

                          return (
                            <tr
                              key={rowKey}
                              className="hover:bg-blue-50/40 transition-colors"
                            >
                              <td className="py-2.5 px-3 text-center text-slate-300 select-none">
                                •
                              </td>

                              <td
                                className="py-2.5 px-3 font-mono font-bold text-blue-700 whitespace-nowrap"
                                title={c.reference || 'Sans référence'}
                              >
                                {c.reference || '-'}
                              </td>

                              <td
                                className="py-2.5 px-3 font-semibold text-slate-900"
                                title={expediteurNom}
                              >
                                {expediteurNom}
                              </td>

                              <td
                                className="py-2.5 px-3 text-slate-700 max-w-[220px]"
                                title={c.objet || 'Sans objet'}
                              >
                                <div className="truncate font-medium">
                                  {c.objet || 'Sans objet'}
                                </div>
                                {nbPj > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 font-normal mt-0.5">
                                    <Paperclip className="w-3 h-3 text-blue-600" />
                                    {nbPj} pièce{nbPj > 1 ? 's' : ''} jointe
                                    {nbPj > 1 ? 's' : ''}
                                  </span>
                                )}
                              </td>

                              <td className="py-2.5 px-3 text-slate-600 font-medium whitespace-nowrap">
                                {dateArriveeLabel}
                              </td>

                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-none text-[10px] font-bold uppercase tracking-wide border ${statutInfo.badgeClass}`}
                                >
                                  {statutInfo.label}
                                </span>
                                {statutInfo.label !== 'Enregistré' && (
                                  isCourrierDejaLu(c) ? (
                                    <span
                                      className="flex items-center gap-1 mt-1 text-[10px] font-semibold text-emerald-700"
                                      title={
                                        c.date_lecture
                                          ? `Lu le ${formatDateHeure(c.date_lecture)}`
                                          : 'Lu par le destinataire'
                                      }
                                    >
                                      <CheckCheck className="w-3 h-3" />
                                      Lu
                                      {c.date_lecture
                                        ? ` le ${formatDateHeure(c.date_lecture)}`
                                        : ''}
                                    </span>
                                  ) : (
                                    <span className="block mt-1 text-[10px] text-slate-400">
                                      Non lu
                                    </span>
                                  )
                                )}
                              </td>

                              <td
                                className="py-2.5 px-3 text-slate-800 font-medium"
                                title={serviceDestinataireNom}
                              >
                                {serviceDestinataireNom}
                              </td>

                              <td className="py-2.5 px-3 whitespace-nowrap text-center relative">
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
                                    className="absolute right-4 top-9 w-44 bg-white border border-slate-200 shadow-lg rounded-none z-30 py-1 text-left"
                                  >
                                    {actions.map((act) => {
                                      const ActIcon = act.Icon;

                                      return (
                                        <button
                                          key={act.id}
                                          type="button"
                                          disabled={act.disabled}
                                          aria-disabled={act.disabled}
                                          title={act.disabledReason || act.label}
                                          onClick={() => handleActionSelect(act.id, c)}
                                          className={`w-full px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors ${act.itemClass}`}
                                        >
                                          <span className="flex items-center gap-2">
                                            <ActIcon className="w-3.5 h-3.5 shrink-0" />
                                            <span>{act.label}</span>
                                          </span>
                                          {act.disabled && (
                                            <span className="text-[9px] uppercase font-semibold text-slate-400">
                                              {act.id === 'modifier' ? 'Lu' : 'Fait'}
                                            </span>
                                          )}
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

      {selectedCourrier && (
        <div
          onClick={() => setSelectedCourrier(null)}
          className="fixed inset-0 bg-slate-900/45 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-none max-w-2xl w-full shadow-2xl border border-slate-300 overflow-hidden flex flex-col"
          >
            <div className="bg-blue-600 text-white px-6 py-4 flex justify-between items-start gap-3">
              <div>
                <span
                  className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-none border ${
                    getStatutInfo(selectedCourrier).badgeClass
                  }`}
                >
                  {getStatutInfo(selectedCourrier).label}
                </span>
                <h2 className="text-base font-bold text-white mt-2">
                  Ref : {selectedCourrier.reference || 'Aucune'}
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

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-none">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">
                    Expéditeur
                  </p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selectedCourrier.nom_expediteur ||
                      selectedCourrier.expediteur ||
                      'Non renseigné'}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-none">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">
                    Date Arrivée
                  </p>
                  <p className="font-bold text-blue-700 mt-0.5">
                    {getDateArriveeAffichage(
                      selectedCourrier.date_reception ||
                        selectedCourrier.date_creation ||
                        selectedCourrier.date
                    )}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-none">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">
                    Service Destinataire
                  </p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {getServiceDestinataireLabel(selectedCourrier)}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-none">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">
                    Objet
                  </p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selectedCourrier.objet || 'Aucun objet renseigné'}
                  </p>
                </div>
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
                          <span className="truncate">
                            {pj.nom_original || 'Document joint'}
                          </span>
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
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs rounded-none transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {deletingId === selectedCourrier.id ? 'Suppression...' : 'Supprimer'}
                </span>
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

export default ListeCourriersEntrants;
