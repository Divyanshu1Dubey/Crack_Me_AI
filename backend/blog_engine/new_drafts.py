"""New articles bundled with the code as researched drafts: blog_engine/seed_data/drafts/<slug>.json (format and rules
in that folder's README.md, checks in blog_engine.draft_checks), imported by ``manage.py import_blog_drafts`` on every
deploy.

For a file whose slug is new, the import creates
  * an UNPUBLISHED draft post with the file's title, summary, category, tags and other metadata, an empty body and
    no publication date (``BlogPost.save`` dates a post the day it first goes live), and a GeneratedBlogDraft row
    (kind "researched"), so a draft an editor deletes is not created again;
  * a PROPOSED revision (``editorial.import_revisions``) holding the article, the writer's notes and the sources the
    writer opened, which an editor reads at /admin/blog/revisions and applies or rejects.

Applying the proposal fills the draft, which stays unpublished until an editor publishes it from /admin/blog, after
a doctor's review for a clinical article. Nothing here publishes. Re-running is safe: an unchanged file is already
imported, a changed file replaces its undecided proposal, and a draft that already has the file's text is current.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

from django.db import transaction

from .draft_checks import DRAFTS_DIR, check_draft, default_context
from .editorial import (
    NEW_DRAFT_SOURCE_PREFIX,
    RECORD_KEYS,
    EditorialError,
    _validated_content,
    import_revisions,
    load_revision_files,
)
from .models import BlogPost, GeneratedBlogDraft

LEDGER_KIND = "researched"
AUTHOR = "CrackCMS Editorial Team"
AUTHOR_ID = "crackcms-editorial"
AUTHOR_ROLE = "Clinical Content Editors, CrackCMS"
# What the draft post gets from the file before any text is applied (the admin list shows real titles).
METADATA_FIELDS = ("title", "description", "excerpt", "category", "subcategory", "tags", "difficulty", "article_type",
                   "related_exam_paths", "primary_cta")


@dataclass
class DraftImportReport:
    created: list = field(default_factory=list)    # a new draft post with its proposal
    proposed: list = field(default_factory=list)   # a new proposal for a draft created earlier (the file changed)
    unchanged: list = field(default_factory=list)  # this version is already imported (proposed, applied or rejected)
    current: list = field(default_factory=list)    # the post already has this text
    deleted: list = field(default_factory=list)    # created once and deleted by an editor: not created again
    taken: list = field(default_factory=list)      # a post this import did not create has the slug
    invalid: list = field(default_factory=list)    # (file name, reason)


def load_draft_files(directory: Path = DRAFTS_DIR) -> list[tuple[str, dict]]:
    """(file name, record) for every *.json in ``directory`` (README.md and other files are not drafts)."""
    return load_revision_files(directory)


def _draft_post(record: dict) -> BlogPost:
    """The unsaved draft post of a record: metadata only, unpublished, undated."""
    return BlogPost(
        slug=record["slug"], **{name: record[name] for name in METADATA_FIELDS},
        author=AUTHOR, author_id=AUTHOR_ID, author_role=AUTHOR_ROLE, reviewed_by="",
        date_published="", date_modified="", updated_at="",
        body="", faqs=[], references=[], toc=[], revision_log=[],
        is_published=False, editorial_status="draft", ai_assisted=False)


def _editor_rule_problem(draft: BlogPost, record: dict) -> str | None:
    """Why an editor saving this draft at /admin/blog would be refused (BlogPostSerializer), or None."""
    from .serializers import BlogPostSerializer

    try:
        _validated_content(draft, {key: record[key] for key in RECORD_KEYS if key in record})
    except EditorialError as exc:
        return str(exc)
    serializer = BlogPostSerializer(draft, data={name: record[name] for name in METADATA_FIELDS}, partial=True)
    if not serializer.is_valid():
        field_name, errors = next(iter(serializer.errors.items()))
        return f"{field_name}: {errors[0] if isinstance(errors, list) and errors else errors}"
    return None


def _proposal(name: str, record: dict) -> dict:
    proposal = {key: record[key] for key in RECORD_KEYS if key in record}
    proposal["source"] = NEW_DRAFT_SOURCE_PREFIX + name
    return proposal


def import_drafts(records, *, apply: bool) -> DraftImportReport:
    """Create a draft and its proposal per new record, or update an earlier draft's proposal (module docstring)."""
    report = DraftImportReport()
    context = default_context(with_routes=False)   # a deploy may not have the frontend tree
    for name, record in records:
        if "_error" in record:
            report.invalid.append((name, record["_error"]))
            continue
        result = check_draft(record, name, context=context)
        if result.errors:
            report.invalid.append((name, "; ".join(result.errors[:3])))
            continue
        slug = record["slug"]
        ledger = GeneratedBlogDraft.objects.filter(slug=slug).first()
        post = BlogPost.objects.filter(slug=slug).first()
        if (ledger is None and post is not None) or (ledger is not None and ledger.kind != LEDGER_KIND):
            report.taken.append(slug)
            continue
        if ledger is not None and post is None:
            report.deleted.append(slug)
            continue
        if post is not None:
            outcome = import_revisions([(name, _proposal(name, record))], apply=apply)
            report.proposed += outcome.created
            report.unchanged += outcome.unchanged
            report.current += outcome.current
            report.invalid += outcome.invalid
            continue
        draft = _draft_post(record)
        problem = _editor_rule_problem(draft, record)
        if problem:   # the draft must pass the admin editor's own validation before anything is created
            report.invalid.append((name, problem))
            continue
        report.created.append(slug)
        if not apply:
            continue
        with transaction.atomic():
            draft.save()
            GeneratedBlogDraft.objects.create(slug=slug, kind=LEDGER_KIND)
            outcome = import_revisions([(name, _proposal(name, record))], apply=True)
            if outcome.created != [slug]:
                raise RuntimeError(f"{name}: the proposal was not created ({outcome})")
    return report
