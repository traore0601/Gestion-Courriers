import React, { useState, useRef } from 'react';
import {
  Scan,
  UploadCloud,
  FileText,
  Building2,
  FolderPlus,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Trash2,
  FileStack,
  User,
  Inbox,
  Send,
  Folder,
  Loader2,
  Save,
  X
} from 'lucide-react';

import { authFetch } from './api/apiClient.js';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

const TYPES_DOCUMENT = [
  "Dossier hors courrier (CV, candidature)",
  "Pièce / Dossier administratif",
  "Courrier Entrant",
  "Courrier Interne",
  "Courrier Sortant"
];

const INITIAL_FORM = {
  cote_archivage: '',
  intitule_dossier: '',
  numero_dossier: '',
  type_documentaire: 'Dossier hors courrier (CV, candidature)',
  emplacement_physique: '',
  num_boite: '',
  agent: '',
  societe: '',
  courrier_entrant: '',
  courrier_sortant: '',
  observations: ''
};

export default function Numerisation({
  personnels = [],
  societes = [],
  courriersEntrants = [],
  courriersSortants = [],
  onSuccess
}) {
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState(INITIAL_FORM);
  const [numeroPj, setNumeroPj] = useState('');
  const [fichiers, setFichiers] = useState([]);
  const [statutScan, setStatutScan] = useState('Prêt pour numérisation');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAjouterFichiers = (e) => {
    const liste = Array.from(e.target.files || []);
    if (!liste.length) return;

    const nouveaux = liste.map((file, index) => ({
      id: `${Date.now()}-${index}`,
      file,
      nom: file.name,
      taille: `${Math.max(1, Math.round(file.size / 1024))} Ko`
    }));

    setFichiers((prev) => [...prev, ...nouveaux]);
    setStatutScan(`${liste.length} fichier(s) chargé(s)`);
    setFeedback(null);
    e.target.value = '';
  };

  const supprimerFichier = (id) => {
    setFichiers((prev) => prev.filter((f) => f.id !== id));
  };

  const simulerAcquisitionScanner = () => {
    setStatutScan('Acquisition en cours depuis le scanner...');
    setTimeout(() => {
      const nomScan = `scan_${(formData.cote_archivage || 'archive').toLowerCase()}.pdf`;
      const contenuBidon = new Blob(['Document numérisé'], { type: 'application/pdf' });
      const fichierScan = new File([contenuBidon], nomScan, { type: 'application/pdf' });

      setFichiers((prev) => [
        ...prev,
        {
          id: `scan-${Date.now()}`,
          file: fichierScan,
          nom: nomScan,
          taille: '1.2 Mo'
        }
      ]);
      setStatutScan('Document numérisé avec succès');
    }, 500);
  };

  const handleEnregistrer = async (e) => {
    e.preventDefault();
    if (!formData.intitule_dossier.trim() || !formData.cote_archivage.trim()) {
      setFeedback({
        type: 'error',
        message: "Veuillez renseigner la cote d'archivage et l'intitulé du dossier."
      });
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      const archivePayload = { ...formData };
      ['agent', 'societe', 'courrier_entrant', 'courrier_sortant'].forEach((key) => {
        if (!archivePayload[key]) archivePayload[key] = null;
      });

      const resArchive = await authFetch(`${API_BASE_URL}/api/archives/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(archivePayload)
      });

      if (!resArchive.ok) {
        const err = await resArchive.json().catch(() => ({}));
        throw new Error(`Erreur création dossier : ${JSON.stringify(err)}`);
      }

      const createdArchive = await resArchive.json();

      // Envoi des pièces jointes uniquement si au moins un fichier est présent (facultatif)
      for (const item of fichiers) {
        if (!item.file) continue;
        const pjFormData = new FormData();
        pjFormData.append('archive', createdArchive.id);
        if (numeroPj.trim()) pjFormData.append('numero_pj', numeroPj.trim());
        pjFormData.append('repertoire_pj', item.file);
        pjFormData.append('nom_original', item.file.name);
        pjFormData.append('taille', item.file.size);
        pjFormData.append('type_mime', item.file.type || 'application/octet-stream');

        const resPj = await authFetch(`${API_BASE_URL}/api/pieces-jointes/`, {
          method: 'POST',
          body: pjFormData
        });

        if (!resPj.ok) {
          throw new Error(`Dossier créé, mais échec d'envoi pour "${item.nom}".`);
        }
      }

      setFeedback({
        type: 'success',
        message:
          fichiers.length > 0
            ? `Dossier "${formData.intitule_dossier}" archivé avec ${fichiers.length} pièce(s) jointe(s).`
            : `Dossier "${formData.intitule_dossier}" archivé (fiche sans pièce jointe).`
      });

      setFormData(INITIAL_FORM);
      setNumeroPj('');
      setFichiers([]);
      setStatutScan('Prêt pour numérisation');

      if (onSuccess) onSuccess();
    } catch (error) {
      console.error(error);
      setFeedback({
        type: 'error',
        message: error.message || "Une erreur est survenue lors de l'archivage."
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full h-full bg-slate-50 border border-slate-200 rounded-2xl flex flex-col overflow-hidden font-sans text-slate-800 shadow-sm">

      {/* 1. EN-TÊTE */}
      <header className="px-5 py-4 bg-white border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Scan size={20} />
          </div>
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-700">
              Acquisition &amp; Classement Numérique
            </span>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Numérisation de Courriers &amp; Dossiers
            </h2>
            <p className="text-xs text-slate-500">
              Archivez un courrier ou un dossier hors courrier (CV, pièce, dossier) avec ou sans fichier joint.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-stretch md:self-auto justify-between md:justify-end">
          <span className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold">
            {statutScan}
          </span>

          <button
            type="button"
            onClick={simulerAcquisitionScanner}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs transition active:scale-[0.98] cursor-pointer"
          >
            <Scan size={15} />
            <span>Lancer le scan</span>
          </button>
        </div>
      </header>

      {/* 2. CONTENU PRINCIPAL : FORMULAIRE + ZONE DE DÉPÔT / FICHIERS */}
      <form
        onSubmit={handleEnregistrer}
        className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        {/* Colonne gauche : Informations du dossier */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FolderPlus size={16} className="text-blue-600" />
              <span>Informations du document ou dossier</span>
            </h3>
            <span className="px-2.5 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-mono font-semibold">
              {formData.cote_archivage || 'COTE-ARCHIVE'}
            </span>
          </div>

          {feedback && (
            <div
              role="alert"
              className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={15} className="text-rose-600 shrink-0 mt-0.5" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Cote d&apos;archivage <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="cote_archivage"
                required
                value={formData.cote_archivage}
                onChange={handleChange}
                placeholder="Ex: ARC-2026-001"
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Type documentaire
              </label>
              <select
                name="type_documentaire"
                value={formData.type_documentaire}
                onChange={handleChange}
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              >
                {TYPES_DOCUMENT.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Intitulé / Objet du dossier <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="intitule_dossier"
                required
                value={formData.intitule_dossier}
                onChange={handleChange}
                placeholder="Ex: Dossier / CV — Koné Awa ou Contrat Fournisseur"
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Folder size={13} className="text-slate-400" /> N° de dossier
              </label>
              <input
                type="text"
                name="numero_dossier"
                value={formData.numero_dossier}
                onChange={handleChange}
                placeholder="Ex: DOS-2026-X"
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Numéro de boîte / classeur
              </label>
              <input
                type="text"
                name="num_boite"
                value={formData.num_boite}
                onChange={handleChange}
                placeholder="Ex: BOITE-12"
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <MapPin size={13} className="text-slate-400" /> Emplacement physique (optionnel)
              </label>
              <input
                type="text"
                name="emplacement_physique"
                value={formData.emplacement_physique}
                onChange={handleChange}
                placeholder="Ex: Salle 2 / Travée C / Rayon 3"
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <User size={13} className="text-slate-400" /> Agent responsable
              </label>
              <select
                name="agent"
                value={formData.agent}
                onChange={handleChange}
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition cursor-pointer"
              >
                <option value="">-- Sélectionner --</option>
                {personnels?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom} {p.prenom}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Building2 size={13} className="text-slate-400" /> Société / Service
              </label>
              <select
                name="societe"
                value={formData.societe}
                onChange={handleChange}
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition cursor-pointer"
              >
                <option value="">-- Sélectionner --</option>
                {societes?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nom || s.raison_sociale}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Inbox size={13} className="text-slate-400" /> Courrier entrant (optionnel)
              </label>
              <select
                name="courrier_entrant"
                value={formData.courrier_entrant}
                onChange={handleChange}
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition cursor-pointer"
              >
                <option value="">-- Aucun (hors courrier) --</option>
                {courriersEntrants?.map((ce) => (
                  <option key={ce.id} value={ce.id}>
                    {ce.numero_enregistrement} - {ce.objet}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Send size={13} className="text-slate-400" /> Courrier sortant (optionnel)
              </label>
              <select
                name="courrier_sortant"
                value={formData.courrier_sortant}
                onChange={handleChange}
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition cursor-pointer"
              >
                <option value="">-- Aucun (hors courrier) --</option>
                {courriersSortants?.map((cs) => (
                  <option key={cs.id} value={cs.id}>
                    {cs.numero_enregistrement} - {cs.objet}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Observations / Notes (optionnel)
              </label>
              <textarea
                name="observations"
                rows={2}
                value={formData.observations}
                onChange={handleChange}
                placeholder="Précisions utiles pour le classement ou l'archivage..."
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition resize-none"
              />
            </div>
          </div>
        </section>

        {/* Colonne droite : Importation / Numérisation de fichiers */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-2xs">
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
              <FileStack size={16} className="text-blue-600" />
              <span>Fichiers numérisés (facultatif)</span>
            </h3>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Numéro de pièce jointe <span className="text-slate-400 font-normal">(Optionnel)</span>
              </label>
              <input
                type="text"
                value={numeroPj}
                onChange={(e) => setNumeroPj(e.target.value)}
                placeholder="Ex: PJ-2026-001"
                className="w-full bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
              onChange={handleAjouterFichiers}
              className="hidden"
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-blue-200 hover:border-blue-500 bg-blue-50/50 hover:bg-blue-50 rounded-2xl p-6 text-center cursor-pointer transition space-y-2"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-xs">
                <UploadCloud size={18} />
              </div>
              <p className="text-xs font-bold text-slate-900">
                Cliquez pour importer un PDF, scan ou document
              </p>
              <p className="text-[11px] text-slate-500">
                La pièce jointe est facultative : vous pouvez aussi enregistrer une fiche seule.
              </p>
            </div>

            <div className="space-y-2">
              {fichiers.length > 0 ? (
                fichiers.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText size={15} className="text-blue-600 shrink-0" />
                      <div className="truncate">
                        <p className="font-semibold text-slate-800 truncate">{f.nom}</p>
                        <p className="text-[10px] text-slate-400">{f.taille}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => supprimerFichier(f.id)}
                      aria-label="Retirer le fichier"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 italic text-center py-2">
                  Aucun fichier sélectionné pour le moment.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-100">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-sm transition active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Archivage en cours...</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>
                    {fichiers.length > 0
                      ? 'Archiver le dossier et lier la pièce jointe'
                      : 'Archiver le dossier (sans pièce jointe)'}
                  </span>
                </>
              )}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}