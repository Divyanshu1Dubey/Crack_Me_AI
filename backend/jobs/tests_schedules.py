"""The daily official-source check (manage.py check_job_sources) is a django-q Schedule kept in place by migrate
(jobs.schedules, jobs.signals, crack_cms.schedules)."""
from __future__ import annotations

import pydoc
from unittest.mock import patch

from django.apps import apps
from django.test import TestCase
from django_q.models import Schedule

from crack_cms import schedules as shared
from jobs import signals
from jobs.schedules import (
    SOURCE_CHECK_ENV,
    SOURCE_CHECK_SCHEDULE_NAME,
    SOURCE_CHECK_TASK,
    ensure_source_check_schedule,
    run_check_job_sources,
)


class SourceCheckScheduleTests(TestCase):
    def rows(self):
        return Schedule.objects.filter(name=SOURCE_CHECK_SCHEDULE_NAME)

    def test_created_once_daily_and_the_task_path_resolves(self):
        first = ensure_source_check_schedule()
        self.assertEqual((first.func, first.schedule_type, first.repeats), (SOURCE_CHECK_TASK, Schedule.DAILY, -1))
        self.assertTrue(callable(pydoc.locate(first.func)), "django-q resolves func with pydoc.locate")
        next_run = first.next_run
        again = ensure_source_check_schedule()
        self.assertEqual(again.pk, first.pk)
        self.assertEqual(self.rows().count(), 1)
        self.assertEqual(Schedule.objects.get(pk=first.pk).next_run, next_run, "a re-run keeps next_run")

    def test_edits_are_reset_duplicates_removed_and_the_env_switch_removes_it(self):
        sched = ensure_source_check_schedule()
        Schedule.objects.filter(pk=sched.pk).update(schedule_type=Schedule.HOURLY, repeats=0, func="x.y")
        Schedule.objects.create(name=SOURCE_CHECK_SCHEDULE_NAME, func=SOURCE_CHECK_TASK, schedule_type=Schedule.DAILY)
        ensure_source_check_schedule()
        rows = list(self.rows())
        self.assertEqual(len(rows), 1)
        self.assertEqual((rows[0].pk, rows[0].schedule_type, rows[0].repeats, rows[0].func),
                         (sched.pk, Schedule.DAILY, -1, SOURCE_CHECK_TASK))
        with patch.dict("os.environ", {SOURCE_CHECK_ENV: "off"}):
            self.assertIsNone(ensure_source_check_schedule())
        self.assertFalse(self.rows().exists())

    def test_post_migrate_once_per_migrate_never_in_tests_and_never_raises(self):
        jobs_app = apps.get_app_config("jobs")
        signals.source_check_schedule_post_migrate(sender=jobs_app, using="default")
        self.assertFalse(self.rows().exists(), "test runs must not create schedules")
        with patch.object(shared, "running_tests", return_value=False):
            signals.source_check_schedule_post_migrate(sender=apps.get_app_config("questions"), using="default")
            self.assertFalse(self.rows().exists(), "only the jobs app's post_migrate creates it")
            signals.source_check_schedule_post_migrate(sender=jobs_app, using="default")
            signals.source_check_schedule_post_migrate(sender=jobs_app, using="default")
            self.assertEqual(self.rows().count(), 1)
            with patch("jobs.schedules.ensure_source_check_schedule", side_effect=RuntimeError("db down")):
                signals.source_check_schedule_post_migrate(sender=jobs_app, using="default")

    def test_the_task_runs_the_command_and_returns_its_report(self):
        # No active official source in the test database: nothing is fetched.
        self.assertIn("Checked: no active sources.", run_check_job_sources())
