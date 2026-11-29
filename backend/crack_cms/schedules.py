"""Idempotent django-q Schedules that ``migrate`` keeps in place.

The release step runs ``migrate`` on every deploy. An app's post_migrate receiver calls
``ensure_after_migrate`` with its own ``ensure_*`` function, so a schedule needs no cron, Procfile or deploy-script
entry. It fires while a ``qcluster`` worker runs (``start_web.sh`` starts one in the web container unless
``RUN_QCLUSTER_IN_WEB=0``). Used by ``jobs.schedules`` (daily official-source check) and ``blog_engine.schedules``
(weekly review-due list); same contract as ``ingestion.schedules.ensure_recovery_schedule``:

* the row is created once, with ``next_run`` a few minutes ahead; a re-run resets only ``func``, the schedule type
  and ``repeats``, so a deploy never moves the next run;
* duplicate rows with the same name are removed (each would run the task);
* a schedule switched off by its environment variable (``0``, ``false``, ``off`` or ``no``) is deleted.
"""
from __future__ import annotations

import logging
import os
import sys
from datetime import timedelta

from django.utils import timezone

LOG = logging.getLogger("crack_cms.schedules")

DISABLED_VALUES = frozenset({"0", "false", "off", "no"})


def running_tests() -> bool:
    argv = sys.argv or []
    return "test" in argv or "test_all" in argv or "pytest" in argv


def schedule_enabled(env_name: str) -> bool:
    """True unless the environment variable ``env_name`` is set to 0 / false / off / no."""
    return os.getenv(env_name, "").strip().lower() not in DISABLED_VALUES


def ensure_schedule(name: str, func: str, schedule_type: str, *, using: str | None = None, enabled: bool = True,
                    first_run_in: timedelta = timedelta(minutes=5)):
    """Create or update the Schedule called ``name``; returns it (None when ``enabled`` is False)."""
    from django_q.models import Schedule

    manager = Schedule.objects.db_manager(using) if using else Schedule.objects
    if not enabled:
        manager.filter(name=name).delete()
        return None

    wanted = {"func": func, "schedule_type": schedule_type, "repeats": -1}
    schedule = manager.filter(name=name).order_by("id").first()
    if schedule is None:
        return manager.create(name=name, next_run=timezone.now() + first_run_in, **wanted)
    changed = [field for field, value in wanted.items() if getattr(schedule, field) != value]
    for field in changed:
        setattr(schedule, field, wanted[field])
    if changed:
        schedule.save(update_fields=changed)
    manager.filter(name=name).exclude(pk=schedule.pk).delete()
    return schedule


def ensure_after_migrate(sender, app_label: str, ensure, **kwargs) -> None:
    """The body of an app's post_migrate receiver.

    Runs once per ``migrate`` (only for ``sender`` = that app), never during test runs, skips a database where
    django-q is not migrated yet, and never raises: a schedule must not block a deploy.
    """
    if getattr(sender, "label", "") != app_label or running_tests():
        return
    try:
        from django.db import connections

        using = kwargs.get("using") or "default"
        if "django_q_schedule" not in connections[using].introspection.table_names():
            return
        ensure(using=using)
    except Exception as exc:  # noqa: BLE001 -- must never block migrate
        LOG.warning("%s schedule not created (%s)", app_label, exc)


__all__ = ["DISABLED_VALUES", "ensure_after_migrate", "ensure_schedule", "running_tests", "schedule_enabled"]
