"""List the published blog posts that are due for an editorial review (blog_engine.review_schedule). Read-only.

    python manage.py blog_review_due               # due today or earlier
    python manage.py blog_review_due --within 30   # also those due in the next 30 days

A post's review date moves on when a revision is applied, the post is edited (date modified) or a doctor's review
is recorded. Open the posts at /admin/blog (filter "Review due").
"""
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from blog_engine.models import BlogPost
from blog_engine.review_schedule import last_checked_on, review_due_on, review_interval_months


class Command(BaseCommand):
    help = "List published blog posts due for an editorial review (read-only)."

    def add_arguments(self, parser):
        parser.add_argument("--within", type=int, default=0, help="Also list posts due within this many days.")

    def handle(self, *args, within=0, **options):
        today = timezone.localdate()
        limit = today + timedelta(days=max(0, within))
        rows = []
        for post in BlogPost.objects.filter(is_published=True).select_related("medical_reviewer"):
            due = review_due_on(post)
            if due and due <= limit:
                rows.append((due, post))
        rows.sort(key=lambda r: (r[0], r[1].slug))
        for due, post in rows:
            state = "OVERDUE" if due < today else ("due today" if due == today else "due soon")
            self.stdout.write(f"{due.isoformat()}  {state:<9}  {post.slug}  "
                              f"[{post.article_type or 'no type'}, every {review_interval_months(post.article_type)} months, "
                              f"last checked {last_checked_on(post).isoformat()}]")
        self.stdout.write(f"{len(rows)} post(s) due by {limit.isoformat()}.")
