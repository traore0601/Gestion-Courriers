import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail,
  Send,
  ArrowUpRight,
  Inbox,
  Layers,
  TrendingUp,
  RefreshCw,
  ChevronRight,
  Plus,
  Calendar,
  Clock,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';

import { authFetch } from './api/apiClient.js';

const TYPE_COURRIER_CONFIG = {
  entrant: {
    label: 'entrant',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-300',
  },
  sortant: {
    label: 'sortant',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  interne: {
    label: 'interne',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
};

function getPeriodStartDate(period = 'tout', now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (period === 'cette_semaine') {
    const day = start.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    start.setDate(start.getDate() + diffToMonday);
    return start;
  }

  if (period === 'ce_mois') {
    start.setDate(1);
    return start;
  }

  if (period === 'cette_annee') {
    start.setMonth(0, 1);
    return start;
  }

  return null;
}

function getRegistrationDateRaw(item) {
  return (
    item?.date_enregistrement ||
    item?.date_creation ||
    item?.created_at ||
    item?.date ||
    item?.date_reception ||
    null
  );
}

function formatDateEnregistrement(rawDate) {
  if (!rawDate) return '-';
  if (typeof rawDate === 'string') {
    if (rawDate.includes('T')) {
      return rawDate.split('T')[0];
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
      return rawDate.slice(0, 10);
    }
  }
  const d = new Date(rawDate);
  if (!Number.isNaN(d.getTime())) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return String(rawDate);
}

function truncateWithEllipsis(value, maxLength = 7) {
  const text = String(value ?? '').trim();
  if (!text) return '-';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}...`;
}

function isCourrierEnRetard(item) {
  const st = String(item?.statut_raw || item?.statut || '').toLowerCase().trim();
  if (st === 'en_retard' || st === 'en retard' || st === 'retard') {
    return true;
  }
  const delai = item?.delai_de_reponse || item?.date_limite;
  if (
    delai &&
    st !== 'traite' &&
    st !== 'traité' &&
    st !== 'cloture' &&
    st !== 'clôturé' &&
    st !== 'archive' &&
    st !== 'archivé'
  ) {
    const deadlineDate = new Date(delai);
    if (!Number.isNaN(deadlineDate.getTime()) && deadlineDate < new Date()) {
      return true;
    }
  }
  return false;
}

function filterByPeriod(items = [], period = 'tout') {
  if (!Array.isArray(items)) return [];
  const startDate = getPeriodStartDate(period);
  if (!startDate) return items;

  return items.filter((item) => {
    const rawDate =
      item?.date || item?.date_reception || item?.date_creation || item?.created_at;
    if (!rawDate) return true;

    const itemDate = new Date(rawDate);
    if (Number.isNaN(itemDate.getTime())) return true;

    return itemDate >= startDate;
  });
}

function normalizeAllCourriers(entrants = [], sortants = [], internes = []) {
  const mappedEntrants = (Array.isArray(entrants) ? entrants : []).map((c) => {
    const serviceDest =
      c?.personnel?.structure?.nom_structure ||
      c?.personnel_detail?.structure?.nom_structure ||
      c?.structure_expediteur ||
      c?.service_destinataire ||
      '-';

    return {
      ...c,
      id: `entrant-${c.id}`,
      rawId: c.id,
      flux: 'entrant',
      type_courrier: 'entrant',
      type_label: 'entrant',
      reference: c.reference || c.numero_ordre || `ENT-${c.id}`,
      expediteur: c.nom_expediteur || c.structure_expediteur || 'Inconnu',
      objet: c.objet || 'Sans objet',
      date_enregistrement_raw:
        c.date_creation || c.created_at || c.date_enregistrement || c.date_reception || c.date,
      statut_raw: c.statut || 'arrive',
      service_destinataire: serviceDest,
      targetRoute: '/courriers-entrant',
    };
  });

  const mappedSortants = (Array.isArray(sortants) ? sortants : []).map((c) => {
    return {
      ...c,
      id: `sortant-${c.id}`,
      rawId: c.id,
      flux: 'sortant',
      type_courrier: 'sortant',
      type_label: 'sortant',
      reference: c.reference || c.numero_courrier_sortant || c.numero_ordre || `SORT-${c.id}`,
      expediteur: c.structure_signataire || c.signataire || 'Inconnu',
      objet: c.objet || 'Sans objet',
      date_enregistrement_raw:
        c.date_creation || c.created_at || c.date_enregistrement || c.date_envoie || c.date,
      statut_raw: c.statut || 'enregistre',
      service_destinataire: c.structure_destinataire || c.service_destinataire || '-',
      targetRoute: '/courriers-departs',
    };
  });

  const mappedInternes = (Array.isArray(internes) ? internes : []).map((c) => {
    return {
      ...c,
      id: `interne-${c.id}`,
      rawId: c.id,
      flux: 'interne',
      type_courrier: 'interne',
      type_label: 'interne',
      reference: c.reference || c.numero_ordre || `INT-${c.id}`,
      expediteur: c.expediteur_service || c.expediteur_nom || 'Inconnu',
      objet: c.objet || 'Sans objet',
      date_enregistrement_raw:
        c.date_creation || c.created_at || c.date_enregistrement || c.date,
      statut_raw: c.statut || 'enregistre',
      service_destinataire: c.destinataire_service || c.service_destinataire || '-',
      targetRoute: '/courriers-internes',
    };
  });

  return [...mappedEntrants, ...mappedSortants, ...mappedInternes].sort((a, b) => {
    const timeA = a.date_enregistrement_raw ? new Date(a.date_enregistrement_raw).getTime() : 0;
    const timeB = b.date_enregistrement_raw ? new Date(b.date_enregistrement_raw).getTime() : 0;
    return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
  });
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-900 text-white p-2 rounded-xl text-[11px] shadow-xl border border-slate-800">
        <p className="font-semibold text-slate-300 mb-1">{label}</p>
        <p className="font-bold text-blue-400">
          {payload[0].name || 'Total'} : <span className="text-white">{payload[0].value}</span>
        </p>
      </div>
    );
  }
  return null;
};

const STATUT_CONFIG = {
  arrive: { label: 'Enregistré', bg: 'bg-blue-50 text-blue-700 border-blue-200' },
  enregistre: { label: 'Enregistré', bg: 'bg-blue-50 text-blue-700 border-blue-200' },
  'enregistré': { label: 'Enregistré', bg: 'bg-blue-50 text-blue-700 border-blue-200' },
  a_assigner: { label: 'À assigner', bg: 'bg-amber-50 text-amber-700 border-amber-200' },
  transmis: { label: 'Transmis', bg: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  en_retard: { label: 'En retard', bg: 'bg-rose-50 text-rose-700 border-rose-200' },
  'en retard': { label: 'En retard', bg: 'bg-rose-50 text-rose-700 border-rose-200' },
  en_cours: { label: 'En cours', bg: 'bg-orange-50 text-orange-700 border-orange-200' },
  en_attente: { label: 'En attente', bg: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  traite: { label: 'Traité', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  cloture: { label: 'Clôturé', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  archive: { label: 'Archivé', bg: 'bg-slate-100 text-slate-600 border-slate-200' },
};

function Dashboard() {
  const navigate = useNavigate();

  const [courriersEntrants, setCourriersEntrants] = useState([]);
  const [courriersSortants, setCourriersSortants] = useState([]);
  const [courriersInternes, setCourriersInternes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('tout');
  const [filtreTypeCourrier, setFiltreTypeCourrier] = useState('tous');

  const fetchCourriers = async () => {
    setLoading(true);
    try {
      const [resEntrants, resSortants, resInternes] = await Promise.all([
        authFetch('http://127.0.0.1:8000/api/courriers-entrants/'),
        authFetch('http://127.0.0.1:8000/api/courriers-sortants/').catch(() => null),
        authFetch('http://127.0.0.1:8000/api/courriers-internes/').catch(() => null),
      ]);

      if (resEntrants && resEntrants.ok) {
        const dataEntrants = await resEntrants.json();
        setCourriersEntrants(
          Array.isArray(dataEntrants) ? dataEntrants : dataEntrants.results || []
        );
      }

      if (resSortants && resSortants.ok) {
        const dataSortants = await resSortants.json();
        setCourriersSortants(
          Array.isArray(dataSortants) ? dataSortants : dataSortants.results || []
        );
      } else {
        setCourriersSortants([]);
      }

      if (resInternes && resInternes.ok) {
        const dataInternes = await resInternes.json();
        setCourriersInternes(
          Array.isArray(dataInternes) ? dataInternes : dataInternes.results || []
        );
      } else {
        setCourriersInternes([]);
      }
    } catch (err) {
      console.error('Erreur API Django :', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourriers();
  }, []);

  const handleImputer = (item) => {
    navigate(item.targetRoute || '/courriers-entrant', {
      state: { courrierId: item.rawId, action: 'imputer', courrier: item },
    });
  };

  const entrantsFiltres = useMemo(
    () => filterByPeriod(courriersEntrants, period),
    [courriersEntrants, period]
  );

  const sortantsFiltres = useMemo(
    () => filterByPeriod(courriersSortants, period),
    [courriersSortants, period]
  );

  const internesFiltres = useMemo(
    () => filterByPeriod(courriersInternes, period),
    [courriersInternes, period]
  );

  const totalEntrants = entrantsFiltres.length;
  const totalSortants = sortantsFiltres.length;
  const totalInternes = internesFiltres.length;
  const totalGeneral = totalEntrants + totalSortants + totalInternes;

  const tousLesCourriers = useMemo(
    () => normalizeAllCourriers(entrantsFiltres, sortantsFiltres, internesFiltres),
    [entrantsFiltres, sortantsFiltres, internesFiltres]
  );

  const derniersCourriersFiltres = useMemo(() => {
    if (filtreTypeCourrier === 'tous') {
      return tousLesCourriers;
    }
    return tousLesCourriers.filter((item) => item.flux === filtreTypeCourrier);
  }, [tousLesCourriers, filtreTypeCourrier]);

  const dataCourriersMois = useMemo(() => {
    const moisNoms = [
      'Jan',
      'Fév',
      'Mar',
      'Avr',
      'Mai',
      'Juin',
      'Juil',
      'Aoû',
      'Sep',
      'Oct',
      'Nov',
      'Déc',
    ];
    const countsParMois = Array(12).fill(0);

    tousLesCourriers.forEach((item) => {
      const dateStr = getRegistrationDateRaw(item);
      if (!dateStr) return;

      let moisNum = null;
      if (typeof dateStr === 'string' && dateStr.includes('-')) {
        const parts = dateStr.split('-');
        if (parts.length >= 2) moisNum = parseInt(parts[1], 10);
      } else if (typeof dateStr === 'string' && dateStr.includes('/')) {
        const parts = dateStr.split('/');
        if (parts.length >= 2) moisNum = parseInt(parts[1], 10);
      } else {
        const d = new Date(dateStr);
        if (!Number.isNaN(d.getTime())) moisNum = d.getMonth() + 1;
      }

      if (moisNum && moisNum >= 1 && moisNum <= 12) {
        countsParMois[moisNum - 1] += 1;
      }
    });

    return moisNoms.map((nom, index) => ({
      name: nom,
      Courriers: countsParMois[index],
    }));
  }, [tousLesCourriers]);

  const statsStatuts = useMemo(() => {
    let enAttente = 0;
    let enCours = 0;
    let traite = 0;
    let archive = 0;
    let enRetard = 0;

    tousLesCourriers.forEach((item) => {
      if (isCourrierEnRetard(item)) {
        enRetard += 1;
      }

      const st = String(item?.statut_raw || '').toLowerCase();
      if (st === 'traite' || st === 'traité' || st === 'cloture' || st === 'clôturé') {
        traite += 1;
      } else if (st === 'archive' || st === 'archivé') {
        archive += 1;
      } else if (st === 'en_cours' || st === 'transmis') {
        enCours += 1;
      } else {
        enAttente += 1;
      }
    });

    return { enAttente, enCours, traite, archive, enRetard };
  }, [tousLesCourriers]);

  const dataPieStatut = useMemo(
    () => [
      { name: "En attente d'imputation", value: statsStatuts.enAttente, color: '#2563EB' },
      { name: 'En cours de traitement', value: statsStatuts.enCours, color: '#F59E0B' },
      { name: 'Traité / Clôturé', value: statsStatuts.traite, color: '#10B981' },
      { name: 'Archivé', value: statsStatuts.archive, color: '#64748B' },
    ],
    [statsStatuts]
  );

  const pieChartData = useMemo(() => {
    const nonZero = dataPieStatut.filter((d) => d.value > 0);
    if (nonZero.length > 0) return nonZero;
    return [{ name: 'Aucun courrier', value: 1, color: '#E2E8F0' }];
  }, [dataPieStatut]);

  const dataServices = useMemo(
    () => [
      { name: 'IT', count: totalEntrants },
      { name: 'Compta', count: 0 },
      { name: 'RH', count: 0 },
      { name: 'Finance', count: 0 },
      { name: 'Ventes', count: 0 },
      { name: 'Direction', count: 0 },
    ],
    [totalEntrants]
  );

  return (
    <div className="w-full max-w-[1440px] mx-auto space-y-4 p-4 sm:p-5 text-slate-800 bg-slate-50/50 min-h-screen">
      {/* En-tête Dashboard Secrétaire */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-2 border-b border-slate-200">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-700 block">
            Pilotage du Courrier • Secrétariat
          </span>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            Dashboard Secrétaire
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500 mr-1.5 shrink-0" />
            <label htmlFor="period-filter" className="text-slate-500 mr-1">
              Période :
            </label>
            <select
              id="period-filter"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="bg-transparent text-slate-900 font-bold focus:outline-none cursor-pointer"
            >
              <option value="tout">Tout</option>
              <option value="cette_semaine">Cette semaine</option>
              <option value="ce_mois">Ce mois</option>
              <option value="cette_annee">Cette année</option>
            </select>
          </div>

          <button
            type="button"
            onClick={fetchCourriers}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl shadow-2xs transition cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`}
            />
            <span>Actualiser</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/courriers-entrant')}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Enregistrer un courrier</span>
          </button>
        </div>
      </div>

      {/* 1. CARTES SUPERIEURES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-xs hover:shadow-md transition duration-200 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Général
            </span>
            <div className="p-1 bg-slate-100 text-slate-700 rounded-lg">
              <Layers className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-extrabold text-slate-900">{totalGeneral}</span>
            <span className="text-[10px] font-medium text-emerald-600 flex items-center gap-0.5">
              <TrendingUp className="w-3 h-3" /> Actif
            </span>
          </div>
        </div>

        <div
          onClick={() => navigate('/courriers-entrant')}
          className="bg-gradient-to-br from-blue-600 to-blue-700 p-3 rounded-xl shadow-md text-white flex flex-col justify-between cursor-pointer hover:scale-[1.01] transition duration-200 group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-blue-100 uppercase tracking-wider">
              Courriers Entrants
            </span>
            <div className="p-1 bg-white/20 text-white rounded-lg backdrop-blur-md group-hover:bg-white group-hover:text-blue-600 transition">
              <Inbox className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-extrabold">{loading ? '...' : totalEntrants}</span>
            <span className="text-[11px] text-blue-100 flex items-center gap-0.5 group-hover:underline">
              Voir la liste <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
        </div>

        <div
          onClick={() => navigate('/courriers-departs')}
          className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-xs hover:shadow-md transition duration-200 flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Courriers Sortants
            </span>
            <div className="p-1 bg-rose-50 text-rose-600 rounded-lg group-hover:bg-rose-100 transition">
              <Send className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-extrabold text-slate-900">
              {loading ? '...' : totalSortants}
            </span>
            <span className="text-[10px] font-medium text-slate-400">Départs</span>
          </div>
        </div>

        <div
          onClick={() => navigate('/courriers-internes')}
          className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-xs hover:shadow-md transition duration-200 flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Courriers Internes
            </span>
            <div className="p-1 bg-emerald-50 text-emerald-600 rounded-lg group-hover:bg-emerald-100 transition">
              <Mail className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-extrabold text-slate-900">
              {loading ? '...' : totalInternes}
            </span>
            <span className="text-[10px] font-medium text-slate-400">Interne</span>
          </div>
        </div>
      </div>

      {/* 2. SECTION GRAPHIQUES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-5 bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-xs font-bold text-slate-900">Activité Mensuelle</h3>
              <p className="text-[11px] text-slate-400">
                Volume de courriers enregistrés par mois
              </p>
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-lg">
              2026
            </span>
          </div>
          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dataCourriersMois}
                margin={{ top: 6, right: 6, left: -24, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis
                  dataKey="name"
                  stroke="#94A3B8"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Courriers" fill="#2563EB" radius={[5, 5, 0, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <div>
              <h3 className="text-xs font-bold text-slate-900">Répartition par Statut</h3>
              <p className="text-[11px] text-slate-400">(Total: {totalGeneral})</p>
            </div>
          </div>

          <div className="h-24 w-full relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieChartData}
                  innerRadius="58%"
                  outerRadius="85%"
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} cornerRadius={4} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-base font-bold text-slate-900">{totalGeneral}</span>
              <span className="text-[9px] font-semibold text-slate-400 uppercase">Total</span>
            </div>
          </div>

          <div className="mt-1.5 pt-1.5 border-t border-slate-100 space-y-0.5 text-[11px]">
            {dataPieStatut.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span
                    className="w-2 h-2 rounded-full inline-block"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name} ({item.value})
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-900 mb-0.5">Courriers par Service</h3>
            <p className="text-[11px] text-slate-400 mb-2">
              Affectation selon les départements
            </p>

            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dataServices}
                  layout="vertical"
                  margin={{ top: 0, right: 6, left: 0, bottom: 0 }}
                >
                  <XAxis type="number" hide />
                  <YAxis
                    dataKey="name"
                    type="category"
                    stroke="#64748B"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    width={56}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" fill="#3B82F6" radius={[0, 4, 4, 0]} barSize={11} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* 3. TABLEAU DERNIERS COURRIERS (10 COL) + ZONE DROITE RÉDUITE EN LARGEUR (2 COL) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        <div className="lg:col-span-10 bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
            <div>
              <h3 className="text-xs font-bold text-slate-900">Derniers Courriers</h3>
            </div>

            <button
              type="button"
              onClick={() => navigate('/courriers-entrant')}
              className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-0.5 transition cursor-pointer self-start sm:self-auto"
            >
              <span>Tout afficher</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Boutons de sélection du type de courrier */}
          <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
            <button
              type="button"
              onClick={() => setFiltreTypeCourrier('tous')}
              className={`px-2 py-0.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                filtreTypeCourrier === 'tous'
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Tous ({tousLesCourriers.length})
            </button>

            <button
              type="button"
              onClick={() => setFiltreTypeCourrier('entrant')}
              className={`px-2 py-0.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                filtreTypeCourrier === 'entrant'
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100/70'
              }`}
            >
              entrant ({totalEntrants})
            </button>

            <button
              type="button"
              onClick={() => setFiltreTypeCourrier('sortant')}
              className={`px-2 py-0.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                filtreTypeCourrier === 'sortant'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/70'
              }`}
            >
              sortant ({totalSortants})
            </button>

            <button
              type="button"
              onClick={() => setFiltreTypeCourrier('interne')}
              className={`px-2 py-0.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                filtreTypeCourrier === 'interne'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100/70'
              }`}
            >
              interne ({totalInternes})
            </button>
          </div>

          <div className="w-full overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-sky-200 text-[11px] font-semibold text-sky-900 bg-sky-100">
                  <th className="py-1.5 px-2">Réf.</th>
                  <th className="py-1.5 px-2">Type de courrier</th>
                  <th className="py-1.5 px-2">Expéditeur</th>
                  <th className="py-1.5 px-2">Objet</th>
                  <th className="py-1.5 px-2">Date d&apos;arrivée</th>
                  <th className="py-1.5 px-2">Statut</th>
                  <th className="py-1.5 px-2">Service destinataire</th>
                  <th className="py-1.5 px-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-[11px] text-slate-700 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="py-4 text-center text-slate-400">
                      Chargement des données...
                    </td>
                  </tr>
                ) : derniersCourriersFiltres.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-4 text-center text-slate-400 italic">
                      Aucun courrier enregistré pour cette sélection.
                    </td>
                  </tr>
                ) : (
                  derniersCourriersFiltres.slice(0, 6).map((item, index) => {
                    const enRetard = isCourrierEnRetard(item);
                    const keyStatut = enRetard
                      ? 'en_retard'
                      : String(item.statut_raw || 'enregistre').toLowerCase().trim();
                    const statutInfo = STATUT_CONFIG[keyStatut] || {
                      label: item.statut_raw || 'Enregistré',
                      bg: 'bg-blue-50 text-blue-700 border-blue-200',
                    };

                    const typeKey = String(item.type_courrier || item.flux || 'entrant')
                      .toLowerCase()
                      .trim();
                    const typeCfg = TYPE_COURRIER_CONFIG[typeKey] || {
                      label: typeKey,
                      badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
                    };

                    const dateEnregAffichage = formatDateEnregistrement(
                      item.date_enregistrement_raw
                    );

                    return (
                      <tr
                        key={item.id || index}
                        className="hover:bg-slate-50/80 transition-colors align-middle"
                      >
                        <td
                          className="py-1.5 px-2 font-mono font-semibold text-blue-600 whitespace-nowrap"
                          title={item.reference}
                        >
                          {truncateWithEllipsis(item.reference, 8)}
                        </td>

                        <td className="py-1.5 px-2 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold lowercase ${typeCfg.badgeClass}`}
                          >
                            {typeCfg.label}
                          </span>
                        </td>

                        <td
                          className="py-1.5 px-2 font-medium text-slate-900 whitespace-nowrap max-w-[115px] truncate"
                          title={item.expediteur}
                        >
                          {item.expediteur}
                        </td>

                        <td
                          className="py-1.5 px-2 text-slate-600 whitespace-nowrap max-w-[140px] truncate"
                          title={item.objet}
                        >
                          {item.objet}
                        </td>

                        <td className="py-1.5 px-2 text-slate-600 whitespace-nowrap font-mono text-[10px]">
                          {dateEnregAffichage}
                        </td>

                        <td className="py-1.5 px-2 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold ${statutInfo.bg}`}
                          >
                            {statutInfo.label}
                          </span>
                        </td>

                        <td
                          className="py-1.5 px-2 text-slate-700 whitespace-nowrap max-w-[125px] truncate"
                          title={item.service_destinataire}
                        >
                          {item.service_destinataire}
                        </td>

                        <td className="py-1.5 px-2 whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={() => handleImputer(item)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 hover:border-blue-600 text-[10px] font-semibold transition cursor-pointer"
                          >
                            <span>Imputer</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Colonne droite compacte (2 col) : Point rapide */}
        <aside className="lg:col-span-2 bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="text-xs font-bold text-slate-900">Point Rapide</h3>
            <Clock className="w-3.5 h-3.5 text-blue-600" />
          </div>

          <div className="space-y-2 text-[11px]">
            <div className="p-2 rounded-lg bg-blue-50/70 border border-blue-100 flex items-center justify-between">
              <span className="text-slate-600 font-medium">À imputer</span>
              <span className="font-bold text-blue-700">{statsStatuts.enAttente}</span>
            </div>

            <div className="p-2 rounded-lg bg-amber-50/70 border border-amber-100 flex items-center justify-between">
              <span className="text-slate-600 font-medium">En cours</span>
              <span className="font-bold text-amber-800">{statsStatuts.enCours}</span>
            </div>

            <div className="p-2 rounded-lg bg-rose-50/70 border border-rose-100 flex items-center justify-between">
              <span className="text-rose-700 font-medium inline-flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Retard
              </span>
              <span className="font-bold text-rose-700">{statsStatuts.enRetard}</span>
            </div>

            <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-100 flex items-center justify-between">
              <span className="text-emerald-800 font-medium inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Traités
              </span>
              <span className="font-bold text-emerald-800">{statsStatuts.traite}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default Dashboard;