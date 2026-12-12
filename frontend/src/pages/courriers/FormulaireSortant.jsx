import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Paperclip,
  X,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  ArrowLeft,
  ArrowRight,
  Save,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../api/apiClient.js';

const createInitialFormState = () => ({
  numero_ordre: `ORD-SORT-${Date.now()}`,
  numero_ordre_entrant: `ORD-${Date.now()}`,
  numero_courrier_sortant: `CS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
  reference: `CD-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
  date_expedition: new Date().toISOString().split('T')[0],
  statut: 'enregistre',
  type_courrier: 'Lettre',
  confidentialite: false,
  priorite: 'Normale',

  service_emetteur: 'Direction Générale',
  redacteur: '',
  signataire: '',

  type_destinataire: 'Entreprise',
  structure_destinataire: '',
  nom_destinataire: '',
  fonction_destination: '',
  ville_destinataire: 'Abidjan',
  email_destinataire: '',
  adresse_postale: '',

  objet: '',
  mots_cles: '',
  description: '',

  mode_expedition: 'Livreur / Porteur',
  numero_suivi: '',
  cout_envoi: '',
  accuse_reception: false,
  courrier_entrant_lie: '',
});

const FormulaireSortant = ({ onCancel, onSuccess }) => {
  const [formData, setFormData] = useState(createInitialFormState);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [bannerMessage, setBannerMessage] = useState(null);

  const [personnelId, setPersonnelId] = useState(null);
  const [societeId, setSocieteId] = useState(null);
  const [personnelOptions, setPersonnelOptions] = useState([]);

  // 'saisie' | 'transmission'
  const [activeView, setActiveView] = useState('saisie');
  const [savedCourrierId, setSavedCourrierId] = useState(null);
  const [savedCourrierData, setSavedCourrierData] = useState(null);

  const [destinataireTransmission, setDestinataireTransmission] = useState('');
  const [instructionTransmission, setInstructionTransmission] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isTransmitting, setIsTransmitting] = useState(false);

  const timeoutRef = useRef(null);

  useEffect(() => {
    const chargerInfosInitiales = async () => {
      try {
        const [meRes, socRes, persRes] = await Promise.all([
          authFetch('http://127.0.0.1:8000/api/me/'),
          authFetch('http://127.0.0.1:8000/api/societes/'),
          authFetch('http://127.0.0.1:8000/api/personnels/'),
        ]);

        if (meRes.ok) {
          const me = await meRes.json();
          if (me.personnel) {
            setPersonnelId(me.personnel);
            setDestinataireTransmission(String(me.personnel));
          }
        }

        if (socRes.ok) {
          const socData = await socRes.json();
          const list = Array.isArray(socData)
            ? socData
            : socData.results || socData.data || [];
          if (list.length > 0) setSocieteId(list[0].id);
        }

        if (persRes.ok) {
          const persData = await persRes.json();
          const pList = Array.isArray(persData)
            ? persData
            : persData.results || persData.data || [];
          setPersonnelOptions(
            pList.map((p) => ({
              value: p.id,
              label: `${p.nom_prenom} (${p.fonction || 'Sans fonction'})`,
            }))
          );
        }
      } catch (err) {
        console.error('Erreur chargement contexte :', err);
      }
    };

    chargerInfosInitiales();

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));

    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleFileChange = (e) => {
    const uploadedFiles = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...uploadedFiles]);
    e.target.value = '';
  };

  const removeFile = (indexToRemove) => {
    setFiles((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  // Bouton 1 : Supprimer les informations saisies
  const handleClearForm = () => {
    setFormData(createInitialFormState());
    setFiles([]);
    setErrors({});
    setSavedCourrierId(null);
    setSavedCourrierData(null);
    setInstructionTransmission('');
    setBannerMessage({
      type: 'info',
      text: 'Les informations saisies ont été supprimées.',
    });
  };

  const uploadPiecesJointes = async (courrierId) => {
    if (files.length === 0) return;

    for (const file of files) {
      const fileFormData = new FormData();
      fileFormData.append('repertoire_pj', file);
      fileFormData.append('nom_original', file.name);
      fileFormData.append('taille', file.size);
      fileFormData.append('type_mime', file.type || 'application/octet-stream');
      fileFormData.append('courrier_sortant', courrierId);

      const pjRes = await authFetch('http://127.0.0.1:8000/api/pieces-jointes/', {
        method: 'POST',
        body: fileFormData,
      });

      if (!pjRes.ok) {
        console.error('Erreur upload pièce jointe :', await pjRes.text());
      }
    }
  };

  const persistCourrierSansEnvoi = async () => {
    if (!societeId || !personnelId) {
      setErrors({
        non_field_errors: [
          !societeId
            ? "Aucune société trouvée. Veuillez d'abord enregistrer une société."
            : 'Aucun profil personnel rattaché à votre compte utilisateur.',
        ],
      });
      return { ok: false };
    }

    const dateBase = formData.date_expedition || new Date().toISOString().split('T')[0];
    const dateIso = `${dateBase}T00:00:00Z`;

    const payload = {
      numero_ordre: formData.numero_ordre.trim(),
      numero_ordre_entrant: formData.numero_ordre_entrant.trim(),
      numero_courrier_sortant: formData.numero_courrier_sortant.trim(),
      statut: 'enregistre',
      est_transmis: false,
      date: dateIso,
      date_envoie: dateIso,
      reference: formData.reference.trim(),
      objet: formData.objet.trim(),
      nom_destination: formData.nom_destinataire.trim() || 'Non précisé',
      fonction_destination: formData.fonction_destination.trim() || 'Non précisée',
      structure_destinataire: formData.structure_destinataire.trim(),
      ville_destinataire: formData.ville_destinataire.trim() || 'Non précisée',
      signataire: formData.signataire.trim() || formData.redacteur.trim() || 'Non précisé',
      structure_signataire: formData.service_emetteur,
      confidentialite: Boolean(formData.confidentialite),
      personnel: personnelId,
      societe: societeId,
    };

    const url = savedCourrierId
      ? `http://127.0.0.1:8000/api/courriers-sortants/${savedCourrierId}/`
      : 'http://127.0.0.1:8000/api/courriers-sortants/';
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
    await uploadPiecesJointes(courrierRecord.id);

    setSavedCourrierId(courrierRecord.id);
    setSavedCourrierData(courrierRecord);
    setFiles([]);

    return { ok: true, courrier: courrierRecord };
  };

  // Bouton 2 : Enregistrer sans envoyer
  const handleSaveOnly = async () => {
    setErrors({});
    setBannerMessage(null);
    setIsSaving(true);

    try {
      const result = await persistCourrierSansEnvoi();
      if (!result.ok) {
        setBannerMessage({
          type: 'error',
          text: "Vérifiez les champs obligatoires avant d'enregistrer le courrier départ.",
        });
        return;
      }

      setBannerMessage({
        type: 'success',
        text: `Courrier départ (${result.courrier.reference || result.courrier.numero_ordre}) enregistré sans transmission.`,
      });
    } catch (err) {
      console.error('Erreur réseau / serveur :', err);
      setBannerMessage({
        type: 'error',
        text: 'Erreur réseau : impossible de contacter le serveur.',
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
            text: 'Corrigez les champs obligatoires avant de passer à la transmission.',
          });
          return;
        }
      }
      setActiveView('transmission');
    } catch (err) {
      console.error('Erreur réseau / serveur :', err);
      setBannerMessage({
        type: 'error',
        text: 'Erreur réseau : impossible de préparer la transmission.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmTransmission = async (e) => {
    e.preventDefault();
    if (!savedCourrierId) return;

    setIsTransmitting(true);
    setBannerMessage(null);

    try {
      const payloadTransmission = {
        statut: 'envoye',
        est_transmis: true,
        ...(destinataireTransmission ? { personnel: Number(destinataireTransmission) } : {}),
        ...(instructionTransmission.trim()
          ? { description: instructionTransmission.trim() }
          : {}),
      };

      const response = await authFetch(
        `http://127.0.0.1:8000/api/courriers-sortants/${savedCourrierId}/`,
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
          text: 'Impossible de transmettre le courrier départ.',
        });
        return;
      }

      const courrierTransmis = await response.json();

      setFormData(createInitialFormState());
      setSavedCourrierId(null);
      setSavedCourrierData(null);
      setInstructionTransmission('');
      setActiveView('saisie');
      setBannerMessage({
        type: 'success',
        text: `Courrier départ (${courrierTransmis.reference || courrierTransmis.numero_ordre}) transmis avec succès.`,
      });

      timeoutRef.current = setTimeout(() => {
        if (onSuccess) onSuccess(courrierTransmis);
      }, 1200);
    } catch (err) {
      console.error('Erreur transmission :', err);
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
            {activeView === 'transmission' ? (
              <button
                type="button"
                onClick={() => setActiveView('saisie')}
                className="p-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-none text-slate-700 transition cursor-pointer"
                aria-label="Retour au formulaire"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="p-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-none text-slate-700 transition cursor-pointer"
                  aria-label="Retour à la liste"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )
            )}

            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-700 block">
                Registre Départ • {activeView === 'transmission' ? 'Transmission' : 'Secrétariat'}
              </span>
              <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-tight">
                {activeView === 'transmission'
                  ? 'Transmission du Courrier Départ'
                  : 'Enregistrer un Courrier Départ'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {savedCourrierId && activeView === 'saisie' && (
              <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-none">
                Enregistré (non transmis)
              </span>
            )}
            <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200 rounded-none">
              Courrier Sortant
            </span>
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

        {/* Erreurs globales */}
        {(errors.non_field_errors || errors.detail || errors.societe || errors.personnel) && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 border-l-4 border-l-rose-600 rounded-none text-rose-800 text-xs space-y-1">
            <ErrorMessage error={errors.non_field_errors} />
            <ErrorMessage error={errors.detail} />
            <ErrorMessage error={errors.societe} />
            <ErrorMessage error={errors.personnel} />
          </div>
        )}

        {/* --- VUE 1 : FORMULAIRE DE SAISIE --- */}
        {activeView === 'saisie' && (
          <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 shadow-2xs space-y-5">
              {/* Grille 2 colonnes : Identification / Émetteur à gauche, Destinataire à droite */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                {/* Colonne Gauche : Identification & Émetteur */}
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField
                      id="numero_ordre"
                      label="N° d'ordre * :"
                      name="numero_ordre"
                      value={formData.numero_ordre}
                      onChange={handleChange}
                      error={errors.numero_ordre}
                    />

                    <InputField
                      id="reference"
                      label="Référence * :"
                      name="reference"
                      value={formData.reference}
                      onChange={handleChange}
                      error={errors.reference}
                    />

                    <InputField
                      id="date_expedition"
                      label="Date d'expédition * :"
                      type="date"
                      name="date_expedition"
                      value={formData.date_expedition}
                      onChange={handleChange}
                      error={errors.date || errors.date_envoie}
                    />

                    <SelectField
                      id="type_courrier"
                      label="Type de courrier :"
                      name="type_courrier"
                      value={formData.type_courrier}
                      onChange={handleChange}
                      options={[
                        { value: 'Lettre', label: "Lettre d'affaires" },
                        { value: "Note d'information", label: "Note d'information" },
                        { value: 'Facture / Devis', label: 'Facture / Devis' },
                        { value: 'Contrat / Convention', label: 'Contrat / Convention' },
                        { value: 'Convocation', label: 'Convocation' },
                        { value: 'Circulaire', label: 'Circulaire' },
                      ]}
                    />

                    <SelectField
                      id="service_emetteur"
                      label="Service / Direction Émettrice * :"
                      name="service_emetteur"
                      value={formData.service_emetteur}
                      onChange={handleChange}
                      error={errors.structure_signataire}
                      options={[
                        { value: 'Direction Générale', label: 'Direction Générale' },
                        { value: 'Direction Financière', label: 'Direction Financière & Comptable' },
                        { value: 'Service Juridique', label: 'Service Juridique' },
                        { value: 'Ressources Humaines', label: 'Ressources Humaines' },
                        { value: 'Direction Technique', label: 'Direction Technique / IT' },
                        { value: 'Commercial & Marketing', label: 'Commercial & Marketing' },
                      ]}
                    />

                    <InputField
                      id="redacteur"
                      label="Rédacteur / Agent émetteur :"
                      name="redacteur"
                      placeholder="Ex : Jean Marc"
                      value={formData.redacteur}
                      onChange={handleChange}
                    />
                  </div>

                  <InputField
                    id="signataire"
                    label="Signataire Autorisé :"
                    name="signataire"
                    placeholder="Ex : M. le Directeur Général"
                    value={formData.signataire}
                    onChange={handleChange}
                    error={errors.signataire}
                  />

                  <ToggleSwitch
                    label="Courrier confidentiel"
                    name="confidentialite"
                    checked={formData.confidentialite}
                    onChange={handleChange}
                    error={errors.confidentialite}
                    activeClass="peer-checked:bg-rose-600"
                  />
                </div>

                {/* Colonne Droite : Destinataire Externe */}
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <SelectField
                      id="type_destinataire"
                      label="Type de Destinataire :"
                      name="type_destinataire"
                      value={formData.type_destinataire}
                      onChange={handleChange}
                      options={[
                        { value: 'Entreprise', label: 'Entreprise / Société' },
                        { value: 'Administration', label: 'Administration / Ministère' },
                        { value: 'Particulier', label: 'Particulier' },
                      ]}
                    />

                    <InputField
                      id="structure_destinataire"
                      label="Organisme / Raison Sociale * :"
                      name="structure_destinataire"
                      placeholder="Ex : Ministère de l'Économie Numérique"
                      value={formData.structure_destinataire}
                      onChange={handleChange}
                      error={errors.structure_destinataire}
                    />

                    <InputField
                      id="nom_destinataire"
                      label="À l'attention de :"
                      name="nom_destinataire"
                      placeholder="Ex : M. Kouassi"
                      value={formData.nom_destinataire}
                      onChange={handleChange}
                      error={errors.nom_destination}
                    />

                    <InputField
                      id="fonction_destination"
                      label="Fonction du Destinataire :"
                      name="fonction_destination"
                      placeholder="Ex : Directeur des Achats"
                      value={formData.fonction_destination}
                      onChange={handleChange}
                      error={errors.fonction_destination}
                    />

                    <InputField
                      id="ville_destinataire"
                      label="Ville Destinataire :"
                      name="ville_destinataire"
                      placeholder="Ex : Abidjan"
                      value={formData.ville_destinataire}
                      onChange={handleChange}
                      error={errors.ville_destinataire}
                    />

                    <InputField
                      id="email_destinataire"
                      label="Adresse Email :"
                      type="email"
                      name="email_destinataire"
                      placeholder="Ex : contact@structure.ci"
                      value={formData.email_destinataire}
                      onChange={handleChange}
                    />
                  </div>

                  <InputField
                    id="adresse_postale"
                    label="Adresse Postale / Géographique :"
                    name="adresse_postale"
                    placeholder="Ex : BP 123 Abidjan 01, Plateau"
                    value={formData.adresse_postale}
                    onChange={handleChange}
                  />
                </div>
              </div>

              {/* Bloc Objet, Indexation & Expédition */}
              <div className="pt-4 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                <div className="space-y-3">
                  <InputField
                    id="objet"
                    label="Objet du courrier * :"
                    name="objet"
                    placeholder="Ex : Transmission du rapport annuel d'activités 2026"
                    value={formData.objet}
                    onChange={handleChange}
                    error={errors.objet}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <SelectField
                      id="priorite"
                      label="Degré de Priorité :"
                      name="priorite"
                      value={formData.priorite}
                      onChange={handleChange}
                      options={[
                        { value: 'Basse', label: 'Basse' },
                        { value: 'Normale', label: 'Normale' },
                        { value: 'Haute', label: 'Haute (Urgente)' },
                        { value: 'Très urgente', label: 'Très urgente' },
                      ]}
                    />

                    <InputField
                      id="mots_cles"
                      label="Mots-clés / Tags :"
                      name="mots_cles"
                      placeholder="Ex : #contrat, #fournisseur"
                      value={formData.mots_cles}
                      onChange={handleChange}
                    />
                  </div>

                  <InputField
                    id="courrier_entrant_lie"
                    label="Courrier Entrant Associé :"
                    name="courrier_entrant_lie"
                    placeholder="Référence du courrier entrant (ex : CE-2026-089)"
                    value={formData.courrier_entrant_lie}
                    onChange={handleChange}
                  />

                  <div>
                    <label
                      htmlFor="description"
                      className="block text-[11px] font-bold text-slate-700 mb-1"
                    >
                      Résumé du contenu / Remarques :
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      rows={2}
                      placeholder="Remarques complémentaires ou résumé synthétique..."
                      value={formData.description}
                      onChange={handleChange}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-none bg-slate-50 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 text-xs transition outline-none resize-none"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <SelectField
                      id="mode_expedition"
                      label="Mode d'expédition :"
                      name="mode_expedition"
                      value={formData.mode_expedition}
                      onChange={handleChange}
                      options={[
                        { value: 'Livreur / Porteur', label: 'Livreur / Porteur Interne' },
                        { value: 'Voie Postale (DHL, Chronopost)', label: 'Voie Postale Express' },
                        { value: 'La Poste (Recommandé)', label: 'La Poste (Recommandé)' },
                        { value: 'Email Officiel', label: 'Email Officiel' },
                        { value: 'Remise en main propre', label: 'Remise en main propre' },
                      ]}
                    />

                    <InputField
                      id="cout_envoi"
                      label="Coût d'affranchissement (FCFA) :"
                      type="number"
                      name="cout_envoi"
                      placeholder="Ex : 5500"
                      value={formData.cout_envoi}
                      onChange={handleChange}
                    />
                  </div>

                  {(formData.mode_expedition.includes('Postale') ||
                    formData.mode_expedition.includes('Poste') ||
                    formData.mode_expedition.includes('Livreur')) && (
                    <InputField
                      id="numero_suivi"
                      label="N° de Suivi / Bordereau :"
                      name="numero_suivi"
                      placeholder="Ex : DH-982347102"
                      value={formData.numero_suivi}
                      onChange={handleChange}
                    />
                  )}

                  <ToggleSwitch
                    label="Accusé de Réception (AR) requis"
                    name="accuse_reception"
                    checked={formData.accuse_reception}
                    onChange={handleChange}
                    activeClass="peer-checked:bg-blue-600"
                  />

                  {/* Pièces jointes */}
                  <div className="space-y-2 pt-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      Documents numérisés &amp; Pièces Jointes :
                    </label>
                    <div className="border border-dashed border-slate-300 rounded-none p-3 text-center hover:border-blue-500 hover:bg-blue-50/30 transition relative group cursor-pointer bg-slate-50">
                      <input
                        type="file"
                        multiple
                        onChange={handleFileChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      <UploadCloud className="w-6 h-6 text-slate-400 group-hover:text-blue-600 mx-auto mb-1 transition-colors" />
                      <p className="text-xs font-semibold text-slate-700">
                        Cliquez ou glissez vos fichiers ici
                      </p>
                      <p className="text-[10px] text-slate-500">
                        PDF, DOCX, JPG, PNG (plusieurs fichiers acceptés)
                      </p>
                    </div>

                    {files.length > 0 && (
                      <div className="space-y-1.5">
                        {files.map((file, index) => (
                          <div
                            key={`${file.name}-${index}`}
                            className="flex items-center justify-between px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-none text-xs"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <Paperclip className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                              <span className="font-medium text-slate-800 truncate">
                                {file.name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFile(index)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded-none cursor-pointer"
                              aria-label="Retirer le fichier"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Barre des 3 boutons : Supprimer | Enregistrer | Transmettre */}
              <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500">
                  Les champs marqués d&apos;un astérisque (<strong className="text-slate-800">*</strong>) sont obligatoires.
                </span>

                <div className="flex flex-wrap items-center gap-2">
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
            </div>
          </form>
        )}

        {/* --- VUE 2 : PAGE DE TRANSMISSION --- */}
        {activeView === 'transmission' && (
          <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs space-y-5">
            <div className="pb-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Informations de Transmission du Courrier Départ
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Courrier concerné :{' '}
                  <strong className="text-slate-800 font-mono">
                    {savedCourrierData?.reference || formData.reference || formData.numero_ordre}
                  </strong>
                  {(savedCourrierData?.structure_destinataire || formData.structure_destinataire) && (
                    <span>
                      {' '}
                      — {savedCourrierData?.structure_destinataire || formData.structure_destinataire}
                    </span>
                  )}
                </p>
              </div>
              <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200 rounded-none">
                Étape d&apos;envoi
              </span>
            </div>

            <form onSubmit={handleConfirmTransmission} className="space-y-4 text-xs max-w-2xl">
              <SelectField
                id="destinataire_transmission"
                label="Agent / Responsable de suivi :"
                name="destinataire_transmission"
                value={destinataireTransmission}
                onChange={(e) => setDestinataireTransmission(e.target.value)}
                options={personnelOptions}
              />

              <div>
                <label
                  htmlFor="instruction_transmission"
                  className="block text-[11px] font-bold text-slate-700 mb-1"
                >
                  Instruction / Note d&apos;expédition :
                </label>
                <textarea
                  id="instruction_transmission"
                  rows={3}
                  value={instructionTransmission}
                  onChange={(e) => setInstructionTransmission(e.target.value)}
                  placeholder="Précisez les consignes d'expédition ou de suivi..."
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
                  <span>{isTransmitting ? 'Transmission...' : 'Confirmer la transmission'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

function ErrorMessage({ error }) {
  if (!error) return null;
  const message = Array.isArray(error)
    ? error[0]
    : typeof error === 'object'
      ? JSON.stringify(error)
      : error;
  return <p className="text-rose-600 text-[10px] mt-0.5 font-semibold">{message}</p>;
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

function ToggleSwitch({
  label,
  name,
  checked,
  onChange,
  error,
  activeClass = 'peer-checked:bg-blue-600',
}) {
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
          <div
            className={`w-10 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer ${activeClass} peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:border-slate-300 after:rounded-full after:h-4 after:w-4 after:transition-all`}
          />
        </div>
      </label>
      <ErrorMessage error={error} />
    </div>
  );
}

export default FormulaireSortant;