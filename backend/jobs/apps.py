from django.apps import AppConfig


class JobsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "jobs"

    def ready(self):
        # post_migrate → the daily official-source check's django-q Schedule (jobs.schedules).
        from . import signals  # noqa: F401
