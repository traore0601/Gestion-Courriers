from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from drf_dynamic_fields import DynamicFieldsMixin
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import (
    Societe,
    Personnel,
    TypeStructure,
    Structure,
    CourrierSortant,
    CourrierEntrant,
    CourrierInterne,
    PlanningTravaux,
    DocumentFinal,
    PieceJointe,
    Ampliateur,
    Profil,
    Utilisateur,
    PageMenu,
    Permission,
    Notification,
)


LIEN_PAR_ROLE = {
    'SECRETAIRE': '/liste-courrier-entrant',
    'SERVICE': '/boite-reception',
    'DG': '/direction-generale/courriers-recus',
    'ADMIN': '/dashboard-admin',
}


def get_photo_url(user, request=None):
    """Construit l'URL absolue de la photo de profil de l'utilisateur (via Personnel)."""
    if not user.personnel or not user.personnel.photo:
        return None
    url = user.personnel.photo.url
    if not url.startswith('/media/'):
        url = f"/media/{url.lstrip('/')}"
    if request is not None:
        return request.build_absolute_uri(url)
    return f"http://127.0.0.1:8000{url}"


def _lien_pour(utilisateur):
    """Retourne la page d'atterrissage d'une notification selon le rôle."""
    role = utilisateur.profil.role if utilisateur.profil_id else None
    return LIEN_PAR_ROLE.get(role, '/dashboard')


def _nom_utilisateur(utilisateur):
    """Nom lisible d'un utilisateur (personnel lié, sinon nom/username)."""
    if not utilisateur:
        return "Le secrétariat"
    if utilisateur.personnel_id:
        return utilisateur.personnel.nom_prenom
    return f"{utilisateur.first_name} {utilisateur.last_name}".strip() or utilisateur.username


def _creer_notification_utilisateur(utilisateur, type_notif, titre, message, **fk_kwargs):
    """Crée une notification pour un Utilisateur donné (lien automatique selon son rôle)."""
    if not utilisateur:
        return None
    lien = fk_kwargs.pop('lien', None) or _lien_pour(utilisateur)
    return Notification.objects.create(
        destinataire=utilisateur,
        type_notification=type_notif,
        titre=titre,
        message=message,
        lien=lien,
        **fk_kwargs,
    )


def _notifier_par_personnel_id(personnel_id, type_notif, titre, message, **fk_kwargs):
    """Notifie les utilisateurs rattachés à personnel_id. Retourne False si aucun compte."""
    if not personnel_id:
        return False
    utilisateurs = list(
        Utilisateur.objects.filter(personnel_id=personnel_id).select_related('profil')
    )
    if not utilisateurs:
        return False
    for u in utilisateurs:
        _creer_notification_utilisateur(u, type_notif, titre, message, **dict(fk_kwargs))
    return True


def marquer_courrier_entrant_lu(courrier_id, utilisateur):
    """
    Marque un courrier entrant comme lu par son destinataire principal.

    - Seul l'utilisateur rattaché au Personnel destinataire principal
      déclenche la lecture (les ampliateurs ne bloquent pas la modification).
    - Idempotent : la première lecture est conservée.
    - Notifie le créateur (secrétaire) à la première lecture.

    Retourne (courrier, a_ete_marque, raison) ; raison explique un refus.
    """
    with transaction.atomic():
        # Pas de select_related ici : sur PostgreSQL, « SELECT ... FOR UPDATE »
        # est refusé sur une jointure vers une clé étrangère nullable
        # (personnel, cree_par), ce qui provoquait une erreur 500.
        courrier = CourrierEntrant.objects.select_for_update().get(pk=courrier_id)

        if courrier.est_lu:
            return courrier, False, "deja_lu"

        if utilisateur is None or utilisateur.personnel_id is None:
            return courrier, False, "compte_sans_personnel"

        if courrier.personnel_id != utilisateur.personnel_id:
            return courrier, False, "pas_destinataire_principal"

        courrier.est_lu = True
        courrier.date_lecture = timezone.now()
        courrier.save(update_fields=['est_lu', 'date_lecture', 'date_modification'])

        createur = courrier.cree_par
        if createur and createur.pk != utilisateur.pk:
            _creer_notification_utilisateur(
                createur,
                Notification.Type.INFO,
                "Courrier lu par le destinataire",
                f"{_nom_utilisateur(utilisateur)} a ouvert le courrier « {courrier.objet} » "
                f"(réf. {courrier.reference}). Il ne peut plus être modifié.",
                courrier_entrant=courrier,
            )

    return courrier, True, None


# --- SERIALIZERS DE BASE ---

class SocieteSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    class Meta:
        model = Societe
        fields = '__all__'


class PersonnelSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    nom_complet = serializers.CharField(source='nom_prenom', read_only=True)

    class Meta:
        model = Personnel
        fields = '__all__'


class TypeStructureSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    class Meta:
        model = TypeStructure
        fields = '__all__'


class StructureSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    responsable_detail = PersonnelSerializer(source='responsable', read_only=True)

    class Meta:
        model = Structure
        fields = '__all__'


class PieceJointeSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    url_complete = serializers.SerializerMethodField()

    class Meta:
        model = PieceJointe
        fields = "__all__"

    def get_url_complete(self, obj):
        if obj.repertoire_pj:
            url = obj.repertoire_pj.url
            if not url.startswith('/media/'):
                url = f"/media/{url.lstrip('/')}"
            request = self.context.get('request')
            if request is not None:
                return request.build_absolute_uri(url)
            return f"http://127.0.0.1:8000{url}"
        return ""


class DocumentFinalSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    url_complete = serializers.SerializerMethodField()

    class Meta:
        model = DocumentFinal
        fields = "__all__"

    def get_url_complete(self, obj):
        if obj.repertoire_document:
            url = obj.repertoire_document.url
            if not url.startswith('/media/'):
                url = f"/media/{url.lstrip('/')}"
            request = self.context.get('request')
            if request is not None:
                return request.build_absolute_uri(url)
            return f"http://127.0.0.1:8000{url}"
        return ""


class AmpliateurSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    personnel_detail = PersonnelSerializer(source='personnel', read_only=True)

    class Meta:
        model = Ampliateur
        fields = '__all__'


# --- SERIALIZERS COURRIERS ---

class CourrierEntrantSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    pieces_jointes = PieceJointeSerializer(many=True, read_only=True)
    documents_finaux = DocumentFinalSerializer(many=True, read_only=True)

    personnel_detail = PersonnelSerializer(source='personnel', read_only=True)
    ampliateurs_details = AmpliateurSerializer(source='ampliateurs', many=True, read_only=True)

    ampliateurs_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False
    )

    deja_lu = serializers.SerializerMethodField()

    class Meta:
        model = CourrierEntrant
        fields = "__all__"
        # est_lu / date_lecture ne sont modifiables QUE via l'action
        # POST /api/courriers-entrants/<id>/marquer-lu/ (destinataire principal).
        # Empêche la secrétaire de « dé-lire » un courrier en renvoyant
        # une ancienne version de la fiche.
        read_only_fields = ['cree_par', 'date_transmission', 'est_lu', 'date_lecture']

    def get_deja_lu(self, obj):
        if (
            getattr(obj, 'est_lu', False)
            or getattr(obj, 'date_lecture', None)
            or getattr(obj, 'est_reaffecte', False)
        ):
            return True
        return obj.statut in (
            CourrierEntrant.Statut.EN_COURS,
            CourrierEntrant.Statut.TRAITE,
            CourrierEntrant.Statut.ARCHIVE,
        )

    def _acteur(self):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        return user if user and user.is_authenticated else None

    def validate(self, attrs):
        inst = self.instance
        est_transmis = attrs.get('est_transmis', getattr(inst, 'est_transmis', False))
        personnel = attrs.get('personnel', getattr(inst, 'personnel', None))
        if est_transmis and not personnel:
            raise serializers.ValidationError(
                {'personnel': ["Un destinataire principal est obligatoire pour transmettre."]}
            )
        return attrs

    def _notifier_transmission(self, courrier, ampliateurs_ids, acteur, notifier_principal=True):
        urgent = courrier.priorite in ('urgente', 'tres_urgente')
        prefixe = "[URGENT] " if urgent else ""
        emetteur = _nom_utilisateur(acteur)
        non_joints = []
        noms_ok = []

        if notifier_principal and courrier.personnel_id:
            message = (
                f"{emetteur} vous a transmis le courrier « {courrier.objet} » "
                f"(réf. {courrier.reference})."
            )
            if courrier.instruction:
                message += f" Instruction : {courrier.instruction}"
            ok = _notifier_par_personnel_id(
                courrier.personnel_id,
                Notification.Type.INFO,
                f"{prefixe}Nouveau courrier à traiter",
                message,
                courrier_entrant=courrier,
            )
            (noms_ok if ok else non_joints).append(courrier.personnel.nom_prenom)

        for pid in set(ampliateurs_ids) - {courrier.personnel_id}:
            ok = _notifier_par_personnel_id(
                pid,
                Notification.Type.INFO,
                f"{prefixe}Courrier reçu en copie (ampliation)",
                f"Le courrier « {courrier.objet} » (réf. {courrier.reference}) "
                f"vous a été transmis en ampliation par {emetteur}.",
                courrier_entrant=courrier,
            )
            nom = Personnel.objects.filter(pk=pid).values_list('nom_prenom', flat=True).first()
            (noms_ok if ok else non_joints).append(nom or f"#{pid}")

        secretaire = acteur or courrier.cree_par
        if secretaire:
            if noms_ok:
                _creer_notification_utilisateur(
                    secretaire,
                    Notification.Type.SUCCESS,
                    "Courrier transmis",
                    f"Le courrier « {courrier.objet} » (réf. {courrier.reference}) "
                    f"a bien été notifié à : {', '.join(noms_ok)}.",
                    courrier_entrant=courrier,
                )
            if non_joints:
                _creer_notification_utilisateur(
                    secretaire,
                    Notification.Type.WARNING,
                    "Destinataire non joignable",
                    f"Aucun compte utilisateur lié à : {', '.join(non_joints)}. "
                    f"Il/elle n'a pas été notifié(e) pour le courrier réf. {courrier.reference}.",
                    courrier_entrant=courrier,
                )

    def _notifier_suivi_statut(self, courrier, acteur):
        createur = courrier.cree_par
        if not createur or (acteur and createur.pk == acteur.pk):
            return
        termine = courrier.statut == CourrierEntrant.Statut.TRAITE
        _creer_notification_utilisateur(
            createur,
            Notification.Type.SUCCESS if termine else Notification.Type.INFO,
            "Courrier traité" if termine else "Avancement du courrier",
            f"{_nom_utilisateur(acteur)} a passé le courrier « {courrier.objet} » "
            f"(réf. {courrier.reference}) au statut « {courrier.get_statut_display()} ».",
            courrier_entrant=courrier,
        )

    def create(self, validated_data):
        ampliateurs_ids = list(dict.fromkeys(validated_data.pop('ampliateurs_ids', [])))
        acteur = self._acteur()
        if acteur:
            validated_data['cree_par'] = acteur

        with transaction.atomic():
            if validated_data.get('est_transmis'):
                validated_data['date_transmission'] = timezone.now()
            courrier = CourrierEntrant.objects.create(**validated_data)
            Ampliateur.objects.bulk_create([
                Ampliateur(courrier_entrant=courrier, personnel_id=pid)
                for pid in ampliateurs_ids
            ])
            if courrier.est_transmis:
                self._notifier_transmission(courrier, ampliateurs_ids, acteur)
        return courrier

    def update(self, instance, validated_data):
        # Un ampliateur (simple copie) ne peut que consulter : aucune modification.
        acteur_courant = self._acteur()
        if (
            acteur_courant
            and acteur_courant.personnel_id
            and acteur_courant.personnel_id != instance.personnel_id
            and Ampliateur.objects.filter(
                courrier_entrant=instance, personnel_id=acteur_courant.personnel_id
            ).exists()
        ):
            raise serializers.ValidationError({
                'detail': [
                    "Vous avez reçu ce courrier en copie : consultation uniquement."
                ]
            })

        champs_fiche = {
            'numero_ordre', 'reference', 'reference_doc', 'objet',
            'type_courrier', 'nature_courrier', 'mode_d_arrivee', 'priorite',
            'nom_expediteur', 'fonction_expediteur', 'structure_expediteur',
            'ville_expediteur', 'pays_expediteur', 'signataire',
            'structure_signataire', 'date', 'date_reception',
            'debut_travaux', 'fin_travaux', 'droit_de_reponse',
            'date_reponse', 'delai_de_reponse', 'confidentialite',
            'instruction', 'societe', 'courrier_sortant',
        }
        if instance.est_transmis and self.get_deja_lu(instance):
            if any(champ in validated_data for champ in champs_fiche):
                raise serializers.ValidationError({
                    'detail': [
                        "Ce courrier a déjà été lu ou réaffecté et ne peut plus être modifié."
                    ]
                })

        ampliateurs_ids = validated_data.pop('ampliateurs_ids', None)
        acteur = self._acteur()

        ancien_transmis = instance.est_transmis
        ancien_personnel_id = instance.personnel_id
        ancien_statut = instance.statut
        anciens_amp = set(
            Ampliateur.objects.filter(courrier_entrant=instance)
            .values_list('personnel_id', flat=True)
        )

        with transaction.atomic():
            instance = super().update(instance, validated_data)

            if ampliateurs_ids is not None:
                ids = list(dict.fromkeys(ampliateurs_ids))
                Ampliateur.objects.filter(courrier_entrant=instance).delete()
                Ampliateur.objects.bulk_create([
                    Ampliateur(courrier_entrant=instance, personnel_id=pid) for pid in ids
                ])

            actuels = set(
                Ampliateur.objects.filter(courrier_entrant=instance)
                .values_list('personnel_id', flat=True)
            )

            if instance.est_transmis and not ancien_transmis:
                instance.date_transmission = timezone.now()
                instance.save(update_fields=['date_transmission'])
                self._notifier_transmission(instance, actuels, acteur)

            elif instance.est_transmis:
                personnel_change = instance.personnel_id != ancien_personnel_id
                nouveaux = actuels - anciens_amp
                if personnel_change or nouveaux:
                    self._notifier_transmission(
                        instance, nouveaux, acteur, notifier_principal=personnel_change
                    )
                if instance.statut != ancien_statut:
                    self._notifier_suivi_statut(instance, acteur)

        return instance


class CourrierInterneSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    pieces_jointes = PieceJointeSerializer(many=True, read_only=True)
    personnel_detail = PersonnelSerializer(source='personnel', read_only=True)
    type_courrier_display = serializers.CharField(source='get_type_courrier_display', read_only=True)

    class Meta:
        model = CourrierInterne
        fields = "__all__"

    def _notifier_courrier_interne(self, courrier, titre, message):
        notifie = _notifier_par_personnel_id(
            courrier.personnel_id,
            Notification.Type.INFO,
            titre,
            message,
            courrier_interne=courrier,
        )
        if notifie:
            return

        service = (courrier.destinataire_service or '').strip()
        destinataires = Utilisateur.objects.filter(
            personnel__structure__nom_structure__icontains=service
        ) if service else Utilisateur.objects.none()

        if not destinataires.exists():
            destinataires = Utilisateur.objects.filter(
                profil__role__in=['SERVICE', 'DG', 'ADMIN', 'SECRETAIRE']
            )

        request = self.context.get('request')
        auteur_id = request.user.id if request and request.user.is_authenticated else None

        for u in destinataires.distinct():
            if auteur_id and u.id == auteur_id:
                continue
            _creer_notification_utilisateur(
                u,
                Notification.Type.INFO,
                titre,
                message,
                courrier_interne=courrier,
            )

    def create(self, validated_data):
        courrier = CourrierInterne.objects.create(**validated_data)
        self._notifier_courrier_interne(
            courrier,
            "Nouveau courrier interne",
            f"Le courrier interne « {courrier.objet} » (réf. {courrier.reference}) a été émis pour {courrier.destinataire_service or 'les services'}.",
        )
        return courrier


class CourrierSortantSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    pieces_jointes = PieceJointeSerializer(many=True, read_only=True)
    documents_finaux = DocumentFinalSerializer(many=True, read_only=True)
    personnel_detail = PersonnelSerializer(source='personnel', read_only=True)

    class Meta:
        model = CourrierSortant
        fields = "__all__"

    def _notifier_courrier_sortant(self, courrier, titre, message):
        if courrier.personnel_id:
            _notifier_par_personnel_id(
                courrier.personnel_id,
                Notification.Type.INFO,
                titre,
                message,
                courrier_sortant=courrier,
            )
            return

        service = (courrier.structure_signataire or '').strip()
        destinataires = Utilisateur.objects.filter(
            personnel__structure__nom_structure__icontains=service
        ) if service else Utilisateur.objects.none()

        if not destinataires.exists():
            destinataires = Utilisateur.objects.filter(
                profil__role__in=['DG', 'ADMIN', 'SECRETAIRE']
            )

        for u in destinataires.distinct():
            _creer_notification_utilisateur(
                u,
                Notification.Type.INFO,
                titre,
                message,
                courrier_sortant=courrier,
            )

    def create(self, validated_data):
        courrier = CourrierSortant.objects.create(**validated_data)
        self._notifier_courrier_sortant(
            courrier,
            "Nouveau courrier sortant",
            f"Le courrier sortant « {courrier.objet} » (réf. {courrier.reference}) vers {courrier.structure_destinataire} a été enregistré.",
        )
        return courrier

    def update(self, instance, validated_data):
        ancien_personnel_id = instance.personnel_id
        instance = super().update(instance, validated_data)
        if instance.personnel_id and instance.personnel_id != ancien_personnel_id:
            self._notifier_courrier_sortant(
                instance,
                "Courrier sortant assigné",
                f"Le courrier sortant « {instance.objet} » (réf. {instance.reference}) vous a été assigné.",
            )
        return instance


class PlanningTravauxSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    class Meta:
        model = PlanningTravaux
        fields = '__all__'


# --- SERIALIZERS AUTHENTIFICATION & UTILISATEURS ---

class ProfilSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    role_display = serializers.CharField(source='get_role_display', read_only=True)

    class Meta:
        model = Profil
        fields = '__all__'


class UtilisateurSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    personnel_detail = PersonnelSerializer(source='personnel', read_only=True)
    profil_detail = ProfilSerializer(source='profil', read_only=True)
    role = serializers.CharField(source='profil.role', read_only=True, default=None)
    role_display = serializers.CharField(source='profil.get_role_display', read_only=True, default=None)
    nom_complet = serializers.SerializerMethodField()
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = Utilisateur
        fields = "__all__"
        extra_kwargs = {
            'password': {'write_only': True, 'required': False}
        }

    def get_nom_complet(self, obj):
        if obj.personnel:
            return obj.personnel.nom_prenom
        return f"{obj.first_name} {obj.last_name}".strip() or obj.username

    def get_photo_url(self, obj):
        request = self.context.get('request')
        return get_photo_url(obj, request)

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        utilisateur = Utilisateur(**validated_data)
        if password:
            utilisateur.set_password(password)
        else:
            utilisateur.set_unusable_password()
        utilisateur.save()
        return utilisateur

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class UtilisateurTokenObtainPairSerializer(TokenObtainPairSerializer):
    username_field = Utilisateur.USERNAME_FIELD

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields[self.username_field] = serializers.CharField(write_only=True)
        if 'username' in self.fields and self.username_field != 'username':
            self.fields['username'].required = False

    def validate(self, attrs):
        if 'username' in attrs and self.username_field not in attrs:
            attrs[self.username_field] = attrs['username']

        data = super().validate(attrs)

        user = self.user
        role = user.profil.role if user.profil else None
        role_display = user.profil.get_role_display() if user.profil else None
        nom_complet = (
            user.personnel.nom_prenom
            if user.personnel
            else (f"{user.first_name} {user.last_name}".strip() or user.username)
        )

        data["utilisateur_id"] = user.id
        data["email"] = user.email
        data["username"] = user.username
        data["role"] = role
        if user.personnel:
            data["personnel_nom"] = user.personnel.nom_prenom

        data["user"] = {
            "id": user.id,
            "email": user.email,
            "username": user.username,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "is_staff": user.is_staff,
            "is_superuser": user.is_superuser,
            "role": role,
            "role_display": role_display,
            "nom_complet": nom_complet,
            "personnel": user.personnel_id,
            "photo_url": get_photo_url(user, self.context.get("request")),
        }

        return data


class PageMenuSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    class Meta:
        model = PageMenu
        fields = '__all__'


class PermissionSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    pagemenu_detail = PageMenuSerializer(source='pagemenu', read_only=True)
    profil_detail = ProfilSerializer(source='profil', read_only=True)

    class Meta:
        model = Permission
        fields = '__all__'


class NotificationSerializer(DynamicFieldsMixin, serializers.ModelSerializer):
    type_display = serializers.CharField(
        source='get_type_notification_display', read_only=True
    )
    time_ago = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = '__all__'
        read_only_fields = ['destinataire', 'date_creation']

    def get_time_ago(self, obj):
        from django.utils.timesince import timesince
        return f"il y a {timesince(obj.date_creation)}"
