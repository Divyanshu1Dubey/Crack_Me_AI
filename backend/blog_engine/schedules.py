"""The weekly django-q Schedule of the editorial review list (``manage.py blog_review_due``).

``blog_engine.signals`` creates it after every ``migrate`` (crack_cms.schedules). Each week it lists the published
posts whose review date (blog_engine.review_schedule) has passed or falls in the next 7 days; the list is kept as the
task result (Django admin, Successful tasks). It is read-only: nothing changes a post. Set
``SCHEDULE_BLOG_REVIEW_DUE=0`` to remove the schedule.
"""
from __future__ import annotations

import io

from crack_cms.schedules import ensure_schedule, schedule_enabled

REVIEW_DUE_SCHEDULE_NAME = "blog_review_due_weekly"
REVIEW_DUE_TASK = "blog_engine.schedules.run_blog_review_due"
REVIEW_DUE_ENV = "SCHEDULE_BLOG_REVIEW_DUE"
REVIEW_DUE_WITHIN_DAYS = 7


def run_blog_review_due() -> str:
    """The scheduled task: the posts due by next week's run, as text."""
    from django.core.management import call_command

    out = io.StringIO()
    call_command("blog_review_due", within=REVIEW_DUE_WITHIN_DAYS, stdout=out)
    return out.getvalue()[-4000:]


def ensure_review_due_schedule(using: str | None = None):
    """Create or update the weekly Schedule (None when switched off)."""
    from django_q.models import Schedule

    return ensure_schedule(REVIEW_DUE_SCHEDULE_NAME, REVIEW_DUE_TASK, Schedule.WEEKLY, using=using,
                           enabled=schedule_enabled(REVIEW_DUE_ENV))


__all__ = [
    "REVIEW_DUE_ENV",
    "REVIEW_DUE_SCHEDULE_NAME",
    "REVIEW_DUE_TASK",
    "REVIEW_DUE_WITHIN_DAYS",
    "ensure_review_due_schedule",
    "run_blog_review_due",
]
