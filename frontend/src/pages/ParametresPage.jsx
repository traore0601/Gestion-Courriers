import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Hash,
  Bell,
  ShieldCheck,
  Save,
  RotateCcw,
  CheckCircle2,
  Info,
  AlertTriangle,
  History,
  FileCheck2,
} from 'lucide-react';

const STORAGE_KEY = 'aib_courrier_parametres_pro_v1';
const AUDIT_STORAGE_KEY = 'aib_courrier_parametres_audit_v1';

const INITIAL_SETTINGS = {
  // Structure / Entreprise
  organizationName: 'AIB - Agence Ivoirienne de Bâtiment',
  organizationCode: 'AIB',
  localAddress: 'Abidjan Plateau, Avenue Marchand',
  postalBox: '01 BP 1234 Abidjan 01',
  emailContact: 'contact@aib.ci',
  phoneContact: '+225 27 20 00 00 00',
  mobileContact: '+225 07 00 00 00 00',
  activitySector: 'Bâtiment & Travaux Publics',
  timezone: 'Africa/Abidjan (GMT+0)',

  // Numérotation & Registres
  numberingFormat: 'PREFIX-YYYY-XXXX',
  separator: '-',
  prefixArrivee: 'CE',
  prefixDepart: 'CS',
  prefixInterne: 'CI',
  sequenceDigits: 4,
  resetCounterYearly: true,
  strictUniqueNumbering: true,

  // Délais SLA & Alertes
  standardProcessingDays: 5,
  alertDelayDays: 2,
  escalateUrgentHours: 4,
  notifyOnAssignment: true,
  notifyOnConfidentialOrUrgent: true,
  notifyOnSignaturePending: true,
  dailyDigestForSecretariat: true,

  // Archivage, Confidentialité & Sécurité
  autoArchiveMonths: 12,
  requireConfidentialDoubleCheck: true,
  requireApprovalForExport: true,
  maskConfidentialSubjectsInList: true,
  keepAuditTrail: true,
};

const DEFAULT_AUDIT_LOGS = [
  {
    id: 'init-1',
    date: '08/12/2026 09:15',
    actor: 'Structure',
    summary: 'Initialisation des informations de la structure et des règles de numérotation.',
  },
];

function loadInitialSettings() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return INITIAL_SETTINGS;
    return { ...INITIAL_SETTINGS, ...JSON.parse(saved) };
  } catch {
    return INITIAL_SETTINGS;
  }
}

function loadInitialAuditLogs() {
  try {
    const saved = window.localStorage.getItem(AUDIT_STORAGE_KEY);
    if (!saved) return DEFAULT_AUDIT_LOGS;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_AUDIT_LOGS;
  } catch {
    return DEFAULT_AUDIT_LOGS;
  }
}

function buildSampleCode(prefix, year, sep, digits, seq = 42) {
  const cleanPrefix = (prefix || '').trim();
  const padded = String(seq).padStart(Math.max(2, Number(digits) || 4), '0');
  return cleanPrefix ? `${cleanPrefix}${sep}${year}${sep}${padded}` : `${year}${sep}${padded}`;
}

function formatNowStamp() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function Parametres() {
  const [settings, setSettings] = useState(loadInitialSettings);
  const [savedSnapshot, setSavedSnapshot] = useState(loadInitialSettings);
  const [auditLogs, setAuditLogs] = useState(loadInitialAuditLogs);
  const [activeTab, setActiveTab] = useState('general');
  const [isSaved, setIsSaved] = useState(false);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(settings) !== JSON.stringify(savedSnapshot),
    [settings, savedSnapshot]
  );

  useEffect(() => {
    if (!isSaved) return;
    const timer = setTimeout(() => setIsSaved(false), 3500);
    return () => clearTimeout(timer);
  }, [isSaved]);

  const handleChange = (field, value) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
    setIsSaved(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextSnapshot = { ...settings };
    setSavedSnapshot(nextSnapshot);

    const newEntry = {
      id: `log-${Date.now()}`,
      date: formatNowStamp(),
      actor: settings.organizationCode || 'Structure',
      summary: `Mise à jour des paramètres (${settings.organizationName}) — Délai SLA : ${settings.standardProcessingDays} j, Archivage : ${settings.autoArchiveMonths} mois.`,
    };
    const nextLogs = [newEntry, ...auditLogs].slice(0, 8);
    setAuditLogs(nextLogs);

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSnapshot));
      window.localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(nextLogs));
    } catch {
      // Ignore storage quota errors
    }

    setIsSaved(true);
  };

  const handleReset = () => {
    setSettings(INITIAL_SETTINGS);
    setSavedSnapshot(INITIAL_SETTINGS);
    setAuditLogs(DEFAULT_AUDIT_LOGS);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(AUDIT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setIsSaved(false);
  };

  const currentYear = new Date().getFullYear();
  const sep = settings.separator || '-';

  const sampleEntrant = useMemo(
    () => buildSampleCode(settings.prefixArrivee, currentYear, sep, settings.sequenceDigits, 42),
    [settings.prefixArrivee, currentYear, sep, settings.sequenceDigits]
  );

  const sampleSortant = useMemo(
    () => buildSampleCode(settings.prefixDepart, currentYear, sep, settings.sequenceDigits, 18),
    [settings.prefixDepart, currentYear, sep, settings.sequenceDigits]
  );

  const sampleInterne = useMemo(
    () => buildSampleCode(settings.prefixInterne, currentYear, sep, settings.sequenceDigits, 9),
    [settings.prefixInterne, currentYear, sep, settings.sequenceDigits]
  );

  const tabs = [
    { id: 'general', label: 'Organisation', icon: Building2 },
    { id: 'numbering', label: 'Numérotation & Registres', icon: Hash },
    { id: 'notifications', label: 'Délais SLA & Alertes', icon: Bell },
    { id: 'security', label: 'Archivage, Confidentialité & Audit', icon: ShieldCheck },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto space-y-4 p-4 sm:p-5 text-slate-800">
      {/* En-tête */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Paramètres de gestion du courrier
            </h1>
            <p className="text-xs text-slate-500">
              Configuration institutionnelle de la structure, des registres, des délais de traitement et de l&apos;archivage.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isSaved && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold rounded-xl">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Configuration enregistrée</span>
              </div>
            )}

            {!isSaved && hasUnsavedChanges && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold rounded-xl">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Modifications non enregistrées</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Barre d'onglets */}
      <div className="flex border-b border-slate-200 gap-1.5 overflow-x-auto">
        {tabs.map((tab) => {
          const IconComponent = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-xl border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'border-blue-600 text-blue-700 bg-blue-50/70'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100/70'
              }`}
            >
              <IconComponent className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Formulaire principal */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-6"
      >
        {/* Onglet 1 : Organisation */}
        {activeTab === 'general' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Raison sociale / Nom de la structure
              </label>
              <input
                type="text"
                value={settings.organizationName}
                onChange={(e) => handleChange('organizationName', e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sigle de la structure
              </label>
              <input
                type="text"
                value={settings.organizationCode}
                onChange={(e) => handleChange('organizationCode', e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Adresse e-mail de la structure
              </label>
              <input
                type="email"
                value={settings.emailContact}
                onChange={(e) => handleChange('emailContact', e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Numéro de téléphone de l&apos;entreprise
              </label>
              <input
                type="text"
                value={settings.phoneContact}
                onChange={(e) => handleChange('phoneContact', e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Numéro mobile de la structure
              </label>
              <input
                type="text"
                value={settings.mobileContact}
                onChange={(e) => handleChange('mobileContact', e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Adresse locale / Siège social
              </label>
              <input
                type="text"
                value={settings.localAddress}
                onChange={(e) => handleChange('localAddress', e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Boîte postale
              </label>
              <input
                type="text"
                value={settings.postalBox}
                onChange={(e) => handleChange('postalBox', e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Secteur d&apos;activité
              </label>
              <input
                type="text"
                value={settings.activitySector}
                onChange={(e) => handleChange('activitySector', e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fuseau horaire de référence
              </label>
              <select
                value={settings.timezone}
                onChange={(e) => handleChange('timezone', e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none bg-white"
              >
                <option value="Africa/Abidjan (GMT+0)">Africa/Abidjan (GMT+0)</option>
                <option value="Europe/Paris (GMT+1/+2)">Europe/Paris (GMT+1/+2)</option>
                <option value="Africa/Casablanca (GMT+1)">Africa/Casablanca (GMT+1)</option>
              </select>
            </div>
          </div>
        )}

        {/* Onglet 2 : Numérotation & Registres */}
        {activeTab === 'numbering' && (
          <div className="space-y-5">
            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 flex items-start gap-3 text-xs text-blue-950">
              <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
                <div>
                  <span className="text-[11px] text-blue-700 block">Courrier Entrant</span>
                  <span className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-blue-200 inline-block mt-0.5">
                    {sampleEntrant}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-blue-700 block">Courrier Sortant</span>
                  <span className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-blue-200 inline-block mt-0.5">
                    {sampleSortant}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-blue-700 block">Courrier Interne</span>
                  <span className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-blue-200 inline-block mt-0.5">
                    {sampleInterne}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Préfixe Courrier Entrant
                </label>
                <input
                  type="text"
                  value={settings.prefixArrivee}
                  onChange={(e) => handleChange('prefixArrivee', e.target.value)}
                  className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Préfixe Courrier Sortant
                </label>
                <input
                  type="text"
                  value={settings.prefixDepart}
                  onChange={(e) => handleChange('prefixDepart', e.target.value)}
                  className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Préfixe Courrier Interne
                </label>
                <input
                  type="text"
                  value={settings.prefixInterne}
                  onChange={(e) => handleChange('prefixInterne', e.target.value)}
                  className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Séparateur &amp; Chiffres
                </label>
                <div className="flex gap-2">
                  <select
                    value={settings.separator}
                    onChange={(e) => handleChange('separator', e.target.value)}
                    className="w-20 p-2.5 text-xs border border-slate-300 rounded-xl bg-white font-mono outline-none"
                  >
                    <option value="-">-</option>
                    <option value="/">/</option>
                    <option value="_">_</option>
                  </select>
                  <select
                    value={settings.sequenceDigits}
                    onChange={(e) => handleChange('sequenceDigits', parseInt(e.target.value, 10))}
                    className="flex-1 p-2.5 text-xs border border-slate-300 rounded-xl bg-white outline-none"
                  >
                    <option value={3}>3 chiffres (001)</option>
                    <option value={4}>4 chiffres (0001)</option>
                    <option value={5}>5 chiffres (00001)</option>
                    <option value={6}>6 chiffres (000001)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.resetCounterYearly}
                  onChange={(e) => handleChange('resetCounterYearly', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded mt-0.5"
                />
                <div>
                  <span className="text-xs font-semibold text-slate-800 block">
                    Réinitialisation annuelle du compteur (1er janvier)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Repart à 0001 au début de chaque exercice annuel.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.strictUniqueNumbering}
                  onChange={(e) => handleChange('strictUniqueNumbering', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded mt-0.5"
                />
                <div>
                  <span className="text-xs font-semibold text-slate-800 block">
                    Contrôle strict de l&apos;unicité des numéros d&apos;ordre
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Empêche tout doublon lors de l&apos;enregistrement simultané par plusieurs postes.
                  </span>
                </div>
              </label>
            </div>
          </div>
        )}

        {/* Onglet 3 : Délais SLA & Alertes */}
        {activeTab === 'notifications' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Délai standard de traitement (Jours)
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={settings.standardProcessingDays}
                  onChange={(e) =>
                    handleChange('standardProcessingDays', parseInt(e.target.value, 10) || 1)
                  }
                  className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Alerte avant échéance (Jours)
                </label>
                <input
                  type="number"
                  min="1"
                  max="15"
                  value={settings.alertDelayDays}
                  onChange={(e) =>
                    handleChange('alertDelayDays', parseInt(e.target.value, 10) || 1)
                  }
                  className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Escalade courrier urgent (Heures)
                </label>
                <input
                  type="number"
                  min="1"
                  max="72"
                  value={settings.escalateUrgentHours}
                  onChange={(e) =>
                    handleChange('escalateUrgentHours', parseInt(e.target.value, 10) || 1)
                  }
                  className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.notifyOnAssignment}
                  onChange={(e) => handleChange('notifyOnAssignment', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Notifier le service/responsable lors d&apos;une imputation de courrier
                </span>
              </label>

              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.notifyOnConfidentialOrUrgent}
                  onChange={(e) => handleChange('notifyOnConfidentialOrUrgent', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Alerte prioritaire pour les courriers urgents ou confidentiels
                </span>
              </label>

              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.notifyOnSignaturePending}
                  onChange={(e) => handleChange('notifyOnSignaturePending', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Rappel pour les courriers sortants en attente de signature
                </span>
              </label>

              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.dailyDigestForSecretariat}
                  onChange={(e) => handleChange('dailyDigestForSecretariat', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Récapitulatif quotidien des courriers non traités pour le secrétariat
                </span>
              </label>
            </div>
          </div>
        )}

        {/* Onglet 4 : Archivage, Confidentialité & Audit */}
        {activeTab === 'security' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Délai avant archivage automatique (Mois)
                </label>
                <input
                  type="number"
                  min="1"
                  max="120"
                  value={settings.autoArchiveMonths}
                  onChange={(e) =>
                    handleChange('autoArchiveMonths', parseInt(e.target.value, 10) || 12)
                  }
                  className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.requireConfidentialDoubleCheck}
                  onChange={(e) => handleChange('requireConfidentialDoubleCheck', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Double vérification avant diffusion d&apos;un courrier confidentiel
                </span>
              </label>

              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.maskConfidentialSubjectsInList}
                  onChange={(e) => handleChange('maskConfidentialSubjectsInList', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Masquer l&apos;objet sensible des courriers confidentiels dans les listes générales
                </span>
              </label>

              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.requireApprovalForExport}
                  onChange={(e) => handleChange('requireApprovalForExport', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Demander une validation avant exportation des registres
                </span>
              </label>

              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.keepAuditTrail}
                  onChange={(e) => handleChange('keepAuditTrail', e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Conserver l&apos;historique des modifications de paramètres
                </span>
              </label>
            </div>

            {settings.keepAuditTrail && (
              <div className="pt-2">
                <div className="flex items-center gap-2 mb-2.5">
                  <History className="w-4 h-4 text-slate-500" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Historique récent des modifications
                  </h3>
                </div>
                <div className="border border-slate-200/80 rounded-xl divide-y divide-slate-100 bg-slate-50/40">
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                    >
                      <div className="flex items-start gap-2">
                        <FileCheck2 className="w-3.5 h-3.5 text-blue-600 mt-0.5 shrink-0" />
                        <span className="text-slate-700">{log.summary}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 whitespace-nowrap">
                        {log.date} — {log.actor}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Barre d'action inférieure */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-slate-400">
            Les modifications s&apos;appliquent à l&apos;interface secrétariat sans altérer la structure de la base de données.
          </span>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Réinitialiser</span>
            </button>

            <button
              type="submit"
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Enregistrer la configuration</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default Parametres;