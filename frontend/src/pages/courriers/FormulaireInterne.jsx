import React, { useState, useEffect } from 'react';
import {
  Mail,
  ArrowLeft,
  ArrowRight,
  Save,
  Trash2,
  Send,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import PiecesJointesUpload from './PiecesJointesUpload';
import { authFetch } from '../api/apiClient.js';

const OPTIONS_TYPE_COURRIER = [
  { value: 'note_service', label: 'Note de service' },
  { value: 'memorandum', label: 'Mémorandum' },
  { value: 'compte_rendu', label: 'Compte rendu' },
  { value: 'rapport_interne', label: 'Rapport interne' },
  { value: 'convocation', label: 'Convocation interne' },
  { value: 'autre', label: 'Autre' },
];

const OPTIONS_PRIORITE = [
  { value: 'Normale', label: 'Normale' },
  { value: 'Haute', label: 'Haute (Urgente)' },
  { value: 'Basse', label: 'Basse' },
];

const createInitialFormState = () => ({
  numero_ordre: `ORD-INT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
  reference: '',
  date: '',
  type_courrier: 'note_service',
  priorite: 'Normale',
  objet: '',
  expediteur_service: '',
  expediteur_nom: '',
  destinataire_service: '',
  destinataire_nom: '',
  description: '',
  si_numerisation: false,
  reference_doc: '',
});

function FormulaireInterne({ onCancel, onSuccess }) {
  const [formData, setFormData] = useState(createInitialFormState);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [bannerMessage, setBannerMessage] = useState(null);

  // 'saisie' | 'transmission'
  const [activeView, setActiveView] = useState('saisie');
  const [savedCourrierId, setSavedCourrierId] = useState(null);
  const [savedCourrierData, setSavedCourrierData] = useState(null);

  const [personnel, setPersonnel] = useState('');
  const [ampliateursIds, setAmpliateursIds] = useState([]);
  const [personnelOptions, setPersonnelOptions] = useState([]);
  const [instruction, setInstruction] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isTransmitting, setIsTransmitting] = useState(false);

  useEffect(() => {
    const fetchPersonnels = async () => {
      try {
        const response = await authFetch('http://127.0.0.1:8000/api/personnels/');
        if (response.ok) {
          const data = await response.json();
          const list = Array.isArray(data) ? data : data?.results || [];
          const options = list.map((p) => ({
            value: p.id,
            label: `${p.nom_prenom} (${p.fonction || 'Sans fonction'})`,
          }));
          setPersonnelOptions(options);
        }
      } catch (err) {
        console.error('Erreur lors du chargement des personnels :', err);
      }
    };
    fetchPersonnels();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => {
      const updated = {
        ...prev,
        [name]: type === 'checkbox' ? checked : value,
      };

      if (name === 'si_numerisation' && !checked) {
        updated.reference_doc = '';
        setFiles([]);
      }

      return updated;
    });

    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  // Bouton 1 : Supprimer les informations saisies
  const handleClearForm = () => {
    setFormData(createInitialFormState());
    setFiles([]);
    setErrors({});
    setSavedCourrierId(null);
    setSavedCourrierData(null);
    setPersonnel('');
    setAmpliateursIds([]);
    setInstruction('');
    setBannerMessage({
      type: 'info',
      text: 'Les informations saisies ont été supprimées.',
    });
  };

  const uploadPiecesJointes = async (courrierId, refDoc) => {
    if (!formData.si_numerisation || files.length === 0) return;

    for (const item of files) {
      const rawFile = item?.file || item;
      const fileFormData = new FormData();
      fileFormData.append('repertoire_pj', rawFile);
      fileFormData.append('nom_original', rawFile.name);
      fileFormData.append('taille', rawFile.size);
      fileFormData.append('type_mime', rawFile.type || 'application/octet-stream');
      fileFormData.append('si_numerisation', 'true');
      if (refDoc) {
        fileFormData.append('numero_pj', refDoc);
      }
      fileFormData.append('courrier_interne', courrierId);

      const pjResponse = await authFetch('http://127.0.0.1:8000/api/pieces-jointes/', {
        method: 'POST',
        body: fileFormData,
      });

      if (!pjResponse.ok) {
        console.error(
          "Erreur lors de l'envoi d'une pièce jointe :",
          await pjResponse.text()
        );
      }
    }
  };

  const persistCourrierSansEnvoi = async () => {
    const payload = {
      ...formData,
      numero_ordre: formData.numero_ordre.trim(),
      reference: formData.reference.trim(),
      date: formData.date || null,
      reference_doc: formData.reference_doc.trim() ? formData.reference_doc.trim() : null,
      est_transmis: false,
    };

    const url = savedCourrierId
      ? `http://127.0.0.1:8000/api/courriers-internes/${savedCourrierId}/`
      : 'http://127.0.0.1:8000/api/courriers-internes/';
    const method = savedCourrierId ? 'PATCH' : 'POST';

    const response = await authFetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const dataErrors = await response.json().catch(() => ({}));
      setErrors(dataErrors);
      return { ok: false };
    }

    const courrierRecord = await response.json();
    await uploadPiecesJointes(courrierRecord.id, payload.reference_doc);

    setSavedCourrierId(courrierRecord.id);
    setSavedCourrierData(courrierRecord);

    return { ok: true, courrier: courrierRecord };
  };

  // Bouton 2 : Enregistrer sans envoyer au destinataire
  const handleSaveOnly = async () => {
    setErrors({});
    setBannerMessage(null);
    setIsSaving(true);

    try {
      const result = await persistCourrierSansEnvoi();
      if (!result.ok) {
        setBannerMessage({
          type: 'error',
          text: "Vérifiez les champs du formulaire avant d'enregistrer le courrier interne.",
        });
        return;
      }

      setBannerMessage({
        type: 'success',
        text: `Courrier interne (${result.courrier.reference || result.courrier.numero_ordre || 'enregistré'}) enregistré sans transmission.`,
      });
    } catch (error) {
      console.error('Erreur serveur :', error);
      setBannerMessage({
        type: 'error',
        text: 'Erreur réseau : impossible de joindre le serveur.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Bouton 3 : Ouvrir la page de transmission au destinataire
  const handleOpenTransmissionPage = async () => {
    setErrors({});
    setBannerMessage(null);
    setIsSaving(true);

    try {
      if (!savedCourrierId) {
        const result = await persistCourrierSansEnvoi();
        if (!result.ok) {
          setBannerMessage({
            type: 'error',
            text: 'Corrigez les champs du formulaire avant de passer à la transmission.',
          });
          return;
        }
      }
      setActiveView('transmission');
    } catch (error) {
      console.error('Erreur serveur :', error);
      setBannerMessage({
        type: 'error',
        text: 'Erreur réseau : impossible de préparer la transmission.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAmpliateursChange = (e) => {
    const selectedOptions = Array.from(
      e.target.selectedOptions,
      (option) => Number(option.value)
    );
    setAmpliateursIds(selectedOptions);
  };

  const handleConfirmTransmission = async (e) => {
    e.preventDefault();

    if (!personnel) {
      setErrors((prev) => ({
        ...prev,
        personnel: ['Veuillez sélectionner un destinataire principal.'],
      }));
      return;
    }

    setIsTransmitting(true);
    setBannerMessage(null);

    try {
      const payloadTransmission = {
        personnel: Number(personnel),
        ampliateurs_ids: ampliateursIds,
        instruction,
        est_transmis: true,
        statut: 'transmis',
      };

      const response = await authFetch(
        `http://127.0.0.1:8000/api/courriers-internes/${savedCourrierId}/`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payloadTransmission),
        }
      );

      if (!response.ok) {
        const dataErrors = await response.json().catch(() => ({}));
        setErrors(dataErrors);
        setBannerMessage({
          type: 'error',
          text: 'Impossible de transmettre le courrier interne. Vérifiez le destinataire.',
        });
        return;
      }

      const courrierTransmis = await response.json();

      setFormData(createInitialFormState());
      setFiles([]);
      setErrors({});
      setSavedCourrierId(null);
      setSavedCourrierData(null);
      setPersonnel('');
      setAmpliateursIds([]);
      setInstruction('');
      setActiveView('saisie');
      setBannerMessage({
        type: 'success',
        text: `Courrier interne (${courrierTransmis.reference || courrierTransmis.numero_ordre}) transmis avec succès au destinataire.`,
      });

      if (typeof onSuccess === 'function') {
        onSuccess(courrierTransmis);
      }
    } catch (error) {
      console.error('Erreur serveur :', error);
      setBannerMessage({
        type: 'error',
        text: 'Erreur réseau : impossible de transmettre le courrier.',
      });
    } finally {
      setIsTransmitting(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-slate-50 p-4 sm:p-5 font-sans text-slate-800">
      <div className="max-w-6xl mx-auto space-y-4">
        {/* En-tête compact slate & bleu */}
        <header className="bg-white border border-slate-200 border-l-4 border-l-blue-600 rounded-none px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-600 text-white rounded-none flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-700 block">
                Registre Interne • {activeView === 'transmission' ? 'Transmission' : 'Secrétariat'}
              </span>
              <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-tight">
                {activeView === 'transmission'
                  ? 'Transmission du Courrier Interne'
                  : "Enregistrement d'un Courrier Interne"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {savedCourrierId && activeView === 'saisie' && (
              <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-none">
                Enregistré (non transmis)
              </span>
            )}
            {activeView === 'transmission' ? (
              <button
                type="button"
                onClick={() => setActiveView('saisie')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 hover:bg-slate-200/70 rounded-none transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-slate-600" />
                <span>Retour au formulaire</span>
              </button>
            ) : (
              onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 hover:bg-slate-200/70 rounded-none transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-slate-600" />
                  <span>Retour à la liste</span>
                </button>
              )
            )}
          </div>
        </header>

        {/* Message de retour */}
        {bannerMessage && (
          <div
            className={`px-4 py-2.5 border border-l-4 rounded-none flex items-center justify-between gap-3 text-xs ${
              bannerMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 border-l-emerald-600 text-emerald-900'
                : bannerMessage.type === 'error'
                  ? 'bg-rose-50 border-rose-200 border-l-rose-600 text-rose-900'
                  : 'bg-blue-50 border-blue-200 border-l-blue-600 text-blue-900'
            }`}
          >
            <div className="flex items-center gap-2 font-medium">
              {bannerMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-current shrink-0" />
              )}
              <span>{bannerMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBannerMessage(null)}
              className="p-1 hover:bg-black/5 rounded-none cursor-pointer"
              aria-label="Fermer le message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* --- VUE 1 : FORMULAIRE DE SAISIE --- */}
        {activeView === 'saisie' && (
          <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 shadow-2xs">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                {/* Colonne Gauche */}
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField
                      id="numero_ordre"
                      label="Numéro d'ordre :"
                      name="numero_ordre"
                      value={formData.numero_ordre}
                      onChange={handleChange}
                      error={errors.numero_ordre}
                      placeholder="Ex : ORD-INT-2026-0001"
                    />

                    <InputField
                      id="reference"
                      label="Référence interne :"
                      name="reference"
                      value={formData.reference}
                      onChange={handleChange}
                      error={errors.reference}
                      placeholder="Ex : INT-2026-001"
                    />

                    <SelectField
                      id="type_courrier"
                      label="Type de document :"
                      name="type_courrier"
                      value={formData.type_courrier}
                      onChange={handleChange}
                      error={errors.type_courrier}
                      options={OPTIONS_TYPE_COURRIER}
                    />

                    <InputField
                      id="date"
                      label="Date d'émission :"
                      type="date"
                      name="date"
                      value={formData.date}
                      onChange={handleChange}
                      error={errors.date}
                    />
                  </div>

                  <SelectField
                    id="priorite"
                    label="Priorité / Urgence :"
                    name="priorite"
                    value={formData.priorite}
                    onChange={handleChange}
                    error={errors.priorite}
                    options={OPTIONS_PRIORITE}
                  />

                  <div>
                    <label
                      htmlFor="objet"
                      className="block text-[11px] font-bold text-slate-700 mb-1"
                    >
                      Objet :
                    </label>
                    <textarea
                      id="objet"
                      name="objet"
                      value={formData.objet}
                      onChange={handleChange}
                      rows={2}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-none bg-slate-50 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 text-xs transition outline-none resize-none"
                      placeholder="Objet de la note ou du document interne..."
                    />
                    <ErrorMessage error={errors.objet} />
                  </div>

                  <div>
                    <label
                      htmlFor="description"
                      className="block text-[11px] font-bold text-slate-700 mb-1"
                    >
                      Description / Contenu :
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      value={formData.description}
                      onChange={handleChange}
                      rows={2}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-none bg-slate-50 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 text-xs transition outline-none resize-none"
                      placeholder="Détails, consignes ou résumé..."
                    />
                    <ErrorMessage error={errors.description} />
                  </div>
                </div>

                {/* Colonne Droite */}
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField
                      id="expediteur_service"
                      label="Service émetteur :"
                      name="expediteur_service"
                      value={formData.expediteur_service}
                      onChange={handleChange}
                      error={errors.expediteur_service}
                      placeholder="Ex : Direction RH"
                    />

                    <InputField
                      id="expediteur_nom"
                      label="Nom du rédacteur / émetteur :"
                      name="expediteur_nom"
                      value={formData.expediteur_nom}
                      onChange={handleChange}
                      error={errors.expediteur_nom}
                      placeholder="Nom complet"
                    />

                    <InputField
                      id="destinataire_service"
                      label="Service destinataire :"
                      name="destinataire_service"
                      value={formData.destinataire_service}
                      onChange={handleChange}
                      error={errors.destinataire_service}
                      placeholder="Ex : Service Informatique"
                    />

                    <InputField
                      id="destinataire_nom"
                      label="À l'attention de :"
                      name="destinataire_nom"
                      value={formData.destinataire_nom}
                      onChange={handleChange}
                      error={errors.destinataire_nom}
                      placeholder="Personne spécifique"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-200 space-y-2.5">
                    <ToggleSwitch
                      label="Pièces jointes / Numérisation :"
                      name="si_numerisation"
                      checked={formData.si_numerisation}
                      onChange={handleChange}
                      error={errors.si_numerisation}
                    />

                    {formData.si_numerisation && (
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-none space-y-2.5">
                        <InputField
                          id="reference_doc"
                          label="Référence du document numérisé :"
                          name="reference_doc"
                          value={formData.reference_doc}
                          onChange={handleChange}
                          error={errors.reference_doc}
                          placeholder="Ex : SCAN-INT-2026-01"
                        />
                        <div className="border border-dashed border-slate-300 rounded-none p-2.5 bg-white">
                          <PiecesJointesUpload files={files} setFiles={setFiles} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Barre des 3 boutons : Supprimer | Enregistrer | Transmettre */}
              <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleClearForm}
                  disabled={isSaving}
                  className="px-4 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs rounded-none transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Supprimer</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveOnly}
                  disabled={isSaving}
                  className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs rounded-none transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Enregistrement...' : 'Enregistrer'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenTransmissionPage}
                  disabled={isSaving}
                  className="px-5 py-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-xs rounded-none transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-2xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Transmettre</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </form>
        )}

        {/* --- VUE 2 : PAGE DE TRANSMISSION AU DESTINATAIRE --- */}
        {activeView === 'transmission' && (
          <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs space-y-5">
            <div className="pb-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Informations du Destinataire &amp; Transmission
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Courrier interne concerné :{' '}
                  <strong className="text-slate-800 font-mono">
                    {savedCourrierData?.reference || formData.reference || formData.numero_ordre}
                  </strong>
                  {(savedCourrierData?.objet || formData.objet) && (
                    <span> — {savedCourrierData?.objet || formData.objet}</span>
                  )}
                </p>
              </div>
              <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200 rounded-none">
                Étape d&apos;envoi
              </span>
            </div>

            <form onSubmit={handleConfirmTransmission} className="space-y-4 text-xs max-w-2xl">
              <SelectField
                id="personnel"
                label="Destinataire Principal * :"
                name="personnel"
                value={personnel}
                onChange={(e) => {
                  setPersonnel(e.target.value);
                  if (errors.personnel) {
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.personnel;
                      return next;
                    });
                  }
                }}
                error={errors.personnel}
                options={personnelOptions}
              />

              <div>
                <label
                  htmlFor="ampliateurs"
                  className="block text-[11px] font-bold text-slate-700 mb-1"
                >
                  Ampliateurs / Personnes en copie :
                </label>
                <select
                  id="ampliateurs"
                  multiple
                  value={ampliateursIds}
                  onChange={handleAmpliateursChange}
                  className="w-full px-3 py-2 border border-slate-200 rounded-none outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 text-xs bg-slate-50 focus:bg-white h-28 cursor-pointer"
                >
                  {personnelOptions.map((opt) => (
                    <option
                      key={opt.value}
                      value={opt.value}
                      className="p-1.5 hover:bg-blue-50"
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Maintenez <strong>Ctrl</strong> (ou <strong>Cmd</strong> sur Mac) pour sélectionner plusieurs membres.
                </span>
              </div>

              <div>
                <label
                  htmlFor="instruction"
                  className="block text-[11px] font-bold text-slate-700 mb-1"
                >
                  Instruction / Note de transmission :
                </label>
                <textarea
                  id="instruction"
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  placeholder="Ex : Pour diffusion, prise en compte ou traitement..."
                  rows={3}
                  className="w-full px-3 py-2 border border-slate-200 rounded-none bg-slate-50 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 text-xs outline-none resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveView('saisie')}
                  className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-none transition cursor-pointer"
                >
                  Retour
                </button>
                <button
                  type="submit"
                  disabled={isTransmitting}
                  className="px-5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-none transition inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {isTransmitting ? 'Transmission...' : 'Envoyer au destinataire'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

function ErrorMessage({ error }) {
  if (!error) return null;
  const text = Array.isArray(error) ? error[0] : error;
  return <p className="text-rose-600 text-[10px] mt-0.5 font-semibold">{text}</p>;
}

function InputField({
  id,
  label,
  type = 'text',
  name,
  value,
  onChange,
  error,
  placeholder,
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[11px] font-bold text-slate-700 mb-1"
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full px-3 py-1.5 border border-slate-200 rounded-none bg-slate-50 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 text-xs transition outline-none"
      />
      <ErrorMessage error={error} />
    </div>
  );
}

function SelectField({ id, label, name, value, onChange, error, options = [] }) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[11px] font-bold text-slate-700 mb-1"
      >
        {label}
      </label>
      <select
        id={id}
        name={name}
        value={value}
        onChange={onChange}
        className="w-full px-3 py-1.5 border border-slate-200 rounded-none bg-slate-50 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 text-xs text-slate-800 cursor-pointer transition outline-none"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <ErrorMessage error={error} />
    </div>
  );
}

function ToggleSwitch({ label, name, checked, onChange, error }) {
  return (
    <div className="space-y-1">
      <label className="flex items-center justify-between gap-3 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-none cursor-pointer hover:bg-slate-100/80 transition select-none">
        <span className="text-xs font-bold text-slate-800">{label}</span>
        <div className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            type="checkbox"
            name={name}
            checked={checked}
            onChange={onChange}
            className="sr-only peer"
          />
          <div className="w-10 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:bg-emerald-600 peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:border-slate-300 after:rounded-full after:h-4 after:w-4 after:transition-all" />
        </div>
      </label>
      <ErrorMessage error={error} />
    </div>
  );
}

export default FormulaireInterne;