"""Editorial workflow of the blog: statuses, medical review and proposed revisions.

Statuses (BlogPost.editorial_status, editorial_options.EDITORIAL_STATUS_CHOICES)
    Researching -> Draft -> Source verified -> Awaiting medical review -> Medically reviewed -> Editorial approved
    -> Published -> Needs update; Archived. ``is_published`` stays the visibility switch and the status always
    agrees with it (models.synced_status). ``check_status_change`` is the rule for a status an editor sets:

    * Published / Needs update make the post live; Needs update only for a post that is live already;
    * any other status is for a post readers cannot see; a live post must be unpublished first (Archived
      unpublishes it);
    * Medically reviewed only while the post has a current medical review (below).

Medical review (BlogPost.medical_reviewer / medically_reviewed_on / medical_review_hash)
    Recorded only by a blog admin, only for a MedicalReviewer the owner verified and who agreed to be named
    (``is_public``). The review covers the text the reviewer read: ``medical_review_hash`` is the
    ``review_content_hash`` of the title, body, FAQs and references at that moment, and the site shows the review
    only while the post still hashes to it. An edit after the review hides it until a new review is recorded.

Proposed revisions (BlogPostRevision)
    A new version of the article text (REVISION_FIELDS). ``import_revisions`` loads the bundled files in
    seed_data/revisions/ as proposals (``manage.py import_blog_revisions``, every deploy); nothing reaches readers
    until an admin applies one (``apply_revision``), which keeps the previous text for ``revert_revision`` and adds
    a line to the post's public revision history.
"""
from __future__ import annotations

import copy
import json
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

from django.db import transaction
from django.utils import timezone

from .editorial_options import LIVE_STATUSES
from .models import BlogPost, BlogPostRevision, MedicalReviewer
from .seeding import SEED_DATA_DIR, content_hash, is_placeholder_body
from .text_stats import count_words

# The article text a revision replaces. Everything else (category, byline, CTA, publish state) stays the editor's.
REVISION_FIELDS = ("title", "description", "excerpt", "body", "faqs", "references")
# What a medical reviewer reads: a change to any of these after the review makes the review out of date.
REVIEW_FIELDS = ("title", "body", "faqs", "references")
# Statuses a medical review moves an unpublished post on from.
BEFORE_REVIEW = ("researching", "draft", "source_verified", "awaiting_medical_review")

REVISIONS_DIR = SEED_DATA_DIR / "revisions"
DEFAULT_APPLY_NOTE = "Article rewritten and expanded, with references."
REVERT_NOTE = "Reverted to the previous version of the article."
# The source of a proposal that is the first text of a new article (blog_engine.new_drafts, seed_data/drafts/).
NEW_DRAFT_SOURCE_PREFIX = "new-draft:"
NEW_ARTICLE_NOTE = "First version of the article, with references."


def is_new_article(revision: BlogPostRevision) -> bool:
    return (revision.source or "").startswith(NEW_DRAFT_SOURCE_PREFIX)


class EditorialError(ValueError):
    """An editorial action that is not allowed; the message is shown to the editor."""


def _values(post_or_values, fields) -> dict:
    if isinstance(post_or_values, dict):
        return {name: post_or_values.get(name) for name in fields}
    return {name: getattr(post_or_values, name) for name in fields}


def review_content_hash(post_or_values) -> str:
    """content_hash of what a medical reviewer reads (REVIEW_FIELDS)."""
    return content_hash(_values(post_or_values, REVIEW_FIELDS), REVIEW_FIELDS)


def revision_hash(post_or_values) -> str:
    """content_hash of the article text a revision replaces (REVISION_FIELDS)."""
    return content_hash(_values(post_or_values, REVISION_FIELDS), REVISION_FIELDS)


# ── statuses ───────────────────────────────────────────────────────────────


def check_status_change(instance: BlogPost | None, attrs: dict) -> dict:
    """Validate an ``editorial_status`` an editor sets and make ``is_published`` agree with it.

    Raises EditorialError; returns ``attrs`` (``is_published`` filled in when the status decides it).
    """
    status = attrs.get("editorial_status")
    if status is None:
        return attrs
    if status == "medically_reviewed" and not (instance is not None and instance.medical_review_is_current):
        raise EditorialError("Record a medical review (a verified reviewer and the review date) first; an article "
                             "is never marked Medically reviewed without one.")
    given = "is_published" in attrs
    live_now = instance.is_published if instance is not None else False
    if status in LIVE_STATUSES:
        if given and not attrs["is_published"]:
            raise EditorialError("Published and Needs update are for live articles; tick Published as well.")
        if status == "needs_update" and not (attrs.get("is_published") if given else live_now):
            raise EditorialError("Only a live article can be marked Needs update.")
        attrs["is_published"] = True
        return attrs
    if given and attrs["is_published"]:
        raise EditorialError("A live article is Published or Needs update. Untick Published to choose another status.")
    if not given and live_now and status != "archived":
        raise EditorialError("This article is live. Unpublish it first, or mark it Needs update.")
    attrs["is_published"] = False
    return attrs


# ── medical review ─────────────────────────────────────────────────────────


def record_medical_review(post: BlogPost, reviewer: MedicalReviewer, reviewed_on: date, user=None) -> BlogPost:
    """Record that ``reviewer`` reviewed the post's current text on ``reviewed_on``."""
    if not reviewer.is_public:
        raise EditorialError("This reviewer cannot be shown: their identity and registration must be verified, they "
                             "must agree to be named, and their profile must be active (Django admin, Medical "
                             "reviewers).")
    if reviewed_on > timezone.localdate():
        raise EditorialError("The review date is in the future.")
    if is_placeholder_body(post.body):
        raise EditorialError("The article has no body to review.")
    post.medical_reviewer = reviewer
    post.medically_reviewed_on = reviewed_on
    post.medical_review_hash = review_content_hash(post)
    post.medical_review_recorded_by = user if getattr(user, "is_authenticated", False) else None
    if not post.is_published and post.editorial_status in BEFORE_REVIEW:
        post.editorial_status = "medically_reviewed"
    credit = f"{reviewer.name}, {reviewer.qualifications}" if reviewer.qualifications else reviewer.name
    post.revision_log = list(post.revision_log or []) + [
        {"date": reviewed_on.isoformat(), "note": f"Medically reviewed by {credit}.", "kind": "review"}]
    post.save()
    return post


def clear_medical_review(post: BlogPost) -> BlogPost:
    post.medical_reviewer = None
    post.medically_reviewed_on = None
    post.medical_review_hash = ""
    post.medical_review_recorded_by = None
    if post.editorial_status == "medically_reviewed":
        post.editorial_status = "awaiting_medical_review"
    post.save()
    return post


def medical_review_summary(post: BlogPost) -> dict | None:
    """The public review shown on the article, or None (no review, an unverified reviewer, an edited article)."""
    if not post.medical_review_is_current:
        return None
    reviewer = post.medical_reviewer
    return {
        "slug": reviewer.slug,
        "name": reviewer.name,
        "qualifications": reviewer.qualifications,
        "specialty": reviewer.specialty,
        "registration": reviewer.registration,
        "profile_url": reviewer.profile_url,
        "reviewed_on": post.medically_reviewed_on.isoformat(),
    }


def medical_review_state(post: BlogPost) -> str:
    """For editors: 'none', 'current', 'out_of_date' (the article changed) or 'hidden' (reviewer not public)."""
    if not (post.medical_reviewer_id and post.medically_reviewed_on):
        return "none"
    if not post.medical_reviewer.is_public:
        return "hidden"
    return "current" if post.medical_review_hash == review_content_hash(post) else "out_of_date"


# ── revisions ──────────────────────────────────────────────────────────────


def _validated_content(post: BlogPost, content: dict) -> dict:
    """The revision's values, validated like an admin's edit of the post (blog_engine.serializers)."""
    from .serializers import BlogPostSerializer

    data = {name: copy.deepcopy(content[name]) for name in REVISION_FIELDS if name in content}
    serializer = BlogPostSerializer(post, data=data, partial=True)
    if not serializer.is_valid():
        field_name, errors = next(iter(serializer.errors.items()))
        message = errors[0] if isinstance(errors, list) and errors else errors
        raise EditorialError(f"{field_name}: {message}")
    return {name: serializer.validated_data[name] for name in data}


def _decide(revision: BlogPostRevision, status: str, user, note: str) -> None:
    revision.status = status
    revision.decided_at = timezone.now()
    revision.decided_by = user if getattr(user, "is_authenticated", False) else None
    revision.decision_note = (note or "").strip()


@transaction.atomic
def apply_revision(revision_id: int, user=None, note: str = "") -> BlogPostRevision:
    """Copy a proposed revision into its post (see the module docstring)."""
    revision = BlogPostRevision.objects.select_for_update().get(pk=revision_id)
    if revision.status != "proposed":
        raise EditorialError(f"This revision is {revision.get_status_display().lower()}, not proposed.")
    post = BlogPost.objects.select_for_update().get(pk=revision.post_id)
    values = _validated_content(post, revision.content)
    previous = {name: copy.deepcopy(getattr(post, name)) for name in REVISION_FIELDS}
    previous["ai_assisted"] = post.ai_assisted  # restored by revert_revision
    today = timezone.localdate().isoformat()
    for name, value in values.items():
        setattr(post, name, value)
    default_note = NEW_ARTICLE_NOTE if is_new_article(revision) else DEFAULT_APPLY_NOTE
    post.revision_log = list(post.revision_log or []) + [{"date": today, "note": (note or "").strip() or default_note}]
    post.date_modified = today
    post.updated_at = today
    if revision.ai_assisted:
        post.ai_assisted = True
    if post.editorial_status == "needs_update":
        post.editorial_status = "published"
    post.save()
    revision.previous_content = previous
    _decide(revision, "applied", user, note)
    revision.save()
    BlogPostRevision.objects.filter(post=post, status="proposed").exclude(pk=revision.pk).update(
        status="superseded", decided_at=timezone.now())
    return revision


@transaction.atomic
def reject_revision(revision_id: int, user=None, note: str = "") -> BlogPostRevision:
    revision = BlogPostRevision.objects.select_for_update().get(pk=revision_id)
    if revision.status != "proposed":
        raise EditorialError(f"This revision is {revision.get_status_display().lower()}, not proposed.")
    _decide(revision, "rejected", user, note)
    revision.save()
    return revision


@transaction.atomic
def revert_revision(revision_id: int, user=None, note: str = "") -> BlogPostRevision:
    """Put back the text an applied revision replaced, if nobody has edited the article since."""
    revision = BlogPostRevision.objects.select_for_update().get(pk=revision_id)
    if revision.status != "applied" or not revision.previous_content:
        raise EditorialError("Only an applied revision can be reverted.")
    post = BlogPost.objects.select_for_update().get(pk=revision.post_id)
    if revision_hash(post) != revision_hash(revision.content):
        raise EditorialError("The article was edited after this revision was applied; edit it at /admin/blog instead.")
    for name in REVISION_FIELDS:
        if name in revision.previous_content:
            setattr(post, name, copy.deepcopy(revision.previous_content[name]))
    if isinstance(revision.previous_content.get("ai_assisted"), bool):
        post.ai_assisted = revision.previous_content["ai_assisted"]
    today = timezone.localdate().isoformat()
    post.revision_log = list(post.revision_log or []) + [{"date": today, "note": (note or "").strip() or REVERT_NOTE}]
    post.date_modified = today
    post.updated_at = today
    post.save()
    _decide(revision, "reverted", user, note)
    revision.save()
    return revision


# ── bundled proposals (manage.py import_blog_revisions) ────────────────────

RECORD_KEYS = set(REVISION_FIELDS) | {"slug", "notes", "sources_checked", "source", "ai_assisted"}


@dataclass
class ImportReport:
    created: list = field(default_factory=list)
    unchanged: list = field(default_factory=list)   # already imported (proposed, applied or rejected)
    current: list = field(default_factory=list)     # the post already has this text
    missing: list = field(default_factory=list)     # no post with the slug
    invalid: list = field(default_factory=list)     # (name, reason)


def load_revision_files(directory: Path = REVISIONS_DIR) -> list[tuple[str, dict]]:
    """(file name, record) for every *.json in ``directory``, sorted by name. Unreadable files are records with an
    '_error' key, so the import reports them instead of stopping."""
    records = []
    for path in sorted(Path(directory).glob("*.json")):
        try:
            record = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            record = {"_error": f"cannot read: {exc}"}
        if not isinstance(record, dict):
            record = {"_error": "not a JSON object"}
        records.append((path.name, record))
    return records


def import_revisions(records, *, apply: bool) -> ImportReport:
    """Create a proposed revision per record whose text is new for its post (see the module docstring)."""
    report = ImportReport()
    for name, record in records:
        if "_error" in record:
            report.invalid.append((name, record["_error"]))
            continue
        unknown = sorted(set(record) - RECORD_KEYS)
        slug = record.get("slug")
        if unknown or not isinstance(slug, str) or not isinstance(record.get("body"), str):
            report.invalid.append((name, f"needs slug and body; unknown keys {unknown}"))
            continue
        post = BlogPost.objects.filter(slug=slug).first()
        if post is None:
            report.missing.append(slug)
            continue
        try:
            content = _validated_content(post, {key: record[key] for key in REVISION_FIELDS if key in record})
        except EditorialError as exc:
            report.invalid.append((name, str(exc)))
            continue
        # A field the file leaves out keeps the post's value (a revision never blanks one).
        full = {key: content[key] if key in content else copy.deepcopy(getattr(post, key)) for key in REVISION_FIELDS}
        digest = revision_hash(full)
        if digest == revision_hash(post):
            report.current.append(slug)
            continue
        if BlogPostRevision.objects.filter(post=post, content_hash=digest).exists():
            report.unchanged.append(slug)
            continue
        report.created.append(slug)
        if not apply:
            continue
        source = str(record.get("source") or f"bundled:{name}")[:120]
        sources = record.get("sources_checked")
        with transaction.atomic():
            # An updated file replaces its earlier, undecided proposal.
            BlogPostRevision.objects.filter(post=post, status="proposed", source=source).update(
                status="superseded", decided_at=timezone.now())
            BlogPostRevision.objects.create(
                post=post, source=source, content=full, content_hash=digest,
                notes=str(record.get("notes") or "")[:4000],
                sources_checked=[str(url) for url in sources][:50] if isinstance(sources, list) else [],
                ai_assisted=record.get("ai_assisted") is True,
                word_count=count_words(full["body"]))
    return report
