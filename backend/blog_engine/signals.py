"""Signal receivers of the blog engine: after every ``migrate`` the weekly review-due list is scheduled
(``blog_engine.schedules``). Same pattern as ``ingestion.signals``."""
from __future__ import annotations

from django.db.models.signals import post_migrate
from django.dispatch import receiver

from crack_cms.schedules import ensure_after_migrate


@receiver(post_migrate, dispatch_uid="blog_engine_review_due_schedule")
def review_due_schedule_post_migrate(sender, **kwargs):
    """Once per migrate run (sender = this app), never during test runs."""
    from .schedules import ensure_review_due_schedule

    ensure_after_migrate(sender, "blog_engine", ensure_review_due_schedule, **kwargs)
