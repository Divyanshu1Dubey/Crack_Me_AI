"""The weekly review-due list (manage.py blog_review_due) is a django-q Schedule kept in place by migrate
(blog_engine.schedules, blog_engine.signals, crack_cms.schedules)."""
from __future__ import annotations

import pydoc
from unittest.mock import patch

from django.apps import apps
from django.test import TestCase
from django_q.models import Schedule

from blog_engine import signals
from blog_engine.models import BlogPost
from blog_engine.schedules import (
    REVIEW_DUE_ENV,
    REVIEW_DUE_SCHEDULE_NAME,
    REVIEW_DUE_TASK,
    ensure_review_due_schedule,
    run_blog_review_due,
)
from crack_cms import schedules as shared


class ReviewDueScheduleTests(TestCase):
    def rows(self):
        return Schedule.objects.filter(name=REVIEW_DUE_SCHEDULE_NAME)

    def test_created_once_weekly_and_the_task_path_resolves(self):
        first = ensure_review_due_schedule()
        self.assertEqual((first.func, first.schedule_type, first.repeats), (REVIEW_DUE_TASK, Schedule.WEEKLY, -1))
        self.assertTrue(callable(pydoc.locate(first.func)), "django-q resolves func with pydoc.locate")
        next_run = first.next_run
        self.assertEqual(ensure_review_due_schedule().pk, first.pk)
        self.assertEqual(self.rows().count(), 1)
        self.assertEqual(Schedule.objects.get(pk=first.pk).next_run, next_run, "a re-run keeps next_run")
        with patch.dict("os.environ", {REVIEW_DUE_ENV: "0"}):
            self.assertIsNone(ensure_review_due_schedule())
        self.assertFalse(self.rows().exists())

    def test_post_migrate_once_per_migrate_never_in_tests_and_never_raises(self):
        blog_app = apps.get_app_config("blog_engine")
        self.assertEqual(type(blog_app).__name__, "BlogEngineConfig")
        signals.review_due_schedule_post_migrate(sender=blog_app, using="default")
        self.assertFalse(self.rows().exists(), "test runs must not create schedules")
        with patch.object(shared, "running_tests", return_value=False):
            signals.review_due_schedule_post_migrate(sender=apps.get_app_config("jobs"), using="default")
            self.assertFalse(self.rows().exists(), "only the blog engine's post_migrate creates it")
            signals.review_due_schedule_post_migrate(sender=blog_app, using="default")
            signals.review_due_schedule_post_migrate(sender=blog_app, using="default")
            self.assertEqual(self.rows().count(), 1)
            with patch("blog_engine.schedules.ensure_review_due_schedule", side_effect=RuntimeError("db down")):
                signals.review_due_schedule_post_migrate(sender=blog_app, using="default")

    def test_the_task_lists_the_posts_due_and_changes_nothing(self):
        before = list(BlogPost.objects.order_by("pk").values_list("pk", "date_modified", "is_published"))
        report = run_blog_review_due()
        self.assertRegex(report, r"\d+ post\(s\) due by \d{4}-\d{2}-\d{2}\.")
        self.assertEqual(list(BlogPost.objects.order_by("pk").values_list("pk", "date_modified", "is_published")), before)
