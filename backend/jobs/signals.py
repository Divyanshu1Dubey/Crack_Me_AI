"""Signal receivers of the jobs app: after every ``migrate`` the daily official-source check is scheduled
(``jobs.schedules``). Same pattern as ``ingestion.signals``."""
from __future__ import annotations

from django.db.models.signals import post_migrate
from django.dispatch import receiver

from crack_cms.schedules import ensure_after_migrate


@receiver(post_migrate, dispatch_uid="jobs_source_check_schedule")
def source_check_schedule_post_migrate(sender, **kwargs):
    """Once per migrate run (sender = this app), never during test runs."""
    from .schedules import ensure_source_check_schedule

    ensure_after_migrate(sender, "jobs", ensure_source_check_schedule, **kwargs)
