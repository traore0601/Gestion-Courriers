"""
Commande de rappel des délais de réponse.

Emplacement : <ton_app>/management/commands/notifier_retards.py
(crée aussi les fichiers vides __init__.py dans management/ et management/commands/)

Lancement :  python manage.py notifier_retards
À programmer une fois par jour (cron, Planificateur de tâches Windows, Celery beat).
"""
from django.core.management.base import BaseCommand
from django.utils import timezone

from ...models import CourrierEntrant, Notification, Utilisateur

LIEN_PAR_ROLE = {
    'SECRETAIRE': '/liste-courrier-entrant',
    'SERVICE': '/boite-reception',
    'DG': '/direction-generale/courriers-recus',
    'ADMIN': '/dashboard-admin',
}


class Command(BaseCommand):
    help = "Notifie les courriers dont le délai de réponse est proche ou dépassé."

    def handle(self, *args, **options):
        today = timezone.localdate()

        courriers = (
            CourrierEntrant.objects
            .filter(
                droit_de_reponse=True,
                delai_de_reponse__isnull=False,
                est_transmis=True,
            )
            .exclude(
                statut__in=[CourrierEntrant.Statut.TRAITE, CourrierEntrant.Statut.ARCHIVE]
            )
            .select_related('cree_par', 'personnel')
        )

        crees = 0
        for c in courriers:
            jours = (c.delai_de_reponse - today).days

            if jours < 0:
                type_n = Notification.Type.DELAY
                titre = "Délai de réponse dépassé"
                msg = (
                    f"Le courrier « {c.objet} » (réf. {c.reference}) "
                    f"a dépassé son délai de {-jours} jour(s)."
                )
            elif jours <= 2:
                type_n = Notification.Type.WARNING
                titre = "Échéance proche"
                msg = (
                    f"Le courrier « {c.objet} » (réf. {c.reference}) "
                    f"arrive à échéance dans {jours} jour(s)."
                )
            else:
                continue

            cibles = {}
            if c.personnel_id:
                for u in Utilisateur.objects.filter(personnel_id=c.personnel_id).select_related('profil'):
                    cibles[u.pk] = u
            if c.cree_par_id:
                cibles[c.cree_par.pk] = c.cree_par

            for u in cibles.values():
                # Une seule notification par type, courrier, personne et jour
                deja = Notification.objects.filter(
                    destinataire=u,
                    courrier_entrant=c,
                    type_notification=type_n,
                    date_creation__date=today,
                ).exists()
                if deja:
                    continue

                role = u.profil.role if u.profil_id else None
                Notification.objects.create(
                    destinataire=u,
                    type_notification=type_n,
                    titre=titre,
                    message=msg,
                    courrier_entrant=c,
                    lien=LIEN_PAR_ROLE.get(role, '/dashboard'),
                )
                crees += 1

        self.stdout.write(self.style.SUCCESS(f"{crees} notification(s) créée(s)."))
