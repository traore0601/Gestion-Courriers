import React, { useMemo, useState } from "react";
import { RefreshCw, Plus, Calendar } from "lucide-react";

/**
 * Calcule la date de début selon la période sélectionnée :
 * - "cette_semaine" : lundi de la semaine en cours (00:00:00)
 * - "ce_mois" : 1er jour du mois en cours (00:00:00)
 * - "cette_annee" : 1er janvier de l'année en cours (00:00:00)
 * - "tout" : null (aucun filtre de date)
 */
export function getPeriodStartDate(period = "tout", now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (period === "cette_semaine") {
    const day = start.getDay(); // 0 = Dimanche, 1 = Lundi, ..., 6 = Samedi
    const diffToMonday = day === 0 ? -6 : 1 - day;
    start.setDate(start.getDate() + diffToMonday);
    return start;
  }

  if (period === "ce_mois") {
    start.setDate(1);
    return start;
  }

  if (period === "cette_annee") {
    start.setMonth(0, 1);
    return start;
  }

  return null;
}

/**
 * Filtre un tableau de courriers selon la période choisie.
 * Vérifie date_reception, date ou date_creation sans modifier les objets d'origine.
 */
export function filterByPeriod(items = [], period = "tout") {
  if (!Array.isArray(items)) return [];
  const startDate = getPeriodStartDate(period);
  if (!startDate) return items;

  return items.filter((item) => {
    const rawDate =
      item?.date_reception || item?.date || item?.date_creation || null;
    if (!rawDate) return true;

    const itemDate = new Date(rawDate);
    if (Number.isNaN(itemDate.getTime())) return true;

    return itemDate >= startDate;
  });
}

/**
 * Hook pratique pour filtrer tes listes (entrants, sortants, internes...)
 * automatiquement dès que la période ou les données changent.
 */
export function useFilteredCourriers({
  entrants = [],
  sortants = [],
  internes = [],
  initialPeriod = "tout",
}) {
  const [period, setPeriod] = useState(initialPeriod);

  const filteredEntrants = useMemo(
    () => filterByPeriod(entrants, period),
    [entrants, period]
  );

  const filteredSortants = useMemo(
    () => filterByPeriod(sortants, period),
    [sortants, period]
  );

  const filteredInternes = useMemo(
    () => filterByPeriod(internes, period),
    [internes, period]
  );

  return {
    period,
    setPeriod,
    filteredEntrants,
    filteredSortants,
    filteredInternes,
  };
}

/**
 * Barre supérieure du Dashboard Secrétaire :
 * - Titre "Dashboard Secrétaire" à gauche
 * - Sélecteur "Période" + bouton "Actualiser" + bouton "+ Enregistrer un courrier" à droite
 */
export default function DashboardHeaderBar({
  title = "Dashboard Secrétaire",
  period = "tout",
  onPeriodChange,
  onRefresh,
  onCreateCourrier,
  isRefreshing = false,
}) {
  const handlePeriodSelect = (event) => {
    if (typeof onPeriodChange === "function") {
      onPeriodChange(event.target.value);
    }
  };

  return (
    <header className="w-full flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
      <h1 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
        {title}
      </h1>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex items-center bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-700 shadow-2xs hover:border-slate-300 transition">
          <Calendar className="w-4 h-4 text-slate-500 mr-2 shrink-0" />
          <label
            htmlFor="dashboard-period-select"
            className="text-slate-500 mr-1.5 select-none"
          >
            Période :
          </label>
          <select
            id="dashboard-period-select"
            aria-label="Période"
            value={period}
            onChange={handlePeriodSelect}
            className="bg-transparent font-medium text-slate-800 focus:outline-none cursor-pointer pr-1"
          >
            <option value="tout">Tout</option>
            <option value="cette_semaine">Cette semaine</option>
            <option value="ce_mois">Ce mois</option>
            <option value="cette_annee">Cette année</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 active:bg-slate-100 text-slate-700 text-sm font-medium px-3.5 py-1.5 rounded-lg shadow-2xs transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <RefreshCw
            className={`w-4 h-4 text-slate-600 ${
              isRefreshing ? "animate-spin" : ""
            }`}
          />
          <span>Actualiser</span>
        </button>

        <button
          type="button"
          onClick={onCreateCourrier}
          className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-medium px-4 py-1.5 rounded-lg shadow-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Enregistrer un courrier</span>
        </button>
      </div>
    </header>
  );
}