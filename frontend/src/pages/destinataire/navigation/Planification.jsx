import React, { useState, useEffect, useMemo } from 'react';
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
  Trash2,
  Pencil,
  Send,
  Save,
  MoreVertical,
  Inbox,
  CheckCircle2,
  FolderKanban,
} from 'lucide-react';

import { authFetch } from '../../api/apiClient.js';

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
      dotClass: 'bg-rose-600',
    };
  }

  if (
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
      dotClass: 'bg-amber-500',
    };
  }

  return {
    label: 'Enregistré',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    dotClass: 'bg-blue-600',
  };
};

const getExpediteurLabel = (courrier) =>
  courrier?.expediteur_service ||
  courrier?.expediteur_nom ||
  courrier?.expediteur ||
  '-';

const getServiceDestinataireLabel = (courrier) =>
  courrier?.destinataire_service ||
  courrier?.destinataire_nom ||
  courrier?.service_destinataire ||
  courrier?.destinataire ||
  '-';

const getDateAffichage = (dateString) => {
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

  const diffJours = Math.floor((aujourdhui - cible) / (1000 * 60 * 60 * 24));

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

function Planification({
  onNewClick,
  onEditCourrier,
  onTransmitCourrier,
  onRemindCourrier,
}) {
  const [courriers, setCourriers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeTab, setActiveTab] = useState('suivi'); // 'suivi' | 'relances'
  const [searchTerm, setSearchTerm] = useState('');
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [filtreStatut, setFiltreStatut] = useState('tous');

  const [selectedCourrier, setSelectedCourrier] = useState(null);
  const [courrierATransmettre, setCourrierATransmettre] = useState(null);
  const [courrierARappeler, setCourrierARappeler] = useState(null);

  const [personnelOptions, setPersonnelOptions] = useState([]);
  const [destinataireId, setDestinataireId] = useState('');
  const [instructionTransmission, setInstructionTransmission] = useState('');
  const [motifRappel, setMotifRappel] = useState('');
  const [isSubmittingModal, setIsSubmittingModal] = useState(false);

  const [savingId, setSavingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [collapsedSections, setCollapsedSections] = useState({});
  const [openMenuId, setOpenMenuId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
  };

  const fetchCourriers = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await authFetch('http://127.0.0.1:8000/api/courriers-internes/');
      if (!response.ok) {
        throw new Error('Impossible de charger les données de suivi');
      }
      const data = await response.json();
      const listData = Array.isArray(data)
        ? data
        : Array.isArray(data?.results)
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
    const fetchPersonnels = async () => {
      try {
        const res = await authFetch('http://127.0.0.1:8000/api/personnels/');
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data) ? data : data?.results || [];
          setPersonnelOptions(
            list.map((p) => ({
              value: p.id,
              label: `${p.nom_prenom} (${p.fonction || 'Sans fonction'})`,
            }))
          );
        }
      } catch (err) {
        console.error('Erreur chargement personnels :', err);
      }
    };
    fetchPersonnels();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedCourrier(null);
        setCourrierATransmettre(null);
        setCourrierARappeler(null);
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

  const handleSaveCourrier = async (courrier) => {
    if (!courrier) return;
    setSavingId(courrier.id);
    try {
      const payload = {
        ...courrier,
        est_transmis: false,
        statut: courrier.statut === 'Transmis' ? 'Transmis' : 'Enregistré',
        statut_transmission:
          courrier.statut_transmission === 'Transmis' ? 'Transmis' : 'Enregistré',
      };

      const res = await authFetch(
        `http://127.0.0.1:8000/api/courriers-internes/${courrier.id}/`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      if (res.ok) {
        const updated = await res.json();
        setCourriers((prev) =>
          prev.map((item) => (item.id === courrier.id ? { ...item, ...updated } : item))
        );
        if (selectedCourrier?.id === courrier.id) {
          setSelectedCourrier((prev) => ({ ...prev, ...updated }));
        }
      }
      showToast(
        'success',
        `Dossier ${courrier.reference || courrier.id} enregistré (pièce jointe facultative).`
      );
    } catch (err) {
      console.error('Erreur enregistrement :', err);
      showToast('error', "Erreur lors de l'enregistrement du dossier.");
    } finally {
      setSavingId(null);
    }
  };

  const handleOpenTransmit = (courrier) => {
    if (!courrier) return;
    if (typeof onTransmitCourrier === 'function') {
      onTransmitCourrier(courrier);
      return;
    }
    setSelectedCourrier(null);
    setDestinataireId(courrier?.personnel || '');
    setInstructionTransmission(courrier?.instruction || '');
    setCourrierATransmettre(courrier);
  };

  const handleOpenRemind = (courrier) => {
    if (!courrier) return;
    if (typeof onRemindCourrier === 'function') {
      onRemindCourrier(courrier);
      return;
    }
    setMotifRappel('');
    setCourrierARappeler(courrier);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Confirmer la suppression définitive de cet élément ?')) {
      return;
    }
    setDeletingId(id);
    try {
      const response = await authFetch(
        `http://127.0.0.1:8000/api/courriers-internes/${id}/`,
        { method: 'DELETE' }
      );
      if (response.ok) {
        setCourriers((prev) => prev.filter((c) => c.id !== id));
        if (selectedCourrier?.id === id) setSelectedCourrier(null);
        showToast('success', 'Élément supprimé du registre.');
      } else {
        showToast('error', 'Suppression refusée par le serveur.');
      }
    } catch (err) {
      console.error('Erreur suppression :', err);
      showToast('error', 'Impossible de joindre le serveur.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmTransmission = async (e) => {
    e.preventDefault();
    if (!courrierATransmettre) return;
    setIsSubmittingModal(true);
    try {
      const payload = {
        est_transmis: true,
        statut: 'Transmis',
        statut_transmission: 'Transmis',
        ...(destinataireId ? { personnel: Number(destinataireId) } : {}),
        ...(instructionTransmission.trim()
          ? { instruction: instructionTransmission.trim() }
          : {}),
      };

      const res = await authFetch(
        `http://127.0.0.1:8000/api/courriers-internes/${courrierATransmettre.id}/`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      if (res.ok) {
        const updated = await res.json();
        setCourriers((prev) =>
          prev.map((item) =>
            item.id === courrierATransmettre.id
              ? { ...item, ...updated, statut: 'Transmis', statut_transmission: 'Transmis' }
              : item
          )
        );
      }
      showToast(
        'success',
        `Courrier ${courrierATransmettre.reference || courrierATransmettre.id} transmis.`
      );
      setCourrierATransmettre(null);
      setDestinataireId('');
      setInstructionTransmission('');
    } catch (err) {
      console.error('Erreur transmission :', err);
      showToast('error', 'Erreur lors de la transmission.');
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const handleConfirmRappel = async (e) => {
    e.preventDefault();
    if (!courrierARappeler) return;
    setIsSubmittingModal(true);
    try {
      const serviceLabel = getServiceDestinataireLabel(courrierARappeler);
      await authFetch(
        `http://127.0.0.1:8000/api/courriers-internes/${courrierARappeler.id}/rappeler/`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ motif: motifRappel.trim() }),
        }
      ).catch(() => null);

      showToast(
        'success',
        `Relance envoyée à ${serviceLabel} (${courrierARappeler.reference || courrierARappeler.id}).`
      );
      setCourrierARappeler(null);
      setMotifRappel('');
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const handleActionSelect = async (actionId, courrier) => {
    setOpenMenuId(null);
    if (actionId === 'voir') {
      setSelectedCourrier(courrier);
    } else if (actionId === 'modifier') {
      if (typeof onEditCourrier === 'function') {
        onEditCourrier(courrier);
      } else {
        setSelectedCourrier(courrier);
      }
    } else if (actionId === 'enregistrer') {
      await handleSaveCourrier(courrier);
    } else if (actionId === 'transmettre') {
      handleOpenTransmit(courrier);
    } else if (actionId === 'rappeler') {
      handleOpenRemind(courrier);
    } else if (actionId === 'supprimer') {
      await handleDelete(courrier.id);
    }
  };

  const safeCourriers = Array.isArray(courriers) ? courriers : [];

  const kpis = useMemo(() => {
    let total = safeCourriers.length;
    let enregistres = 0;
    let transmis = 0;
    let enRetard = 0;

    for (const c of safeCourriers) {
      const label = getStatutInfo(c).label;
      if (label === 'En Retard') enRetard += 1;
      else if (label === 'Transmis') transmis += 1;
      else enregistres += 1;
    }

    return { total, enregistres, transmis, enRetard };
  }, [safeCourriers]);

  const courriersFiltres = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const dateFinMax = dateFin ? new Date(`${dateFin}T23:59:59`) : null;
    const dateDebutMin = dateDebut ? new Date(`${dateDebut}T00:00:00`) : null;

    return safeCourriers
      .filter((c) => {
        if (!c) return false;
        const statutLabel = getStatutInfo(c).label;

        if (activeTab === 'relances' && statutLabel === 'Transmis') {
          return false;
        }

        const expediteurLabel = getExpediteurLabel(c);
        const serviceDestLabel = getServiceDestinataireLabel(c);

        const matchText =
          !term ||
          (c.reference && String(c.reference).toLowerCase().includes(term)) ||
          (c.objet && String(c.objet).toLowerCase().includes(term)) ||
          expediteurLabel.toLowerCase().includes(term) ||
          serviceDestLabel.toLowerCase().includes(term) ||
          statutLabel.toLowerCase().includes(term);

        const dateRef = c.date || c.date_creation;
        const dateObj = dateRef ? new Date(dateRef) : null;
        const matchDateDebut = dateDebutMin ? Boolean(dateObj && dateObj >= dateDebutMin) : true;
        const matchDateFin = dateFinMax ? Boolean(dateObj && dateObj <= dateFinMax) : true;
        const matchStatut = filtreStatut === 'tous' || statutLabel === filtreStatut;

        return matchText && matchDateDebut && matchDateFin && matchStatut;
      })
      .sort((a, b) => {
        const refA = a?.date || a?.date_creation;
        const refB = b?.date || b?.date_creation;
        const timeA = refA ? new Date(refA).getTime() : 0;
        const timeB = refB ? new Date(refB).getTime() : 0;
        return timeB - timeA;
      });
  }, [safeCourriers, activeTab, searchTerm, dateDebut, dateFin, filtreStatut]);

  const courriersGroupes = useMemo(() => {
    return courriersFiltres.reduce((acc, c) => {
      const categorie = getCategorieTemporelle(c?.date || c?.date_creation);
      if (!acc[categorie]) acc[categorie] = [];
      acc[categorie].push(c);
      return acc;
    }, {});
  }, [courriersFiltres]);

  const hasActiveFilters = Boolean(
    searchTerm.trim() || dateDebut || dateFin || filtreStatut !== 'tous'
  );

  const resetFilters = () => {
    setSearchTerm('');
    setDateDebut('');
    setDateFin('');
    setFiltreStatut('tous');
  };

  const actionsDisponibles = [
    { id: 'voir', label: 'Voir détails', Icon: Eye, cls: 'text-slate-700 hover:bg-slate-100' },
    { id: 'modifier', label: 'Modifier', Icon: Pencil, cls: 'text-slate-700 hover:bg-slate-100' },
    { id: 'enregistrer', label: 'Enregistrer', Icon: Save, cls: 'text-slate-800 hover:bg-slate-100 font-semibold' },
    { id: 'transmettre', label: 'Transmettre', Icon: Send, cls: 'text-blue-700 hover:bg-blue-50 font-semibold' },
    { id: 'rappeler', label: 'Rappeler', Icon: Bell, cls: 'text-amber-800 hover:bg-amber-50 font-semibold' },
    { id: 'supprimer', label: 'Supprimer', Icon: Trash2, cls: 'text-rose-700 hover:bg-rose-50 font-semibold' },
  ];

  return (
    <div className="w-full min-h-screen bg-slate-50 text-slate-800 font-sans p-4 sm:p-6 overflow-x-clip">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Barre supérieure professionnelle */}
        <header className="bg-white border border-slate-200 border-l-4 border-l-blue-600 rounded-none p-5 shadow-2xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-700">
                  Espace Dessinateur de Courrier • Apport &amp; Suivi
                </span>
                <span className="px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                  Suivi Opérationnel
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Apport &amp; Suivi des Courriers
              </h1>
              <p className="text-xs text-slate-500">
                Pilotage des apports, contrôle des délais de traitement et relances de service.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
              <button
                type="button"
                onClick={fetchCourriers}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-none transition inline-flex items-center gap-1.5 cursor-pointer"
                title="Actualiser les données"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : 'text-slate-600'}`}
                />
                <span>Actualiser</span>
              </button>

              {typeof onNewClick === 'function' && (
                <button
                  type="button"
                  onClick={onNewClick}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none transition inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nouvel apport</span>
                </button>
              )}
            </div>
          </div>

          {/* Onglets de navigation interne */}
          <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setActiveTab('suivi')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-none border transition inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'suivi'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span>Apport &amp; Suivi ({kpis.total})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('relances')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-none border transition inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'relances'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>À traiter / Relancer ({kpis.enregistres + kpis.enRetard})</span>
            </button>
          </div>
        </header>

        {/* Indicateurs clés (KPIs) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200 p-4 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Total Apports
              </p>
              <p className="text-xl font-bold text-slate-900 mt-1">{kpis.total}</p>
            </div>
            <div className="w-9 h-9 bg-slate-100 text-slate-700 flex items-center justify-center border border-slate-200">
              <Inbox className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-4 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                Enregistrés
              </p>
              <p className="text-xl font-bold text-blue-700 mt-1">{kpis.enregistres}</p>
            </div>
            <div className="w-9 h-9 bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-200">
              <FileText className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-4 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                Transmis
              </p>
              <p className="text-xl font-bold text-amber-800 mt-1">{kpis.transmis}</p>
            </div>
            <div className="w-9 h-9 bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-4 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                En Retard
              </p>
              <p className="text-xl font-bold text-rose-700 mt-1">{kpis.enRetard}</p>
            </div>
            <div className="w-9 h-9 bg-rose-50 text-rose-700 flex items-center justify-center border border-rose-200">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
        </section>

        {/* Notification */}
        {toast && (
          <div
            className={`px-4 py-3 border border-l-4 rounded-none flex items-center justify-between gap-3 text-xs ${
              toast.type === 'error'
                ? 'bg-rose-50 border-rose-200 border-l-rose-600 text-rose-900'
                : 'bg-blue-50 border-blue-200 border-l-blue-600 text-blue-900'
            }`}
          >
            <span className="font-semibold">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-1 hover:bg-black/5 rounded-none cursor-pointer"
              aria-label="Fermer la notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Barre de filtres */}
        <section className="bg-white p-4 border border-slate-200 rounded-none shadow-2xs space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Référence, objet, émetteur, service..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-none bg-slate-50 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none transition"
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

            <select
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
              className="w-full text-xs font-medium border border-slate-200 rounded-none px-3 py-2 bg-slate-50 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 text-slate-700 outline-none cursor-pointer transition"
            >
              <option value="tous">Tous les statuts</option>
              <option value="Enregistré">Enregistré</option>
              <option value="Transmis">Transmis</option>
              <option value="En Retard">En Retard</option>
            </select>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
            <span>
              <strong>{courriersFiltres.length}</strong> résultat(s) affiché(s) sur{' '}
              <strong>{safeCourriers.length}</strong>
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-rose-600 hover:underline inline-flex items-center gap-1 font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Réinitialiser les filtres</span>
              </button>
            )}
          </div>
        </section>

        {/* Erreur API */}
        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 border-l-4 border-l-rose-600 rounded-none flex items-center gap-3 text-rose-800 text-xs">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
            <p>{error}. Vérifiez la connexion au serveur backend.</p>
          </div>
        )}

        {/* États chargement / vide / liste groupée */}
        {loading ? (
          <div className="p-14 text-center text-slate-500 bg-white border border-slate-200 shadow-2xs">
            <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-2.5 text-blue-600" />
            <p className="text-xs font-medium">Chargement du registre de suivi...</p>
          </div>
        ) : courriersFiltres.length === 0 ? (
          <div className="p-14 text-center text-slate-500 bg-white border border-dashed border-slate-300 shadow-2xs space-y-2">
            <FileText className="w-10 h-10 mx-auto text-slate-300" />
            <p className="text-sm font-bold text-slate-800">
              Aucun dossier ne correspond aux critères sélectionnés
            </p>
            <p className="text-xs text-slate-400">
              {hasActiveFilters
                ? 'Ajustez vos mots-clés, dates ou statuts.'
                : 'Aucun apport enregistré pour le moment.'}
            </p>
          </div>
        ) : (
          <div className="space-y-6 pb-10">
            {ORDRE_PERIODES.map((periode) => {
              const listeSect = courriersGroupes[periode];
              if (!listeSect || listeSect.length === 0) return null;

              const isCollapsed = Boolean(collapsedSections[periode]);

              return (
                <div key={periode} className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-white px-3.5 py-2 border border-slate-200 w-fit shadow-2xs">
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                    <span>{periode}</span>
                    <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[10px] px-2 py-0.5 font-bold">
                      {listeSect.length}
                    </span>
                  </div>

                  <div className="bg-white border border-slate-200 shadow-2xs overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs min-w-[780px]">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                          <th className="py-2.5 px-3 w-10 text-center">
                            <button
                              type="button"
                              onClick={() => toggleSection(periode)}
                              className="p-0.5 hover:bg-slate-200 text-slate-700 inline-flex items-center justify-center cursor-pointer"
                              title={isCollapsed ? 'Déplier' : 'Replier'}
                              aria-expanded={!isCollapsed}
                            >
                              {isCollapsed ? (
                                <ChevronRight className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">Référence</th>
                          <th className="py-2.5 px-3">Émetteur</th>
                          <th className="py-2.5 px-3">Objet</th>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Statut</th>
                          <th className="py-2.5 px-3">Service Destinataire</th>
                          <th className="py-2.5 px-3 text-center w-16">Actions</th>
                        </tr>
                      </thead>

                      {!isCollapsed && (
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {listeSect.map((c, idx) => {
                            const rowKey = c.id || `${periode}-${idx}`;
                            const expediteurNom = getExpediteurLabel(c);
                            const dateLabel = getDateAffichage(c.date || c.date_creation);
                            const serviceDestNom = getServiceDestinataireLabel(c);
                            const statutInfo = getStatutInfo(c);
                            const isMenuOpen = openMenuId === rowKey;
                            const nbPj = Array.isArray(c?.pieces_jointes)
                              ? c.pieces_jointes.length
                              : 0;

                            return (
                              <tr
                                key={rowKey}
                                className="hover:bg-blue-50/40 transition-colors"
                              >
                                <td className="py-2.5 px-3 text-center">
                                  <span
                                    className={`inline-block w-2 h-2 rounded-full ${statutInfo.dotClass}`}
                                    title={statutInfo.label}
                                  />
                                </td>

                                <td className="py-2.5 px-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                                  {c.reference || '-'}
                                </td>

                                <td className="py-2.5 px-3 font-semibold text-slate-900">
                                  {expediteurNom}
                                </td>

                                <td className="py-2.5 px-3 text-slate-700 max-w-[240px]">
                                  <div className="truncate font-medium">
                                    {c.objet || 'Sans objet'}
                                  </div>
                                  {nbPj > 0 && (
                                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 mt-0.5">
                                      <Paperclip className="w-3 h-3 text-blue-600" />
                                      {nbPj} pièce{nbPj > 1 ? 's' : ''} jointe
                                      {nbPj > 1 ? 's' : ''}
                                    </span>
                                  )}
                                </td>

                                <td className="py-2.5 px-3 text-slate-600 font-medium whitespace-nowrap">
                                  {dateLabel}
                                </td>

                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <span
                                    className={`inline-block px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide border ${statutInfo.badgeClass}`}
                                  >
                                    {statutInfo.label}
                                  </span>
                                </td>

                                <td className="py-2.5 px-3 text-slate-800 font-medium">
                                  {serviceDestNom}
                                </td>

                                <td className="py-2.5 px-3 whitespace-nowrap text-center relative">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenMenuId(isMenuOpen ? null : rowKey);
                                    }}
                                    className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-slate-100 inline-flex items-center justify-center transition cursor-pointer"
                                    aria-label="Options"
                                    aria-expanded={isMenuOpen}
                                  >
                                    <MoreVertical className="w-4 h-4" />
                                  </button>

                                  {isMenuOpen && (
                                    <div
                                      onClick={(e) => e.stopPropagation()}
                                      className="absolute right-4 top-9 w-44 bg-white border border-slate-200 shadow-lg z-30 py-1 text-left"
                                    >
                                      {actionsDisponibles.map((act) => {
                                        const ActIcon = act.Icon;
                                        return (
                                          <button
                                            key={act.id}
                                            type="button"
                                            onClick={() => handleActionSelect(act.id, c)}
                                            className={`w-full px-3 py-2 text-xs flex items-center gap-2 transition-colors cursor-pointer ${act.cls}`}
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

        {/* Modal Détails */}
        {selectedCourrier && (
          <div
            onClick={() => setSelectedCourrier(null)}
            className="fixed inset-0 bg-slate-900/45 z-50 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white max-w-2xl w-full shadow-2xl border border-slate-300 overflow-hidden flex flex-col"
            >
              <div className="bg-blue-600 text-white px-6 py-4 flex justify-between items-start gap-3">
                <div>
                  <span
                    className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 border ${
                      getStatutInfo(selectedCourrier).badgeClass
                    }`}
                  >
                    {getStatutInfo(selectedCourrier).label}
                  </span>
                  <h2 className="text-base font-bold text-white mt-2">
                    Référence : {selectedCourrier.reference || 'Aucune'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCourrier(null)}
                  className="p-1.5 text-blue-100 hover:text-white hover:bg-blue-700 transition cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 border border-slate-200">
                    <p className="text-slate-400 font-semibold uppercase text-[10px]">
                      Émetteur
                    </p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {getExpediteurLabel(selectedCourrier)}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200">
                    <p className="text-slate-400 font-semibold uppercase text-[10px]">
                      Date
                    </p>
                    <p className="font-bold text-blue-700 mt-0.5">
                      {getDateAffichage(
                        selectedCourrier.date || selectedCourrier.date_creation
                      )}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200">
                    <p className="text-slate-400 font-semibold uppercase text-[10px]">
                      Service Destinataire
                    </p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {getServiceDestinataireLabel(selectedCourrier)}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200">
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
                    Pièces jointes (facultatives)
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
                          className="flex items-center justify-between p-2.5 bg-blue-50/70 hover:bg-blue-100/70 border border-blue-200 text-xs text-blue-800 font-semibold transition-colors"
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
                    <p className="text-xs text-slate-400 italic p-3 bg-slate-50 border border-dashed border-slate-300">
                      Aucune pièce jointe liée.
                    </p>
                  )}
                </div>
              </div>

              <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleDelete(selectedCourrier.id)}
                  disabled={deletingId === selectedCourrier.id}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {deletingId === selectedCourrier.id ? 'Suppression...' : 'Supprimer'}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveCourrier(selectedCourrier)}
                    disabled={savingId === selectedCourrier.id}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {savingId === selectedCourrier.id ? 'Enregistrement...' : 'Enregistrer'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenTransmit(selectedCourrier)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Transmettre</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal Transmission */}
        {courrierATransmettre && (
          <div
            onClick={() => setCourrierATransmettre(null)}
            className="fixed inset-0 bg-slate-900/45 z-50 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white max-w-md w-full shadow-2xl border border-slate-300 overflow-hidden"
            >
              <div className="bg-blue-600 text-white px-5 py-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">Transmettre le courrier</h3>
                  <p className="text-xs text-blue-100 mt-0.5">
                    Réf : {courrierATransmettre.reference || courrierATransmettre.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCourrierATransmettre(null)}
                  className="p-1 text-blue-100 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmTransmission} className="p-5 space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Destinataire :
                  </label>
                  <select
                    value={destinataireId}
                    onChange={(e) => setDestinataireId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-600 text-xs outline-none"
                  >
                    <option value="">-- Conserver le service indiqué --</option>
                    {personnelOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Instruction :
                  </label>
                  <textarea
                    rows={3}
                    value={instructionTransmission}
                    onChange={(e) => setInstructionTransmission(e.target.value)}
                    placeholder="Consigne de traitement..."
                    className="w-full px-3 py-2 border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-600 text-xs outline-none resize-none"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCourrierATransmettre(null)}
                    className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingModal}
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingModal ? 'Envoi...' : 'Confirmer'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Rappel */}
        {courrierARappeler && (
          <div
            onClick={() => setCourrierARappeler(null)}
            className="fixed inset-0 bg-slate-900/45 z-50 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white max-w-md w-full shadow-2xl border border-slate-300 overflow-hidden"
            >
              <div className="bg-blue-600 text-white px-5 py-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">Envoyer une relance</h3>
                  <p className="text-xs text-blue-100 mt-0.5">
                    Réf : {courrierARappeler.reference || courrierARappeler.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCourrierARappeler(null)}
                  className="p-1 text-blue-100 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmRappel} className="p-5 space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Motif de la relance :
                  </label>
                  <textarea
                    rows={3}
                    value={motifRappel}
                    onChange={(e) => setMotifRappel(e.target.value)}
                    placeholder="Précisez l'urgence ou le point de suivi..."
                    className="w-full px-3 py-2 border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-600 text-xs outline-none resize-none"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCourrierARappeler(null)}
                    className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingModal}
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingModal ? 'Envoi...' : 'Envoyer la relance'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Planification;