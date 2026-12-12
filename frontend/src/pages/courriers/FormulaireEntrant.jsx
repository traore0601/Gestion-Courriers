import { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Inbox,
  ArrowRight,
  ArrowLeft,
  Save,
  Trash2,
  Send,
  X,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  Users,
  Lock,
  Calendar,
  Paperclip,
  Search,
} from 'lucide-react';
import PiecesJointesUpload from './PiecesJointesUpload';
import { authFetch } from '../api/apiClient.js';
import { useNotifications } from '../context/NotificationContext.jsx';

const OPTIONS_TYPE_COURRIER = [
  { value: 'lettre', label: 'Lettre' },
  { value: 'demande', label: 'Demande' },
  { value: 'facture', label: 'Facture' },
  { value: 'invitation', label: 'Invitation' },
  { value: 'reclamation', label: 'Réclamation' },
  { value: 'note', label: 'Note' },
  { value: 'convocation', label: 'Convocation' },
  { value: 'rapport', label: 'Rapport' },
  { value: 'autre', label: 'Autre' },
];

const OPTIONS_NATURE_COURRIER = [
  { value: 'administratif', label: 'Administratif' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'juridique', label: 'Juridique' },
  { value: 'financier', label: 'Financier' },
  { value: 'autre', label: 'Autre' },
];

const OPTIONS_VILLES = [
  { value: 'Abidjan', label: 'Abidjan' },
  { value: 'Bouake', label: 'Bouaké' },
  { value: 'Yamoussoukro', label: 'Yamoussoukro' },
  { value: 'San-Pedro', label: 'San-Pédro' },
  { value: 'Korhogo', label: 'Korhogo' },
  { value: 'Daloa', label: 'Daloa' },
  { value: 'autre', label: 'Autre' },
];

const INITIAL_FORM_STATE = {
  confidentialite: false,
  droit_de_reponse: false,
  si_numerisation: false,
  numero_ordre: '',
  reference: '',
  date: '',
  objet: '',
  nom_expediteur: '',
  fonction_expediteur: '',
  structure_expediteur: '',
  ville_expediteur: '',
  signataire: '',
  structure_signataire: '',
  delai_de_reponse: '',
  type_courrier: 'lettre',
  nature_courrier: '',
  reference_doc: '',
};

const MAX_VISIBLE_ITEMS = 60;

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isSecretaireRole(person) {
  if (!person) return false;

  const roleCandidates = [
    person.fonction,
    person.role,
    person.poste,
    person.titre,
    person.user?.role,
    person.utilisateur?.role,
  ];

  return roleCandidates.some((val) => {
    const norm = normalizeText(val);
    return norm.includes('secretaire');
  });
}

function isCurrentUserPersonnel(person, currentUser) {
  if (!person || !currentUser) return false;

  const linkedPersonnelId =
    currentUser.personnel_id ??
    (typeof currentUser.personnel === 'object'
      ? currentUser.personnel?.id
      : currentUser.personnel);

  if (linkedPersonnelId != null && Number(person.id) === Number(linkedPersonnelId)) {
    return true;
  }

  if (
    currentUser.email &&
    person.email &&
    normalizeText(person.email) === normalizeText(currentUser.email)
  ) {
    return true;
  }

  const userFullName = normalizeText(
    currentUser.nom_prenom ||
      currentUser.full_name ||
      [currentUser.first_name, currentUser.last_name].filter(Boolean).join(' ') ||
      ''
  );

  const personFullName = normalizeText(person.nom_prenom || '');
  if (userFullName && personFullName && userFullName === personFullName) {
    return true;
  }

  return false;
}

function FormulaireEntrant({
  onSuccess,
  redirectOnSuccess = false,
  currentUserProp = null,
}) {
  const location = useLocation();
  const { refresh: refreshNotifications } = useNotifications();

  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [bannerMessage, setBannerMessage] = useState(null);

  const [activeView, setActiveView] = useState('saisie');
  const [savedCourrierId, setSavedCourrierId] = useState(null);
  const [savedCourrierData, setSavedCourrierData] = useState(null);

  const [currentUser, setCurrentUser] = useState(currentUserProp);
  const [personnel, setPersonnel] = useState('');
  const [ampliateursIds, setAmpliateursIds] = useState([]);
  const [personnelList, setPersonnelList] = useState([]);
  const [principalSearch, setPrincipalSearch] = useState('');
  const [ampliateurSearch, setAmpliateurSearch] = useState('');
  const [instruction, setInstruction] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isTransmitting, setIsTransmitting] = useState(false);

  // Courrier transmis ET déjà lu par le destinataire → plus modifiable
  const modificationBloquee = Boolean(
    savedCourrierData?.est_transmis && savedCourrierData?.deja_lu
  );

  useEffect(() => {
    const stateCourrier = location.state?.courrier;
    const requestedView = location.state?.initialView;

    if (stateCourrier?.id) {
      setSavedCourrierId(stateCourrier.id);
      setSavedCourrierData(stateCourrier);
      setFormData((prev) => ({
        ...prev,
        ...stateCourrier,
        type_courrier: stateCourrier.type_courrier || prev.type_courrier || 'lettre',
        delai_de_reponse: stateCourrier.delai_de_reponse || '',
        reference_doc: stateCourrier.reference_doc || '',
      }));

      if (requestedView === 'transmission') {
        setActiveView('transmission');
      } else {
        setActiveView('saisie');
      }

      if (stateCourrier.est_transmis && stateCourrier.deja_lu) {
        setBannerMessage({
          type: 'error',
          text: 'Ce courrier a déjà été lu par son destinataire : il est en lecture seule.',
        });
      }
    }
  }, [location.state]);

  useEffect(() => {
    if (currentUserProp) {
      setCurrentUser(currentUserProp);
    }
  }, [currentUserProp]);

  useEffect(() => {
    const fetchCurrentUser = async () => {
      if (currentUserProp) return;
      try {
        const response = await authFetch('http://127.0.0.1:8000/api/me/');
        if (response.ok) {
          const meData = await response.json();
          setCurrentUser(meData);
        }
      } catch (err) {
        console.error('Erreur lors de la récupération de l’utilisateur connecté :', err);
      }
    };

    const fetchPersonnels = async () => {
      try {
        const response = await authFetch('http://127.0.0.1:8000/api/personnels/');
        if (response.ok) {
          const data = await response.json();
          const list = Array.isArray(data) ? data : data?.results || [];
          setPersonnelList(list);
        }
      } catch (err) {
        console.error('Erreur lors du chargement des personnels :', err);
      }
    };

    fetchCurrentUser();
    fetchPersonnels();
  }, [currentUserProp]);

  const eligiblePersonnelOptions = useMemo(() => {
    return personnelList
      .filter((p) => !isSecretaireRole(p) && !isCurrentUserPersonnel(p, currentUser))
      .map((p) => ({
        value: Number(p.id),
        label: p.nom_prenom || 'Sans nom',
        role: p.fonction || 'Fonction non renseignée',
        fullLabel: `${p.nom_prenom} (${p.fonction || 'Sans fonction'})`,
        searchKey: normalizeText(`${p.nom_prenom || ''} ${p.fonction || ''}`),
      }));
  }, [personnelList, currentUser]);

  const eligibleIdsSet = useMemo(() => {
    return new Set(eligiblePersonnelOptions.map((opt) => opt.value));
  }, [eligiblePersonnelOptions]);

  useEffect(() => {
    if (eligiblePersonnelOptions.length === 0) return;

    if (personnel && !eligibleIdsSet.has(Number(personnel))) {
      setPersonnel('');
    }

    setAmpliateursIds((prev) => {
      const cleaned = prev.filter((id) => eligibleIdsSet.has(Number(id)));
      return cleaned.length === prev.length ? prev : cleaned;
    });
  }, [eligiblePersonnelOptions, eligibleIdsSet, personnel]);

  const filteredPrincipals = useMemo(() => {
    const query = normalizeText(principalSearch);
    if (!query) return eligiblePersonnelOptions;
    return eligiblePersonnelOptions.filter((opt) => opt.searchKey.includes(query));
  }, [eligiblePersonnelOptions, principalSearch]);

  const availableAmpliateurs = useMemo(() => {
    const selectedPrincipalId = Number(personnel);
    const query = normalizeText(ampliateurSearch);

    return eligiblePersonnelOptions.filter((opt) => {
      if (selectedPrincipalId && opt.value === selectedPrincipalId) return false;
      if (query && !opt.searchKey.includes(query)) return false;
      return true;
    });
  }, [eligiblePersonnelOptions, personnel, ampliateurSearch]);

  const displayedAmpliateurs = useMemo(
    () => availableAmpliateurs.slice(0, MAX_VISIBLE_ITEMS),
    [availableAmpliateurs]
  );

  const selectedPrincipalObj = useMemo(() => {
    const selectedPrincipalId = Number(personnel);
    return (
      eligiblePersonnelOptions.find((opt) => opt.value === selectedPrincipalId) || null
    );
  }, [eligiblePersonnelOptions, personnel]);

  const selectedAmpliateursObjs = useMemo(() => {
    const selectedPrincipalId = Number(personnel);
    return eligiblePersonnelOptions.filter(
      (opt) => opt.value !== selectedPrincipalId && ampliateursIds.includes(opt.value)
    );
  }, [eligiblePersonnelOptions, personnel, ampliateursIds]);

  const handlePrincipalChange = (e) => {
    const nextPrincipalValue = e.target.value;
    const nextPrincipalId = Number(nextPrincipalValue);

    setPersonnel(nextPrincipalValue);

    if (nextPrincipalId) {
      setAmpliateursIds((prev) => prev.filter((id) => Number(id) !== nextPrincipalId));
    }

    if (errors.personnel) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.personnel;
        return next;
      });
    }
  };

  const toggleAmpliateur = (id) => {
    const numericId = Number(id);
    if (numericId === Number(personnel) || !eligibleIdsSet.has(numericId)) return;

    setAmpliateursIds((prev) =>
      prev.includes(numericId)
        ? prev.filter((item) => item !== numericId)
        : [...prev, numericId]
    );
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => {
      const updated = {
        ...prev,
        [name]: type === 'checkbox' ? checked : value,
      };

      if (name === 'droit_de_reponse' && !checked) {
        updated.delai_de_reponse = '';
      }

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

  const handleClearForm = () => {
    setFormData(INITIAL_FORM_STATE);
    setFiles([]);
    setErrors({});
    setSavedCourrierId(null);
    setSavedCourrierData(null);
    setPersonnel('');
    setAmpliateursIds([]);
    setPrincipalSearch('');
    setAmpliateurSearch('');
    setInstruction('');
    setBannerMessage({
      type: 'info',
      text: 'Les informations saisies ont été réinitialisées.',
    });
  };

  const uploadPiecesJointes = async (courrierId) => {
    if (!formData.si_numerisation || files.length === 0) return;

    for (const item of files) {
      const rawFile = item?.file || item;
      const fileFormData = new FormData();
      fileFormData.append('repertoire_pj', rawFile);
      fileFormData.append('nom_original', rawFile.name);
      fileFormData.append('taille', rawFile.size);
      fileFormData.append('type_mime', rawFile.type || 'application/octet-stream');
      fileFormData.append('courrier_entrant', courrierId);

      await authFetch('http://127.0.0.1:8000/api/pieces-jointes/', {
        method: 'POST',
        body: fileFormData,
      });
    }
  };

  const persistCourrierSansEnvoi = async () => {
    const alreadyTransmitted = Boolean(savedCourrierData?.est_transmis);
    const payloadCourrier = {
      ...formData,
      delai_de_reponse: formData.droit_de_reponse ? formData.delai_de_reponse : null,
      est_transmis: alreadyTransmitted,
    };

    const url = savedCourrierId
      ? `http://127.0.0.1:8000/api/courriers-entrants/${savedCourrierId}/`
      : 'http://127.0.0.1:8000/api/courriers-entrants/';
    const method = savedCourrierId ? 'PATCH' : 'POST';

    const response = await authFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payloadCourrier),
    });

    if (!response.ok) {
      const dataErrors = await response.json().catch(() => ({}));
      setErrors(dataErrors);
      return { ok: false, dataErrors };
    }

    const courrierRecord = await response.json();
    await uploadPiecesJointes(courrierRecord.id);

    setSavedCourrierId(courrierRecord.id);
    setSavedCourrierData(courrierRecord);

    return { ok: true, courrier: courrierRecord };
  };

  const handleSaveOnly = async () => {
    if (modificationBloquee) return;
    setErrors({});
    setBannerMessage(null);

    if (!formData.numero_ordre.trim()) {
      setErrors({ numero_ordre: ["Le numéro d'ordre est obligatoire."] });
      return;
    }

    setIsSaving(true);
    try {
      const result = await persistCourrierSansEnvoi();
      if (!result.ok) {
        const backendDetail = result.dataErrors?.detail?.[0];
        setBannerMessage({
          type: 'error',
          text:
            backendDetail ||
            "Vérifiez les champs du formulaire avant d'enregistrer le courrier.",
        });
        return;
      }

      setBannerMessage({
        type: 'success',
        text: `Courrier (${result.courrier.reference || result.courrier.numero_ordre}) enregistré avec succès.`,
      });
    } catch (error) {
      console.error('Erreur réseau :', error);
      setBannerMessage({
        type: 'error',
        text: 'Erreur réseau : impossible de contacter le serveur.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenTransmissionPage = async () => {
    setErrors({});
    setBannerMessage(null);

    if (!formData.numero_ordre.trim()) {
      setErrors({ numero_ordre: ["Le numéro d'ordre est obligatoire."] });
      return;
    }

    setIsSaving(true);
    try {
      if (!savedCourrierId) {
        const result = await persistCourrierSansEnvoi();
        if (!result.ok) {
          setBannerMessage({
            type: 'error',
            text: 'Corrigez les erreurs du formulaire avant de passer à la transmission.',
          });
          return;
        }
      }
      setActiveView('transmission');
    } catch (error) {
      console.error('Erreur réseau :', error);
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

    const principalId = Number(personnel);
    if (!principalId || !eligibleIdsSet.has(principalId)) {
      setErrors((prev) => ({
        ...prev,
        personnel: ['Veuillez sélectionner un destinataire principal valide.'],
      }));
      return;
    }

    const cleanAmpliateursIds = ampliateursIds
      .map(Number)
      .filter((id) => id !== principalId && eligibleIdsSet.has(id));

    setIsTransmitting(true);
    setBannerMessage(null);

    try {
      const payloadTransmission = {
        personnel: principalId,
        ampliateurs_ids: cleanAmpliateursIds,
        instruction,
        est_transmis: true,
        statut: 'transmis',
      };

      const response = await authFetch(
        `http://127.0.0.1:8000/api/courriers-entrants/${savedCourrierId}/`,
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
          text: 'Impossible de transmettre le courrier. Vérifiez les informations du destinataire.',
        });
        return;
      }

      const courrierTransmis = await response.json();
      refreshNotifications({ silent: true });

      setFormData(INITIAL_FORM_STATE);
      setFiles([]);
      setErrors({});
      setSavedCourrierId(null);
      setSavedCourrierData(null);
      setPersonnel('');
      setAmpliateursIds([]);
      setPrincipalSearch('');
      setAmpliateurSearch('');
      setInstruction('');
      setActiveView('saisie');
      setBannerMessage({
        type: 'success',
        text: `Courrier (${courrierTransmis.reference || courrierTransmis.numero_ordre}) transmis avec succès.`,
      });

      if (redirectOnSuccess && typeof onSuccess === 'function') {
        onSuccess(courrierTransmis);
      }
    } catch (error) {
      console.error('Erreur réseau :', error);
      setBannerMessage({
        type: 'error',
        text: 'Erreur réseau : impossible de transmettre le courrier.',
      });
    } finally {
      setIsTransmitting(false);
    }
  };

  const courrierRef =
    savedCourrierData?.reference ||
    formData.reference ||
    formData.numero_ordre ||
    'Nouveau courrier';
  const courrierObjet =
    savedCourrierData?.objet || formData.objet || 'Aucun objet renseigné';

  return (
    <div className="w-full min-h-screen bg-slate-100/80 p-4 sm:p-6 font-sans text-slate-800">
      <div className="max-w-6xl mx-auto space-y-4">
        <header className="bg-white border border-slate-200 border-l-4 border-l-blue-700 px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 bg-blue-700 text-white flex items-center justify-center shrink-0">
              {activeView === 'transmission' ? (
                <Send className="w-4 h-4" />
              ) : (
                <Inbox className="w-4 h-4" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-blue-700">
                  Gestion du Courrier • Entrant
                </span>
                {savedCourrierId && activeView === 'saisie' && (
                  <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {savedCourrierData?.est_transmis
                      ? 'Modification du courrier'
                      : 'Brouillon enregistré'}
                  </span>
                )}
              </div>
              <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                {activeView === 'transmission'
                  ? 'Transmission & Affectation du Courrier'
                  : savedCourrierId
                    ? 'Modification d’un Courrier Entrant'
                    : 'Enregistrement d’un Courrier Entrant'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <div
              className={`px-3 py-1.5 border font-semibold flex items-center gap-1.5 ${
                activeView === 'saisie'
                  ? 'bg-blue-50 border-blue-300 text-blue-800'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              <span className="w-4 h-4 text-[10px] font-bold flex items-center justify-center bg-blue-700 text-white">
                1
              </span>
              <span>Saisie</span>
            </div>

            <span className="text-slate-300">/</span>

            <div
              className={`px-3 py-1.5 border font-semibold flex items-center gap-1.5 ${
                activeView === 'transmission'
                  ? 'bg-blue-50 border-blue-300 text-blue-800'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              <span
                className={`w-4 h-4 text-[10px] font-bold flex items-center justify-center ${
                  activeView === 'transmission'
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                2
              </span>
              <span>Transmission</span>
            </div>

            {activeView === 'transmission' && (
              <button
                type="button"
                onClick={() => setActiveView('saisie')}
                className="ml-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Modifier la fiche</span>
              </button>
            )}
          </div>
        </header>

        {bannerMessage && (
          <div
            className={`px-4 py-3 border border-l-4 flex items-center justify-between gap-3 text-xs ${
              bannerMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 border-l-emerald-600 text-emerald-950'
                : bannerMessage.type === 'error'
                  ? 'bg-rose-50 border-rose-200 border-l-rose-600 text-rose-950'
                  : 'bg-blue-50 border-blue-200 border-l-blue-600 text-blue-950'
            }`}
          >
            <div className="flex items-center gap-2.5 font-medium">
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
              className="p-1 hover:bg-black/5 cursor-pointer"
              aria-label="Fermer le message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {activeView === 'saisie' && (
          <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
            <div className="bg-white border border-slate-200 p-5 shadow-2xs space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <InputField
                      id="numero_ordre"
                      label="N° d'ordre *"
                      placeholder="Ex : 2026-001"
                      name="numero_ordre"
                      value={formData.numero_ordre}
                      onChange={handleChange}
                      error={errors.numero_ordre}
                    />

                    <InputField
                      id="reference"
                      label="Référence du courrier"
                      placeholder="Ex : REF-992/DG"
                      name="reference"
                      value={formData.reference}
                      onChange={handleChange}
                      error={errors.reference}
                    />

                    <SelectField
                      id="type_courrier"
                      label="Type de courrier"
                      name="type_courrier"
                      value={formData.type_courrier}
                      onChange={handleChange}
                      error={errors.type_courrier}
                      options={OPTIONS_TYPE_COURRIER}
                    />

                    <SelectField
                      id="nature_courrier"
                      label="Nature du courrier"
                      name="nature_courrier"
                      value={formData.nature_courrier}
                      onChange={handleChange}
                      error={errors.nature_courrier}
                      options={OPTIONS_NATURE_COURRIER}
                    />
                  </div>

                  <div className="max-w-xs">
                    <InputField
                      id="date"
                      label="Date de réception"
                      type="date"
                      name="date"
                      value={formData.date}
                      onChange={handleChange}
                      error={errors.date}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="objet"
                      className="block text-[11px] font-bold text-slate-700 mb-1.5"
                    >
                      Objet du courrier
                    </label>
                    <textarea
                      id="objet"
                      name="objet"
                      value={formData.objet}
                      onChange={handleChange}
                      placeholder="Résumé clair et précis du courrier ou de la demande..."
                      rows={4}
                      className="w-full px-3 py-2 border border-slate-200 bg-slate-50/80 focus:bg-white focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 text-xs transition outline-none resize-none"
                    />
                    <ErrorMessage error={errors.objet} />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <InputField
                      id="nom_expediteur"
                      label="Nom de l'expéditeur"
                      placeholder="Nom complet"
                      name="nom_expediteur"
                      value={formData.nom_expediteur}
                      onChange={handleChange}
                      error={errors.nom_expediteur}
                    />

                    <InputField
                      id="fonction_expediteur"
                      label="Fonction"
                      placeholder="Ex : Directeur Général"
                      name="fonction_expediteur"
                      value={formData.fonction_expediteur}
                      onChange={handleChange}
                      error={errors.fonction_expediteur}
                    />

                    <InputField
                      id="structure_expediteur"
                      label="Structure / Entreprise"
                      placeholder="Organisme ou entreprise"
                      name="structure_expediteur"
                      value={formData.structure_expediteur}
                      onChange={handleChange}
                      error={errors.structure_expediteur}
                    />

                    <SelectField
                      id="ville_expediteur"
                      label="Ville de provenance"
                      name="ville_expediteur"
                      value={formData.ville_expediteur}
                      onChange={handleChange}
                      error={errors.ville_expediteur}
                      options={OPTIONS_VILLES}
                    />

                    <InputField
                      id="signataire"
                      label="Signataire"
                      placeholder="Nom du signataire"
                      name="signataire"
                      value={formData.signataire}
                      onChange={handleChange}
                      error={errors.signataire}
                    />

                    <InputField
                      id="structure_signataire"
                      label="Structure du signataire"
                      placeholder="Structure rattachée"
                      name="structure_signataire"
                      value={formData.structure_signataire}
                      onChange={handleChange}
                      error={errors.structure_signataire}
                    />
                  </div>

                  <div className="pt-2 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <ToggleSwitch
                        label="Confidentiel"
                        icon={<Lock className="w-3.5 h-3.5 text-rose-600" />}
                        name="confidentialite"
                        checked={formData.confidentialite}
                        onChange={handleChange}
                        activeClass="peer-checked:bg-rose-600"
                      />

                      <ToggleSwitch
                        label="Droit de réponse"
                        icon={<Calendar className="w-3.5 h-3.5 text-blue-700" />}
                        name="droit_de_reponse"
                        checked={formData.droit_de_reponse}
                        onChange={handleChange}
                        activeClass="peer-checked:bg-blue-700"
                      />

                      <ToggleSwitch
                        label="Numérisation"
                        icon={<Paperclip className="w-3.5 h-3.5 text-emerald-700" />}
                        name="si_numerisation"
                        checked={formData.si_numerisation}
                        onChange={handleChange}
                        activeClass="peer-checked:bg-emerald-700"
                      />
                    </div>

                    {(formData.droit_de_reponse || formData.si_numerisation) && (
                      <div className="p-3.5 bg-slate-50 border border-slate-200 space-y-3">
                        {formData.droit_de_reponse && (
                          <div className="max-w-xs">
                            <InputField
                              id="delai_de_reponse"
                              label="Date limite de réponse"
                              type="date"
                              name="delai_de_reponse"
                              value={formData.delai_de_reponse}
                              onChange={handleChange}
                              error={errors.delai_de_reponse}
                            />
                          </div>
                        )}

                        {formData.si_numerisation && (
                          <div className="space-y-2.5">
                            <InputField
                              id="reference_doc"
                              label="Référence du document numérisé"
                              placeholder="Ex : SCAN-2026-01"
                              name="reference_doc"
                              value={formData.reference_doc}
                              onChange={handleChange}
                              error={errors.reference_doc}
                            />
                            <div className="border border-dashed border-slate-300 p-3 bg-white">
                              <PiecesJointesUpload files={files} setFiles={setFiles} />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500">
                  Les champs marqués d&apos;un astérisque (
                  <strong className="text-slate-800">*</strong>) sont obligatoires.
                </span>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleClearForm}
                    disabled={isSaving}
                    className="px-4 py-2 bg-white hover:bg-rose-50 text-rose-700 border border-slate-300 hover:border-rose-200 font-semibold text-xs transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Réinitialiser</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveOnly}
                    disabled={isSaving || modificationBloquee}
                    title={
                      modificationBloquee
                        ? 'Courrier déjà lu par le destinataire : modification impossible'
                        : undefined
                    }
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Enregistrement...' : 'Enregistrer'}</span>
                  </button>

                  {!savedCourrierData?.est_transmis && (
                    <button
                      type="button"
                      onClick={handleOpenTransmissionPage}
                      disabled={isSaving}
                      className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white font-semibold text-xs transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Transmettre</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </form>
        )}

        {activeView === 'transmission' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            <div className="lg:col-span-2 bg-white border border-slate-200 p-5 shadow-2xs space-y-5">
              <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Affectation aux responsables &amp; ampliateurs
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Les secrétaires et votre compte émetteur sont exclus ; le destinataire principal est retiré des ampliateurs.
                  </p>
                </div>
                <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                  Étape 2 / 2
                </span>
              </div>

              <form onSubmit={handleConfirmTransmission} className="space-y-5 text-xs">
                <div className="p-4 bg-slate-50/80 border border-slate-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-slate-800 font-bold text-[11px] uppercase tracking-wider">
                      <UserCheck className="w-4 h-4 text-blue-700" />
                      <label htmlFor="personnel">Destinataire principal *</label>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {eligiblePersonnelOptions.length} destinataire(s) éligible(s)
                    </span>
                  </div>

                  {eligiblePersonnelOptions.length > 15 && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={principalSearch}
                        onChange={(e) => setPrincipalSearch(e.target.value)}
                        placeholder="Filtrer le destinataire principal par nom ou fonction..."
                        className="w-full pl-8 pr-8 py-1.5 border border-slate-200 bg-white focus:border-blue-700 text-xs outline-none"
                      />
                      {principalSearch && (
                        <button
                          type="button"
                          onClick={() => setPrincipalSearch('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                          aria-label="Effacer la recherche"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  <select
                    id="personnel"
                    name="personnel"
                    value={personnel}
                    onChange={handlePrincipalChange}
                    className="w-full px-3 py-2 border border-slate-300 bg-white focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 text-xs text-slate-800 cursor-pointer transition outline-none"
                  >
                    <option value="">
                      -- Sélectionner le destinataire principal ({filteredPrincipals.length}) --
                    </option>
                    {filteredPrincipals.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.fullLabel}
                      </option>
                    ))}
                  </select>
                  <ErrorMessage error={errors.personnel} />
                </div>

                <div className="p-4 bg-slate-50/80 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-slate-800 font-bold text-[11px] uppercase tracking-wider">
                      <Users className="w-4 h-4 text-blue-700" />
                      <span>Ampliateurs / Personnes en copie</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedAmpliateursObjs.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setAmpliateursIds([])}
                          className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                        >
                          Tout retirer
                        </button>
                      )}
                      <span className="text-[11px] font-semibold text-slate-600">
                        {selectedAmpliateursObjs.length} sélectionné(s)
                      </span>
                    </div>
                  </div>

                  {selectedAmpliateursObjs.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 bg-white border border-slate-200">
                      {selectedAmpliateursObjs.map((amp) => (
                        <span
                          key={amp.value}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-semibold"
                        >
                          <span>{amp.label}</span>
                          <button
                            type="button"
                            onClick={() => toggleAmpliateur(amp.value)}
                            className="hover:text-rose-700 cursor-pointer"
                            aria-label={`Retirer ${amp.label}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {!personnel ? (
                    <p className="text-[11px] text-slate-500 italic bg-white border border-slate-200 px-3 py-2.5">
                      Sélectionnez d&apos;abord un destinataire principal pour choisir les personnes à mettre en copie.
                    </p>
                  ) : (
                    <>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={ampliateurSearch}
                          onChange={(e) => setAmpliateurSearch(e.target.value)}
                          placeholder="Rechercher un employé par nom ou fonction..."
                          className="w-full pl-8 pr-8 py-2 border border-slate-200 bg-white focus:border-blue-700 text-xs outline-none"
                        />
                        {ampliateurSearch && (
                          <button
                            type="button"
                            onClick={() => setAmpliateurSearch('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                            aria-label="Effacer la recherche"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {availableAmpliateurs.length === 0 ? (
                        <p className="text-[11px] text-slate-500 italic bg-white border border-slate-200 px-3 py-2.5">
                          Aucun autre membre disponible pour cette sélection.
                        </p>
                      ) : (
                        <div className="border border-slate-200 bg-white">
                          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                            {displayedAmpliateurs.map((opt) => {
                              const isChecked = ampliateursIds.includes(opt.value);
                              return (
                                <label
                                  key={opt.value}
                                  className={`flex items-center justify-between gap-3 px-3 py-2 cursor-pointer transition ${
                                    isChecked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => toggleAmpliateur(opt.value)}
                                      className="w-3.5 h-3.5 accent-blue-700 cursor-pointer shrink-0"
                                    />
                                    <div className="truncate">
                                      <p className="text-xs font-semibold text-slate-800 truncate">
                                        {opt.label}
                                      </p>
                                      <p className="text-[10px] text-slate-500 truncate">
                                        {opt.role}
                                      </p>
                                    </div>
                                  </div>
                                  {isChecked && (
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 shrink-0">
                                      En copie
                                    </span>
                                  )}
                                </label>
                              );
                            })}
                          </div>

                          {availableAmpliateurs.length > MAX_VISIBLE_ITEMS && (
                            <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
                              <span>
                                Affichage des {MAX_VISIBLE_ITEMS} premiers résultats sur{' '}
                                <strong className="text-slate-700">
                                  {availableAmpliateurs.length}
                                </strong>
                                .
                              </span>
                              <span>Affinez avec la recherche ci-dessus.</span>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="instruction"
                    className="block text-[11px] font-bold text-slate-700 mb-1.5"
                  >
                    Instruction / Note de transmission
                  </label>
                  <textarea
                    id="instruction"
                    value={instruction}
                    onChange={(e) => setInstruction(e.target.value)}
                    placeholder="Ex : Pour traitement prioritaire, avis ou retour d'information..."
                    rows={3}
                    className="w-full px-3 py-2 border border-slate-200 bg-slate-50/80 focus:bg-white focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 text-xs outline-none resize-none"
                  />
                </div>

                <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveView('saisie')}
                    className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold transition cursor-pointer"
                  >
                    Retour
                  </button>
                  <button
                    type="submit"
                    disabled={isTransmitting}
                    className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {isTransmitting
                        ? 'Transmission en cours...'
                        : 'Confirmer la transmission'}
                    </span>
                  </button>
                </div>
              </form>
            </div>

            <aside className="bg-white border border-slate-200 p-5 shadow-2xs space-y-4 text-xs">
              <div className="border-b border-slate-200 pb-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                  Récapitulatif du courrier
                </h3>
              </div>

              <div className="space-y-2.5">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Référence / N° d&apos;ordre
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {courrierRef}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Objet
                  </span>
                  <p className="text-slate-700 leading-relaxed">{courrierObjet}</p>
                </div>

                {formData.nom_expediteur && (
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Expéditeur
                    </span>
                    <p className="text-slate-700 font-medium">
                      {formData.nom_expediteur}
                      {formData.structure_expediteur
                        ? ` — ${formData.structure_expediteur}`
                        : ''}
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Circuit prévu
                </span>

                <div className="p-2.5 bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-blue-700 uppercase block">
                    Destinataire principal
                  </span>
                  <span className="text-slate-800 font-semibold">
                    {selectedPrincipalObj
                      ? selectedPrincipalObj.fullLabel
                      : 'Non sélectionné'}
                  </span>
                </div>

                <div className="p-2.5 bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-600 uppercase block">
                    Ampliateurs ({selectedAmpliateursObjs.length})
                  </span>
                  {selectedAmpliateursObjs.length > 0 ? (
                    <ul className="mt-1 max-h-36 overflow-y-auto space-y-1 text-slate-700">
                      {selectedAmpliateursObjs.map((amp) => (
                        <li key={amp.value} className="flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 bg-blue-700 inline-block shrink-0" />
                          <span className="truncate">{amp.label}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-slate-400 italic">Aucune personne en copie</span>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

function ErrorMessage({ error }) {
  if (!error) return null;
  const text = Array.isArray(error) ? error[0] : error;
  return <p className="text-rose-600 text-[10px] mt-1 font-semibold">{text}</p>;
}

function InputField({
  id,
  label,
  type = 'text',
  placeholder,
  name,
  value,
  onChange,
  error,
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[11px] font-bold text-slate-700 mb-1.5"
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        name={name}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="w-full px-3 py-1.5 border border-slate-200 bg-slate-50/80 focus:bg-white focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 text-xs transition outline-none"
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
        className="block text-[11px] font-bold text-slate-700 mb-1.5"
      >
        {label}
      </label>
      <select
        id={id}
        name={name}
        value={value}
        onChange={onChange}
        className="w-full px-3 py-1.5 border border-slate-200 bg-slate-50/80 focus:bg-white focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 text-xs text-slate-800 cursor-pointer transition outline-none"
      >
        <option value="">-- Sélectionner --</option>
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
  icon,
  name,
  checked,
  onChange,
  activeClass = 'peer-checked:bg-blue-700',
}) {
  return (
    <label className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100/80 transition select-none">
      <div className="flex items-center gap-1.5 min-w-0">
        {icon}
        <span className="text-[11px] font-bold text-slate-800 truncate">
          {label}
        </span>
      </div>
      <div className="relative inline-flex items-center cursor-pointer shrink-0">
        <input
          type="checkbox"
          name={name}
          checked={checked}
          onChange={onChange}
          className="sr-only peer"
        />
        <div
          className={`w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer ${activeClass} peer-checked:after:translate-x-4 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:border-slate-300 after:rounded-full after:h-4 after:w-4 after:transition-all`}
        />
      </div>
    </label>
  );
}

export default FormulaireEntrant;
