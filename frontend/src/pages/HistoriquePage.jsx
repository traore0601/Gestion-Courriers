import React, { useState, useMemo } from 'react';
import {
  FilePlus,
  Send,
  CheckCircle,
  FileText,
  Trash2,
  Search,
  Filter,
  Loader2,
  Clock,
  Building2
} from 'lucide-react';

// Configuration des icônes et couleurs par type d'action
const ACTION_CONFIG = {
  CREATION: {
    label: 'Création',
    icon: FilePlus,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconClass: 'bg-emerald-100 text-emerald-700',
    cardClass: 'bg-emerald-50/40 border-emerald-200 border-l-4 border-l-emerald-600'
  },
  TRANSMISSION: {
    label: 'Transmission',
    icon: Send,
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    iconClass: 'bg-blue-100 text-blue-700',
    cardClass: 'bg-blue-50/40 border-blue-200 border-l-4 border-l-blue-600'
  },
  VALIDATION: {
    label: 'Validation',
    icon: CheckCircle,
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    iconClass: 'bg-indigo-100 text-indigo-700',
    cardClass: 'bg-indigo-50/40 border-indigo-200 border-l-4 border-l-indigo-600'
  },
  MODIFICATION: {
    label: 'Modification',
    icon: FileText,
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    iconClass: 'bg-amber-100 text-amber-700',
    cardClass: 'bg-amber-50/40 border-amber-200 border-l-4 border-l-amber-500'
  },
  SUPPRESSION: {
    label: 'Suppression',
    icon: Trash2,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    iconClass: 'bg-rose-100 text-rose-700',
    cardClass: 'bg-rose-50/40 border-rose-200 border-l-4 border-l-rose-600'
  }
};

// Données initiales / simulées du journal global du logiciel
const INITIAL_LOGS = [
  {
    id: 1,
    actionType: 'CREATION',
    description: 'Enregistrement du courrier N° 2026-001',
    user: 'Marie-Noelle Ester',
    department: 'Secrétariat Général',
    timestamp: "Aujourd'hui, 09:45"
  },
  {
    id: 2,
    actionType: 'TRANSMISSION',
    description: 'Transmission du courrier N° 2025-899 à la comptabilité',
    user: 'Kouassi Jean',
    department: 'Service Comptabilité',
    timestamp: 'Hier, 16:30'
  },
  {
    id: 3,
    actionType: 'VALIDATION',
    description: 'Validation de la fiche de transmission N° FT-042',
    user: 'Directeur Général',
    department: 'Direction Générale',
    timestamp: 'Hier, 14:15'
  },
  {
    id: 4,
    actionType: 'MODIFICATION',
    description: "Mise à jour de l'objet du courrier N° 2026-002",
    user: 'Marie-Noelle Ester',
    department: 'Service Informatique',
    timestamp: '15/08/2026, 11:20'
  }
];

function Historique() {
  const [logs, setLogs] = useState(INITIAL_LOGS);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(false);

  const refreshLogs = async () => {
    setIsLoading(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
    } catch (error) {
      console.error('Erreur lors de la récupération des journaux:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesSearch =
        !q ||
        log.description.toLowerCase().includes(q) ||
        log.user.toLowerCase().includes(q) ||
        (log.department && log.department.toLowerCase().includes(q));

      const matchesFilter = selectedFilter === 'ALL' || log.actionType === selectedFilter;

      return matchesSearch && matchesFilter;
    });
  }, [logs, searchTerm, selectedFilter]);

  return (
    <div className="w-full space-y-5 font-sans text-slate-800">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-none border border-slate-200 shadow-2xs">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-700 block">
            Traçabilité du Logiciel
          </span>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Historique &amp; Journal d&apos;activités
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Suivi global des actions et de la traçabilité du système de gestion de courrier.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshLogs}
          disabled={isLoading}
          className="self-start sm:self-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-xs font-semibold flex items-center gap-2 shadow-2xs disabled:opacity-50 transition cursor-pointer"
        >
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
          ) : (
            <Clock className="w-3.5 h-3.5 text-white" />
          )}
          <span>Actualiser</span>
        </button>
      </div>

      {/* Barre de Filtres et Recherche */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-white p-3.5 rounded-none border border-slate-200 shadow-2xs">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Rechercher courrier, utilisateur, département..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 placeholder-slate-400 transition"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block mr-1" />
          <button
            type="button"
            onClick={() => setSelectedFilter('ALL')}
            className={`px-3 py-1.5 rounded-none text-xs font-semibold shrink-0 transition cursor-pointer ${
              selectedFilter === 'ALL'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Tous
          </button>
          {Object.keys(ACTION_CONFIG).map((key) => (
            <button
              type="button"
              key={key}
              onClick={() => setSelectedFilter(key)}
              className={`px-3 py-1.5 rounded-none text-xs font-semibold shrink-0 transition cursor-pointer ${
                selectedFilter === key
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {ACTION_CONFIG[key].label}
            </button>
          ))}
        </div>
      </div>

      {/* Liste rectangulaire espacée (non cliquable, couleur fixe par type d'action) */}
      {isLoading ? (
        <div className="p-10 bg-white rounded-none border border-slate-200 flex flex-col items-center justify-center text-slate-400 gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          <span className="text-xs font-medium">Chargement de l&apos;historique...</span>
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="p-10 bg-white rounded-none border border-dashed border-slate-300 text-center text-slate-500 text-xs">
          Aucun événement ne correspond à vos critères.
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredLogs.map((log) => {
            const config = ACTION_CONFIG[log.actionType] || ACTION_CONFIG.CREATION;
            const Icon = config.icon;

            return (
              <li
                key={log.id}
                className={`rounded-none border p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 ${config.cardClass}`}
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <div className={`p-2.5 rounded-none shrink-0 ${config.iconClass}`}>
                    <Icon className="w-4 h-4" />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-bold text-slate-900">
                      {log.description}
                    </p>

                    <div className="flex items-center gap-2.5 flex-wrap text-[11px] text-slate-500">
                      <span>
                        par <strong className="font-semibold text-slate-700">{log.user}</strong>
                      </span>

                      {log.department && (
                        <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                          <Building2 className="w-3 h-3 text-slate-400" />
                          {log.department}
                        </span>
                      )}

                      <span className={`text-[10px] px-2 py-0.5 rounded-none border font-semibold ${config.badgeClass}`}>
                        {config.label}
                      </span>
                    </div>
                  </div>
                </div>

                <span className="text-[11px] text-slate-500 font-medium shrink-0 self-end sm:self-center">
                  {log.timestamp}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default Historique;