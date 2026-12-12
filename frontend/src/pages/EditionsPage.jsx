import React, { useState, useMemo } from 'react';
import {
  Archive,
  FolderArchive,
  Search,
  Download,
  Building2,
  Calendar,
  ShieldAlert,
  MapPin,
  Scan,
  RotateCcw,
  FileText,
  Paperclip,
  UserCheck,
  Send,
  MessageSquareText,
  Lock,
  CheckCircle2,
  FolderPlus,
  X
} from 'lucide-react';

// Données de démonstration incluant courriers archivés ET dossiers/fichiers archivés hors courrier
const ARCHIVES_INITIALES = [
  {
    id: 1,
    reference: "COUR-2026-ENT-012",
    categorie: "Courrier",
    type: "Courrier Entrant",
    objet: "Transmission du Rapport d'Audit Financier Annuel & Recommandations",
    resume: "Dossier transmis à la Direction Générale pour arbitrage budgétaire et suivi par la Comptabilité avant archivage définitif.",
    expediteur: "Cabinet Audit & Conseil",
    destinataire: "Direction Générale (DG)",
    service: "Service Comptabilité",
    dateCourrier: "10 Janvier 2026",
    dateArchivage: "14 Janvier 2026",
    archivePar: "Secrétariat Général / Pôle Archives",
    anneeExercice: "2026",
    emplacementPhysique: "Salle Archives A — Armoire 03 / Rayon 02",
    confidentiel: true,
    piecesJointes: [
      { id: 101, nom: "rapport_audit_financier_2025.pdf", taille: "3.4 Mo", url: "#rapport-audit" },
      { id: 102, nom: "plan_actions_correctives.pdf", taille: "890 Ko", url: "#plan-actions" }
    ],
    historiqueEchanges: [
      {
        id: "h1",
        auteur: "Secrétariat Courrier",
        role: "Enregistrement",
        date: "10 Janvier 2026 • 09:15",
        type: "Transmission",
        message: "Courrier entrant enregistré et acheminé vers la Direction Générale avec 2 pièces jointes."
      },
      {
        id: "h2",
        auteur: "Direction Générale (DG)",
        role: "Décision",
        date: "12 Janvier 2026 • 14:40",
        type: "Annotation / Réponse",
        message: "Validation des recommandations prioritaires. À transmettre au Service Comptabilité pour intégration budgétaire."
      }
    ]
  },
  {
    id: 2,
    reference: "HORS-COUR-2026-004",
    categorie: "Hors courrier",
    type: "Dossier hors courrier (CV)",
    objet: "Candidature & CV — Koné Awa (Développeuse Full-Stack)",
    resume: "Dossier déposé directement au service sans rattachement à un courrier entrant ou sortant.",
    expediteur: "Koné Awa (Déposant / Candidat)",
    destinataire: "Ressources Humaines",
    service: "Ressources Humaines",
    dateCourrier: "—",
    dateArchivage: "04 Décembre 2026",
    archivePar: "Pôle Recrutement & Archives",
    anneeExercice: "2026",
    emplacementPhysique: "Classeur Candidatures 2026 — Rayon 02",
    confidentiel: true,
    piecesJointes: [
      { id: 201, nom: "cv_kone_awa_2026.pdf", taille: "640 Ko", url: "#cv-kone" },
      { id: 202, nom: "lettre_motivation_kone.pdf", taille: "310 Ko", url: "#lm-kone" }
    ],
    historiqueEchanges: []
  },
  {
    id: 3,
    reference: "COUR-2026-ENT-008",
    categorie: "Courrier",
    type: "Courrier Entrant",
    objet: "Proposition de Contrat de Maintenance Infrastructures Réseau & Serveurs",
    resume: "Offre de service annuel incluant supervision continue, sauvegardes et interventions garanties.",
    expediteur: "Ivoire Tech Solutions",
    destinataire: "Service Informatique",
    service: "Service Informatique",
    dateCourrier: "02 Février 2026",
    dateArchivage: "05 Février 2026",
    archivePar: "Secrétariat Technique",
    anneeExercice: "2026",
    emplacementPhysique: "Salle Archives A — Armoire 05 / Rayon 01",
    confidentiel: false,
    piecesJointes: [
      { id: 301, nom: "contrat_maintenance_si_2026.pdf", taille: "1.5 Mo", url: "#contrat-si" }
    ],
    historiqueEchanges: [
      {
        id: "h6",
        auteur: "Service Informatique",
        role: "Analyse technique",
        date: "04 Février 2026 • 15:10",
        type: "Réponse",
        message: "Avis technique favorable sur les clauses SLA et la fréquence des sauvegardes."
      }
    ]
  },
  {
    id: 4,
    reference: "HORS-COUR-2025-019",
    categorie: "Hors courrier",
    type: "Pièce / Dossier administratif",
    objet: "Fiche d'inventaire matériel & décharge interne (sans fichier joint)",
    resume: "Dossier archivé sans rattachement à un courrier ni pièce jointe numérique (fiche descriptive seule).",
    expediteur: "Service Comptabilité",
    destinataire: "Service Informatique",
    service: "Service Informatique",
    dateCourrier: "—",
    dateArchivage: "19 Novembre 2025",
    archivePar: "Archiviste Central",
    anneeExercice: "2025",
    emplacementPhysique: "Salle Archives A — Armoire 02 / Rayon 03",
    confidentiel: false,
    piecesJointes: [],
    historiqueEchanges: []
  }
];

const SERVICES_LISTE = [
  "Toutes les directions",
  "Service Informatique",
  "Service Comptabilité",
  "Ressources Humaines"
];

export default function Editions() {
  const [archives, setArchives] = useState(ARCHIVES_INITIALES);
  const [recherche, setRecherche] = useState('');
  const [serviceSelectionne, setServiceSelectionne] = useState('Toutes les directions');
  const [anneeFiltre, setAnneeFiltre] = useState('Toutes');
  const [categorieFiltre, setCategorieFiltre] = useState('Toutes'); // 'Toutes' | 'Courrier' | 'Hors courrier'
  const [dossierActif, setDossierActif] = useState(null);
  const [ongletPanneau, setOngletPanneau] = useState('fiche'); // 'fiche' | 'echanges' | 'tracabilite'

  // Modale légère pour archiver directement un dossier/fichier hors courrier
  const [modaleHorsCourrier, setModaleHorsCourrier] = useState(false);
  const [nouveauDossier, setNouveauDossier] = useState({
    type: "Dossier hors courrier (CV)",
    objet: "",
    expediteur: "",
    service: "Ressources Humaines",
    anneeExercice: "2026",
    emplacementPhysique: "",
    confidentiel: false,
    resume: "",
    nomFichier: ""
  });

  const enteteRepliee = Boolean(dossierActif);

  const selectionnerDossier = (item, onglet = 'fiche') => {
    setDossierActif(item);
    setOngletPanneau(onglet);
  };

  const fermerDossier = () => {
    setDossierActif(null);
  };

  const aDesFiltresActifs =
    recherche.trim() !== '' ||
    serviceSelectionne !== 'Toutes les directions' ||
    anneeFiltre !== 'Toutes' ||
    categorieFiltre !== 'Toutes';

  const reinitialiserFiltres = () => {
    setRecherche('');
    setServiceSelectionne('Toutes les directions');
    setAnneeFiltre('Toutes');
    setCategorieFiltre('Toutes');
  };

  const archivesFiltrees = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return archives.filter((item) => {
      const matchRecherche =
        !q ||
        item.objet.toLowerCase().includes(q) ||
        item.reference.toLowerCase().includes(q) ||
        item.expediteur.toLowerCase().includes(q) ||
        item.destinataire.toLowerCase().includes(q) ||
        item.emplacementPhysique.toLowerCase().includes(q);

      const matchService =
        serviceSelectionne === 'Toutes les directions' ||
        item.service === serviceSelectionne;

      const matchAnnee =
        anneeFiltre === 'Toutes' || item.anneeExercice === anneeFiltre;

      const matchCategorie =
        categorieFiltre === 'Toutes' || item.categorie === categorieFiltre;

      return matchRecherche && matchService && matchAnnee && matchCategorie;
    });
  }, [archives, recherche, serviceSelectionne, anneeFiltre, categorieFiltre]);

  const LancerNumerisation = () => {
    alert("Ouverture du module de numérisation de documents...");
  };

  const handleArchiverHorsCourrier = (e) => {
    e.preventDefault();
    if (!nouveauDossier.objet.trim()) return;

    const pieces = nouveauDossier.nomFichier.trim()
      ? [
          {
            id: Date.now(),
            nom: nouveauDossier.nomFichier.trim(),
            taille: "Fichier joint",
            url: "#fichier-archive"
          }
        ]
      : [];

    const creation = {
      id: Date.now(),
      reference: `HORS-COUR-${nouveauDossier.anneeExercice}-${String(archives.length + 1).padStart(3, '0')}`,
      categorie: "Hors courrier",
      type: nouveauDossier.type,
      objet: nouveauDossier.objet.trim(),
      resume:
        nouveauDossier.resume.trim() ||
        "Dossier archivé directement sans rattachement à un courrier.",
      expediteur: nouveauDossier.expediteur.trim() || "Dépôt direct / Service",
      destinataire: nouveauDossier.service,
      service: nouveauDossier.service,
      dateCourrier: "—",
      dateArchivage: new Date().toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      }),
      archivePar: "Service d'Archivage",
      anneeExercice: nouveauDossier.anneeExercice,
      emplacementPhysique:
        nouveauDossier.emplacementPhysique.trim() || "Classement numérique — Service d'affectation",
      confidentiel: nouveauDossier.confidentiel,
      piecesJointes: pieces,
      historiqueEchanges: []
    };

    setArchives((prev) => [creation, ...prev]);
    setDossierActif(creation);
    setOngletPanneau('fiche');
    setModaleHorsCourrier(false);
    setNouveauDossier({
      type: "Dossier hors courrier (CV)",
      objet: "",
      expediteur: "",
      service: "Ressources Humaines",
      anneeExercice: "2026",
      emplacementPhysique: "",
      confidentiel: false,
      resume: "",
      nomFichier: ""
    });
  };

  return (
    <div className="w-full h-full bg-slate-50 border border-slate-200 rounded-2xl flex flex-col overflow-hidden font-sans text-slate-800 shadow-sm">

      {/* 1. EN-TÊTE INSTITUTIONNEL & 2. BARRE DE FILTRES (masqués dès qu'un dossier est ouvert) */}
      {!enteteRepliee && (
        <>
          <header className="px-5 py-4 bg-white border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <Archive size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-700">
                    Gouvernance &amp; Archivage Documentaire
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-medium">
                    <Lock size={10} /> Lecture seule
                  </span>
                </div>
                <h2 className="text-base font-bold text-slate-900 tracking-tight">
                  Archives des Courriers &amp; Dossiers par Service
                </h2>
                <p className="text-xs text-slate-500">
                  Courriers archivés et dossiers hors courrier (CV, pièces, dossiers) classés par département.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-stretch md:self-auto justify-between md:justify-end">
              <div className="flex items-center gap-2 bg-slate-100 px-3.5 py-2 rounded-xl border border-slate-200">
                <FolderArchive size={15} className="text-blue-600" />
                <span className="text-xs font-semibold text-slate-800">
                  {archivesFiltrees.length}{' '}
                  <span className="text-slate-500 font-normal">
                    {archivesFiltrees.length > 1 ? 'archives' : 'archive'}
                  </span>
                </span>
              </div>

              <button
                type="button"
                onClick={() => setModaleHorsCourrier(true)}
                className="flex items-center gap-2 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-semibold text-xs rounded-xl transition cursor-pointer"
              >
                <FolderPlus size={15} />
                <span>Archiver hors courrier</span>
              </button>

              <button
                type="button"
                onClick={LancerNumerisation}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs transition active:scale-[0.98] cursor-pointer"
              >
                <Scan size={15} className="text-white" />
                <span>Numérisation</span>
              </button>
            </div>
          </header>

          <section className="px-5 py-3.5 bg-white/90 border-b border-slate-200 shrink-0">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs">
              <div className="relative md:col-span-4">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Rechercher référence, objet, déposant, service..."
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  className="w-full bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200 rounded-xl pl-10 pr-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  aria-label="Filtrer par service"
                  value={serviceSelectionne}
                  onChange={(e) => setServiceSelectionne(e.target.value)}
                  className="w-full bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 outline-none cursor-pointer focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                >
                  {SERVICES_LISTE.map((srv) => (
                    <option key={srv} value={srv}>{srv}</option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  aria-label="Filtrer par origine"
                  value={categorieFiltre}
                  onChange={(e) => setCategorieFiltre(e.target.value)}
                  className="w-full bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 outline-none cursor-pointer focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                >
                  <option value="Toutes">Tous types</option>
                  <option value="Courrier">Courriers</option>
                  <option value="Hors courrier">Hors courrier (CV...)</option>
                </select>
              </div>

              <div className={aDesFiltresActifs ? 'md:col-span-2' : 'md:col-span-3'}>
                <select
                  aria-label="Filtrer par année"
                  value={anneeFiltre}
                  onChange={(e) => setAnneeFiltre(e.target.value)}
                  className="w-full bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 outline-none cursor-pointer focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                >
                  <option value="Toutes">Toutes les années</option>
                  <option value="2026">Exercice 2026</option>
                  <option value="2025">Exercice 2025</option>
                  <option value="2024">Exercice 2024</option>
                </select>
              </div>

              {aDesFiltresActifs && (
                <div className="md:col-span-1 flex">
                  <button
                    type="button"
                    onClick={reinitialiserFiltres}
                    title="Réinitialiser les filtres"
                    className="w-full flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-200/70 text-slate-600 font-medium transition cursor-pointer"
                  >
                    <RotateCcw size={13} />
                    <span className="md:hidden">Réinitialiser</span>
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* 3. ZONE PRINCIPALE : LISTE À GAUCHE + PANNEAU DÉTAIL BLEU À DROITE */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">

        {/* Colonne gauche : Liste des archives */}
        <main
          className={`flex-1 overflow-y-auto p-5 transition-all ${
            dossierActif
              ? 'lg:w-5/12 xl:w-5/12 border-b lg:border-b-0 lg:border-r border-slate-200'
              : 'w-full'
          }`}
        >
          {archivesFiltrees.length > 0 ? (
            <div className="space-y-3">
              {archivesFiltrees.map((item) => {
                const estSelectionne = dossierActif?.id === item.id;
                const estHorsCourrier = item.categorie === "Hors courrier";

                return (
                  <article
                    key={item.id}
                    onClick={() => selectionnerDossier(item, 'fiche')}
                    className={`group rounded-2xl p-4 border transition-all cursor-pointer ${
                      estSelectionne
                        ? 'bg-blue-50/70 border-blue-600 border-l-4 border-l-blue-600 ring-2 ring-blue-600/15 shadow-md'
                        : 'bg-slate-100/90 hover:bg-white border-slate-200 border-l-4 border-l-slate-400 hover:border-blue-400 hover:border-l-blue-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-sm'
                    }`}
                  >
                    <div className="space-y-2">
                      {/* Badges : référence en fond bleu, service, nature */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 bg-blue-600 text-white text-[10px] font-mono font-semibold rounded-md shadow-2xs">
                          {item.reference}
                        </span>

                        <span className="px-2.5 py-0.5 bg-white text-slate-700 border border-slate-200/80 text-[11px] font-medium rounded-md inline-flex items-center gap-1.5">
                          <Building2 size={12} className="text-slate-500" />
                          {item.service}
                        </span>

                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            estHorsCourrier
                              ? 'bg-sky-100 text-sky-900 border border-sky-200'
                              : 'text-slate-500 font-medium'
                          }`}
                        >
                          {estHorsCourrier ? item.type : `• ${item.type}`}
                        </span>

                        {item.confidentiel && (
                          <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200/80 text-[10px] font-semibold rounded-md inline-flex items-center gap-1">
                            <ShieldAlert size={11} />
                            Confidentiel
                          </span>
                        )}
                      </div>

                      {/* Intitulé / Objet */}
                      <h3 className="text-sm font-bold text-slate-900 leading-snug">
                        {estHorsCourrier ? 'Dossier : ' : 'Objet : '}
                        {item.objet}
                      </h3>

                      {/* Origine / Affectation */}
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Send size={12} className="text-slate-400" />
                          <span>
                            {estHorsCourrier ? 'Déposant / Source' : 'Expéditeur'} :{' '}
                            <strong className="font-medium text-slate-800">{item.expediteur}</strong>
                          </span>
                        </span>

                        <span className="inline-flex items-center gap-1.5">
                          <UserCheck size={13} className="text-blue-600" />
                          <span>
                            Affectation :{' '}
                            <strong className="font-medium text-slate-800">{item.destinataire}</strong>
                          </span>
                        </span>
                      </div>

                      {/* Indicateurs cliquables */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500 pt-0.5">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar size={13} className="text-slate-400" />
                          Archivé le <strong className="font-medium text-slate-700">{item.dateArchivage}</strong>
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectionnerDossier(item, 'fiche');
                          }}
                          className="inline-flex items-center gap-1 hover:text-blue-700 font-medium cursor-pointer"
                        >
                          <Paperclip size={13} className="text-blue-600" />
                          {item.piecesJointes.length > 0
                            ? `${item.piecesJointes.length} pièce(s)`
                            : 'Sans pièce jointe'}
                        </button>

                        {!estHorsCourrier && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              selectionnerDossier(item, 'echanges');
                            }}
                            className="inline-flex items-center gap-1 hover:text-blue-700 font-medium cursor-pointer"
                          >
                            <MessageSquareText size={13} className="text-blue-600" />
                            {item.historiqueEchanges.length > 0
                              ? `${item.historiqueEchanges.length} échange(s)`
                              : '0 échange'}
                          </button>
                        )}

                        <span className="inline-flex items-center gap-1.5">
                          <MapPin size={13} className="text-slate-400 shrink-0" />
                          <span className="truncate">{item.emplacementPhysique}</span>
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center p-8 text-center bg-white rounded-2xl border border-dashed border-slate-300">
              <Archive size={24} className="text-slate-400 mb-2" />
              <p className="text-sm font-bold text-slate-800">Aucune archive trouvée</p>
              <p className="text-xs text-slate-500 mt-1">
                Ajustez vos critères de recherche, le service, la nature ou l&apos;année.
              </p>
              {aDesFiltresActifs && (
                <button
                  type="button"
                  onClick={reinitialiserFiltres}
                  className="mt-4 px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              )}
            </div>
          )}
        </main>

        {/* Colonne droite : Panneau latéral bleu affiché dès qu'on clique sur un dossier */}
        {dossierActif && (
          <aside className="w-full lg:w-7/12 xl:w-7/12 bg-blue-50/60 overflow-y-auto p-6 space-y-5 shrink-0">
            {/* En-tête bleu du panneau latéral */}
            <div className="bg-blue-600 text-white rounded-2xl p-4 shadow-sm flex justify-between items-start gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-blue-800/90 text-blue-50 text-[10px] font-mono font-bold">
                    {dossierActif.reference}
                  </span>
                  <span className="text-xs font-medium text-blue-100">
                    {dossierActif.type} • {dossierActif.service}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-white text-[10px] font-semibold">
                    <CheckCircle2 size={11} /> Archivé
                  </span>
                </div>
                <h3 className="text-base font-bold text-white leading-snug">
                  {dossierActif.categorie === "Hors courrier" ? 'Dossier : ' : 'Objet : '}
                  {dossierActif.objet}
                </h3>
              </div>

              <button
                type="button"
                onClick={fermerDossier}
                aria-label="Fermer et réafficher l'en-tête"
                title="Fermer et réafficher l'en-tête"
                className="p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-blue-700 transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Onglets du panneau */}
            <div className="flex flex-wrap gap-1.5 bg-blue-100/80 p-1 rounded-xl text-xs font-semibold border border-blue-200/70">
              <button
                type="button"
                onClick={() => setOngletPanneau('fiche')}
                className={`flex-1 min-w-[110px] py-2 px-2.5 rounded-lg transition cursor-pointer ${
                  ongletPanneau === 'fiche'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-blue-900/75 hover:text-blue-950'
                }`}
              >
                Fiche &amp; Pièces ({dossierActif.piecesJointes.length})
              </button>

              <button
                type="button"
                onClick={() => setOngletPanneau('echanges')}
                className={`flex-1 min-w-[110px] py-2 px-2.5 rounded-lg transition cursor-pointer ${
                  ongletPanneau === 'echanges'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-blue-900/75 hover:text-blue-950'
                }`}
              >
                Échanges ({dossierActif.historiqueEchanges.length})
              </button>

              <button
                type="button"
                onClick={() => setOngletPanneau('tracabilite')}
                className={`flex-1 min-w-[110px] py-2 px-2.5 rounded-lg transition cursor-pointer ${
                  ongletPanneau === 'tracabilite'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-blue-900/75 hover:text-blue-950'
                }`}
              >
                Traçabilité
              </button>
            </div>

            {/* ONGLET 1 : FICHE DU DOSSIER / COURRIER & PIÈCES JOINTES */}
            {ongletPanneau === 'fiche' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-4 rounded-xl border border-blue-200/70 shadow-2xs">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wider mb-0.5">
                      {dossierActif.categorie === "Hors courrier"
                        ? 'Déposant / Candidat / Source'
                        : 'Expéditeur'}
                    </span>
                    <span className="font-semibold text-slate-800">{dossierActif.expediteur}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wider mb-0.5">
                      Service / Destinataire
                    </span>
                    <span className="font-semibold text-slate-800">{dossierActif.destinataire}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wider mb-0.5">
                      Rattachement courrier
                    </span>
                    <span className="font-semibold text-slate-800">
                      {dossierActif.categorie === "Hors courrier"
                        ? 'Aucun courrier lié (dossier autonome)'
                        : `Courrier du ${dossierActif.dateCourrier}`}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wider mb-0.5">
                      Exercice de référence
                    </span>
                    <span className="font-semibold text-slate-800">{dossierActif.anneeExercice}</span>
                  </div>
                </div>

                {dossierActif.resume && (
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase tracking-wider mb-1">
                      Description &amp; contexte
                    </span>
                    <p className="p-3 rounded-xl bg-white border border-blue-200/70 text-slate-700 leading-relaxed">
                      {dossierActif.resume}
                    </p>
                  </div>
                )}

                <div>
                  <span className="text-slate-500 block text-[10px] uppercase tracking-wider mb-1.5">
                    Fichiers / Pièces jointes ({dossierActif.piecesJointes.length})
                  </span>

                  {dossierActif.piecesJointes.length > 0 ? (
                    <div className="space-y-2">
                      {dossierActif.piecesJointes.map((pj) => (
                        <div
                          key={pj.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl border border-blue-200/70 bg-white"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText size={16} className="text-blue-600 shrink-0" />
                            <div className="truncate">
                              <p className="font-semibold text-slate-800 truncate">{pj.nom}</p>
                              <p className="text-[11px] text-slate-400">{pj.taille}</p>
                            </div>
                          </div>

                          <a
                            href={pj.url}
                            onClick={(e) => {
                              e.preventDefault();
                              alert(`Ouverture / téléchargement de ${pj.nom}`);
                            }}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition"
                          >
                            <Download size={13} className="text-white" />
                            <span>Télécharger</span>
                          </a>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="p-3 rounded-xl bg-white border border-dashed border-blue-200 text-slate-500 italic">
                      Aucune pièce jointe associée à cette archive (fiche descriptive seule).
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* ONGLET 2 : FIL DES RÉPONSES & ÉCHANGES */}
            {ongletPanneau === 'echanges' && (
              <div className="space-y-3 text-xs">
                {dossierActif.historiqueEchanges.length > 0 ? (
                  dossierActif.historiqueEchanges.map((evt) => (
                    <div
                      key={evt.id}
                      className="p-3.5 rounded-xl border border-blue-200/70 bg-white space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{evt.auteur}</span>
                          <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] font-medium text-blue-800">
                            {evt.type}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">{evt.date}</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">{evt.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="p-4 rounded-xl bg-white border border-dashed border-blue-200 text-slate-500 italic text-center">
                    {dossierActif.categorie === "Hors courrier"
                      ? "Dossier hors courrier : aucun fil de correspondance rattaché."
                      : "Aucun échange, réponse ou annotation complémentaire enregistré."}
                  </p>
                )}
              </div>
            )}

            {/* ONGLET 3 : TRAÇABILITÉ D'ARCHIVAGE & CLASSEMENT PHYSIQUE */}
            {ongletPanneau === 'tracabilite' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-4 rounded-xl border border-blue-200/70">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wider mb-0.5">
                      Date d&apos;archivage
                    </span>
                    <span className="font-semibold text-slate-800">{dossierActif.dateArchivage}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wider mb-0.5">
                      Archivé par / Service
                    </span>
                    <span className="font-semibold text-slate-800">{dossierActif.archivePar}</span>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wider mb-1">
                      Localisation physique / Cote de classement
                    </span>
                    <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex items-center gap-2.5 text-slate-900 font-semibold">
                      <MapPin size={15} className="text-blue-600 shrink-0" />
                      <span>{dossierActif.emplacementPhysique}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* 4. MODALE D'ARCHIVAGE DIRECT D'UN DOSSIER / FICHIER HORS COURRIER (EX. CV) */}
      {modaleHorsCourrier && (
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
          onClick={() => setModaleHorsCourrier(false)}
        >
          <form
            onSubmit={handleArchiverHorsCourrier}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex justify-between items-start border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-600">
                  Archivage autonome
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  Archiver un dossier ou fichier hors courrier
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModaleHorsCourrier(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Type de dossier
                </label>
                <select
                  value={nouveauDossier.type}
                  onChange={(e) =>
                    setNouveauDossier((prev) => ({ ...prev, type: e.target.value }))
                  }
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-600"
                >
                  <option value="Dossier hors courrier (CV)">Dossier hors courrier (CV)</option>
                  <option value="Pièce / Dossier administratif">Pièce / Dossier administratif</option>
                  <option value="Dossier interne de service">Dossier interne de service</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Service d&apos;affectation
                </label>
                <select
                  value={nouveauDossier.service}
                  onChange={(e) =>
                    setNouveauDossier((prev) => ({ ...prev, service: e.target.value }))
                  }
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-600"
                >
                  {SERVICES_LISTE.filter((s) => s !== "Toutes les directions").map((srv) => (
                    <option key={srv} value={srv}>{srv}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Intitulé / Objet du dossier *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex. CV & dossier candidature — Koné Awa"
                  value={nouveauDossier.objet}
                  onChange={(e) =>
                    setNouveauDossier((prev) => ({ ...prev, objet: e.target.value }))
                  }
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Déposant / Candidat / Source
                </label>
                <input
                  type="text"
                  placeholder="Ex. Koné Awa"
                  value={nouveauDossier.expediteur}
                  onChange={(e) =>
                    setNouveauDossier((prev) => ({ ...prev, expediteur: e.target.value }))
                  }
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nom du fichier (facultatif)
                </label>
                <input
                  type="text"
                  placeholder="Ex. cv_kone_awa.pdf"
                  value={nouveauDossier.nomFichier}
                  onChange={(e) =>
                    setNouveauDossier((prev) => ({ ...prev, nomFichier: e.target.value }))
                  }
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Emplacement physique / Cote (facultatif)
                </label>
                <input
                  type="text"
                  placeholder="Ex. Classeur RH — Rayon 1"
                  value={nouveauDossier.emplacementPhysique}
                  onChange={(e) =>
                    setNouveauDossier((prev) => ({
                      ...prev,
                      emplacementPhysique: e.target.value
                    }))
                  }
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={nouveauDossier.confidentiel}
                    onChange={(e) =>
                      setNouveauDossier((prev) => ({
                        ...prev,
                        confidentiel: e.target.checked
                      }))
                    }
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Marquer comme confidentiel</span>
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModaleHorsCourrier(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-xs cursor-pointer"
              >
                Enregistrer dans les archives
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}