"""When a live post is due for an editorial review. Computed, not stored:

    due = (the latest of: the current medical review, date_modified, date_published)
          + REVIEW_INTERVAL_MONTHS of the article type (DEFAULT_REVIEW_INTERVAL_MONTHS for the others)

so applying a revision, editing the post (date_modified) or recording a new medical review moves the date on.
The admin blog list filters on it (``?review=due``), the facets count the due posts, and
``manage.py blog_review_due`` lists them. Nothing here changes a post.
"""
from __future__ import annotations

import calendar
from datetime import date

from django.utils import timezone

from .editorial_options import DEFAULT_REVIEW_INTERVAL_MONTHS, REVIEW_INTERVAL_MONTHS


def add_months(day: date, months: int) -> date:
    """`day` + `months` calendar months, the day clamped to the month's length (31 Jan + 1 → 28/29 Feb)."""
    index = day.month - 1 + months
    year, month = day.year + index // 12, index % 12 + 1
    return date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def _day(value) -> date | None:
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(str(value or "").strip()[:10])
    except ValueError:
        return None


def review_interval_months(article_type: str) -> int:
    return REVIEW_INTERVAL_MONTHS.get(article_type or "", DEFAULT_REVIEW_INTERVAL_MONTHS)


def last_checked_on(post) -> date | None:
    """The latest date the post's text was published, updated or (currently) medically reviewed."""
    days = [_day(post.date_published), _day(post.date_modified)]
    if post.medically_reviewed_on and post.medical_review_is_current:
        days.append(post.medically_reviewed_on)
    days = [d for d in days if d]
    return max(days) if days else None


def review_due_on(post) -> date | None:
    base = last_checked_on(post)
    return add_months(base, review_interval_months(post.article_type)) if base else None


def is_review_due(post, today: date | None = None) -> bool:
    """A live post whose review date has come (posts without a usable date are never due)."""
    due = review_due_on(post)
    return bool(post.is_published and due and due <= (today or timezone.localdate()))
