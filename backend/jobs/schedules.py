"""The daily django-q Schedule of the official-source monitor (``manage.py check_job_sources``).

``jobs.signals`` creates it after every ``migrate`` (crack_cms.schedules). It fetches the active official recruitment
pages (Django admin, Jobs > Official sources) once a day and flags the ones that changed; it never creates, edits or
approves a listing (jobs.source_monitor). Set ``SCHEDULE_CHECK_JOB_SOURCES=0`` to remove the schedule.
"""
from __future__ import annotations

import io

from crack_cms.schedules import ensure_schedule, schedule_enabled

SOURCE_CHECK_SCHEDULE_NAME = "jobs_check_official_sources"
SOURCE_CHECK_TASK = "jobs.schedules.run_check_job_sources"
SOURCE_CHECK_ENV = "SCHEDULE_CHECK_JOB_SOURCES"


def run_check_job_sources() -> str:
    """The scheduled task: run the command; its report is kept as the task result (Django admin, Successful tasks)."""
    from django.core.management import call_command

    out = io.StringIO()
    call_command("check_job_sources", stdout=out)
    return out.getvalue()[-4000:]


def ensure_source_check_schedule(using: str | None = None):
    """Create or update the daily Schedule (None when switched off)."""
    from django_q.models import Schedule

    return ensure_schedule(SOURCE_CHECK_SCHEDULE_NAME, SOURCE_CHECK_TASK, Schedule.DAILY, using=using,
                           enabled=schedule_enabled(SOURCE_CHECK_ENV))


__all__ = [
    "SOURCE_CHECK_ENV",
    "SOURCE_CHECK_SCHEDULE_NAME",
    "SOURCE_CHECK_TASK",
    "ensure_source_check_schedule",
    "run_check_job_sources",
]
