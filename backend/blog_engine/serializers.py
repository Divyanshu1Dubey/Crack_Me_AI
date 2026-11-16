"""Blog post serializers.

BlogPostSerializer is what /admin/blog writes and what a post page reads
(every field). Writes are validated so a post saved in the admin cannot break
the public page: list items have the shape the page renders, links are
internal paths or http(s) URLs (never javascript:), dates are ISO dates, and a
post is published only with a real body. Every static post passes this
validation unchanged (tests_blog_api), so a seeded post can be saved as is.

``word_count`` and ``reading_time`` are read-only: both come from the body
(``BlogPost.body_word_count``, blog_engine.text_stats), so a card, the post
header and /admin/blog can never claim "9 min" for a 99-word post. Values a
client sends for them are ignored.
"""
from __future__ import annotations

import re
from datetime import date

from rest_framework import serializers

from .editorial import EditorialError, check_status_change, medical_review_state, medical_review_summary
from .models import BlogPost
from .review_schedule import review_due_on
from .seeding import is_placeholder_body
from .text_stats import is_thin, reading_time_label

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
ANCHOR_RE = re.compile(r"^[a-z0-9][a-z0-9_-]*$")
EVENT_NAME_RE = re.compile(r"^[a-z][a-z0-9_]{0,63}$")
# Paths under /blog/ that are other pages, not posts.
RESERVED_SLUGS = frozenset({"category", "tag", "author", "feed", "feed-xml", "og", "page", "opengraph-image",
                            "saved", "reviewer"})
MAX_ITEMS = 200
MAX_TAGS = 40
MAX_TAG_LENGTH = 80

PUBLISH_NEEDS_BODY = "Add the article body before publishing this post."
# Kinds of a public revision-history line (an update when absent).
REVISION_KINDS = ("update", "correction", "review")


def is_safe_link(value: str) -> bool:
    """An internal path (not protocol-relative) or an http(s) URL."""
    if value.startswith("/"):
        return not value.startswith("//") and not any(c.isspace() for c in value)
    return bool(re.fullmatch(r"https?://[^\s/]+[^\s]*", value, flags=re.IGNORECASE))


def _is_iso_date(value: str) -> bool:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return False
    try:
        date.fromisoformat(value)
    except ValueError:
        return False
    return True


def _text(item: dict, key: str, label: str, index: int, *, required: bool = True) -> str:
    value = item.get(key, "")
    if value is None:
        value = ""
    if not isinstance(value, str):
        raise serializers.ValidationError(f"Item {index + 1}: {label} must be text.")
    value = value.strip()
    if required and not value:
        raise serializers.ValidationError(f"Item {index + 1}: {label} is empty.")
    return value


def _items(value, allowed: set[str]) -> list[dict]:
    if not isinstance(value, list):
        raise serializers.ValidationError("Must be a list.")
    if len(value) > MAX_ITEMS:
        raise serializers.ValidationError(f"At most {MAX_ITEMS} items.")
    for index, item in enumerate(value):
        if not isinstance(item, dict):
            raise serializers.ValidationError(f"Item {index + 1} must be an object.")
        unknown = sorted(set(item) - allowed)
        if unknown:
            raise serializers.ValidationError(f"Item {index + 1}: unknown field(s) {', '.join(unknown)}.")
    return value


class _BodyStatsFields(serializers.Serializer):
    """word_count / reading_time computed from the body (read-only)."""

    word_count = serializers.IntegerField(
        source="body_word_count", read_only=True,
        help_text="Words in the body (blog_engine.text_stats.count_words).")
    reading_time = serializers.SerializerMethodField(
        help_text="'N min' at 200 words a minute, from word_count.")

    def get_reading_time(self, obj) -> str:
        return reading_time_label(obj.body_word_count)


class _EditorialFields(serializers.Serializer):
    """The editorial workflow of a post (blog_engine.editorial). The medical review is read-only here: an admin
    records it with POST /api/blog/posts/<id>/medical-review/."""

    medical_review = serializers.SerializerMethodField(
        help_text="The doctor's review shown on the article, or null (none, unverified reviewer, edited since).")
    medical_review_state = serializers.SerializerMethodField(
        help_text="none | current | out_of_date (the article changed after the review) | hidden (reviewer not public).")
    review_due_on = serializers.SerializerMethodField(
        help_text="When the post is due for an editorial review (blog_engine.review_schedule), or null.")

    def get_medical_review(self, obj):
        return medical_review_summary(obj)

    def get_medical_review_state(self, obj) -> str:
        return medical_review_state(obj)

    def get_review_due_on(self, obj) -> str | None:
        due = review_due_on(obj)
        return due.isoformat() if due else None


class BlogPostSerializer(_BodyStatsFields, _EditorialFields, serializers.ModelSerializer):
    class Meta:
        model = BlogPost
        fields = [
            "id",
            "slug",
            "title",
            "description",
            "excerpt",
            "cover_image",
            "category",
            "subcategory",
            "tags",
            "difficulty",
            "author_id",
            "reviewed_by",
            "author",
            "author_role",
            "date_published",
            "date_modified",
            "updated_at",
            "reading_time",
            "word_count",
            "primary_cta",
            "related_exam_paths",
            "faqs",
            "toc",
            "references",
            "revision_log",
            "body",
            "prelude",
            "outro",
            "pinned",
            "trending",
            "is_published",
            "editorial_status",
            "article_type",
            "ai_assisted",
            "medical_review",
            "medical_review_state",
            "review_due_on",
            "created_at",
            "updated",
        ]
        read_only_fields = ["id", "created_at", "updated"]
        # A draft may be saved before its body is written; validate() keeps a
        # post without one from being published.
        extra_kwargs = {"body": {"allow_blank": True}, "date_published": {"allow_blank": True}}

    # ── plain fields ────────────────────────────────────────────────────

    def validate_slug(self, value):
        value = value.strip()
        if not SLUG_RE.fullmatch(value):
            raise serializers.ValidationError(
                "Use lowercase letters, numbers and single hyphens, e.g. upsc-cms-revision-plan.")
        if value in RESERVED_SLUGS:
            raise serializers.ValidationError(f"/blog/{value} is another page; choose another slug.")
        return value

    def validate_date_published(self, value):
        # Empty only until the post goes live: BlogPost.save dates it the day it is published (blog_engine.new_drafts).
        value = (value or "").strip()
        if value and not _is_iso_date(value):
            raise serializers.ValidationError("Use a date like 2026-11-04, or leave it empty until the post goes live.")
        return value

    def _optional_date(self, value):
        value = (value or "").strip()
        if value and not _is_iso_date(value):
            raise serializers.ValidationError("Use a date like 2026-11-04, or leave it empty.")
        return value

    def validate_date_modified(self, value):
        return self._optional_date(value)

    def validate_updated_at(self, value):
        return self._optional_date(value)

    def validate_author_id(self, value):
        value = value.strip()
        if not SLUG_RE.fullmatch(value):
            raise serializers.ValidationError("Use an author profile slug, e.g. crackcms-editorial.")
        return value

    def validate_reviewed_by(self, value):
        value = (value or "").strip()
        if value and not SLUG_RE.fullmatch(value):
            raise serializers.ValidationError("Use a profile slug, e.g. crackcms-editorial, or leave it empty.")
        return value

    def validate_cover_image(self, value):
        value = (value or "").strip()
        if value and not is_safe_link(value):
            raise serializers.ValidationError("Use a path such as /blog/cover.png or an https:// URL.")
        return value

    # ── structured fields (JSON) ────────────────────────────────────────

    def validate_tags(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Must be a list of tags.")
        tags, seen = [], set()
        for index, tag in enumerate(value):
            if not isinstance(tag, str):
                raise serializers.ValidationError(f"Tag {index + 1} must be text.")
            tag = tag.strip()
            if not tag or tag.lower() in seen:
                continue
            if len(tag) > MAX_TAG_LENGTH:
                raise serializers.ValidationError(f"Tag {index + 1} is longer than {MAX_TAG_LENGTH} characters.")
            seen.add(tag.lower())
            tags.append(tag)
        if len(tags) > MAX_TAGS:
            raise serializers.ValidationError(f"At most {MAX_TAGS} tags.")
        return tags

    def validate_related_exam_paths(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Must be a list of paths.")
        paths = []
        for index, path in enumerate(value):
            if not isinstance(path, str) or not path.strip():
                raise serializers.ValidationError(f"Path {index + 1} is empty.")
            path = path.strip()
            if not (path.startswith("/") and is_safe_link(path)):
                raise serializers.ValidationError(f"Path {index + 1} must be a site path such as /cms.")
            paths.append(path)
        return paths

    def validate_primary_cta(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Must be an object with a label and a link.")
        data = dict(value)
        # The frontend type spells these eventName / eventParams; store one spelling.
        for camel, snake in (("eventName", "event_name"), ("eventParams", "event_params")):
            if camel in data:
                data.setdefault(snake, data.pop(camel))
        unknown = sorted(set(data) - {"label", "href", "event_name", "event_params"})
        if unknown:
            raise serializers.ValidationError(f"Unknown field(s) {', '.join(unknown)}.")
        label = data.get("label") or ""
        href = data.get("href") or ""
        if not isinstance(label, str) or not isinstance(href, str):
            raise serializers.ValidationError("The label and the link must be text.")
        label, href = label.strip(), href.strip()
        if not label and not href and not data.get("event_name") and not data.get("event_params"):
            return {}
        if not label or not href:
            raise serializers.ValidationError("Give both a button label and a link (or neither).")
        if not is_safe_link(href):
            raise serializers.ValidationError("The link must be a site path such as /questions or an https:// URL.")
        cta = {"label": label, "href": href}
        event_name = data.get("event_name") or ""
        if event_name:
            if not isinstance(event_name, str) or not EVENT_NAME_RE.fullmatch(event_name.strip()):
                raise serializers.ValidationError("The event name uses lowercase letters, digits and _.")
            cta["event_name"] = event_name.strip()
        params = data.get("event_params")
        if params not in (None, {}, ""):
            if not isinstance(params, dict) or not all(
                    isinstance(k, str) and isinstance(v, (str, int, float, bool)) for k, v in params.items()):
                raise serializers.ValidationError("Event parameters must map names to text, numbers or true/false.")
            cta["event_params"] = params
        return cta

    def validate_faqs(self, value):
        return [{"q": _text(item, "q", "the question", i), "a": _text(item, "a", "the answer", i)}
                for i, item in enumerate(_items(value, {"q", "a"}))]

    def validate_toc(self, value):
        toc = []
        for i, item in enumerate(_items(value, {"id", "label"})):
            anchor = _text(item, "id", "the anchor id", i)
            if not ANCHOR_RE.fullmatch(anchor):
                raise serializers.ValidationError(f"Item {i + 1}: the anchor id uses lowercase letters, digits and hyphens.")
            toc.append({"id": anchor, "label": _text(item, "label", "the label", i)})
        return toc

    def validate_references(self, value):
        references = []
        for i, item in enumerate(_items(value, {"label", "url", "published"})):
            reference = {"label": _text(item, "label", "the label", i)}
            url = _text(item, "url", "the link", i, required=False)
            if url:
                if not re.fullmatch(r"https?://\S+", url, flags=re.IGNORECASE):
                    raise serializers.ValidationError(f"Item {i + 1}: the link must start with https:// or http://.")
                reference["url"] = url
            published = _text(item, "published", "the publication date", i, required=False)
            if published:
                reference["published"] = published
            references.append(reference)
        return references

    def validate_revision_log(self, value):
        # A "review" line is written by the medical-review action (blog_engine.editorial.record_medical_review);
        # an editor may keep, reorder or delete one, never type a new one.
        recorded = {(e.get("date"), e.get("note")) for e in (getattr(self.instance, "revision_log", None) or [])
                    if isinstance(e, dict) and e.get("kind") == "review"}
        log = []
        for i, item in enumerate(_items(value, {"date", "note", "kind"})):
            day = _text(item, "date", "the date", i)
            if not _is_iso_date(day):
                raise serializers.ValidationError(f"Item {i + 1}: use a date like 2026-11-04.")
            entry = {"date": day, "note": _text(item, "note", "the note", i)}
            kind = _text(item, "kind", "the kind", i, required=False)
            if kind and kind not in REVISION_KINDS:
                raise serializers.ValidationError(f"Item {i + 1}: the kind is one of {', '.join(REVISION_KINDS)}.")
            if kind == "review" and (entry["date"], entry["note"]) not in recorded:
                raise serializers.ValidationError(
                    f"Item {i + 1}: a medical review is recorded with the review action, not typed into the history.")
            if kind and kind != "update":
                entry["kind"] = kind
            log.append(entry)
        return log

    # ── whole post ──────────────────────────────────────────────────────

    def validate(self, attrs):
        instance = self.instance
        try:
            attrs = check_status_change(instance, attrs)
        except EditorialError as exc:
            raise serializers.ValidationError({"editorial_status": str(exc)}) from exc
        published = attrs.get("is_published", instance.is_published if instance else True)
        body = attrs.get("body", instance.body if instance else "")
        if published and is_placeholder_body(body):
            raise serializers.ValidationError({"is_published": PUBLISH_NEEDS_BODY})
        if ("date_published" in attrs and not attrs["date_published"] and instance is not None
                and instance.is_published and (instance.date_published or "").strip()):
            raise serializers.ValidationError({"date_published": "A live article keeps its publication date."})
        return attrs


class BlogPostListSerializer(_BodyStatsFields, _EditorialFields, serializers.ModelSerializer):
    """Summary of a post: admin list rows and the public catalog (no body or lists)."""

    is_stub = serializers.SerializerMethodField(
        help_text="The body is empty or the old seed placeholder: never shown publicly.")
    is_thin = serializers.SerializerMethodField(
        help_text="Fewer than blog_engine.text_stats.THIN_POST_WORDS words: a post to expand.")

    class Meta:
        model = BlogPost
        fields = [
            "id",
            "slug",
            "title",
            "description",
            "excerpt",
            "cover_image",
            "category",
            "subcategory",
            "tags",
            "difficulty",
            "author_id",
            "reviewed_by",
            "author",
            "author_role",
            "date_published",
            "date_modified",
            "updated_at",
            "reading_time",
            "word_count",
            "pinned",
            "trending",
            "is_published",
            "editorial_status",
            "article_type",
            "ai_assisted",
            "medical_review",
            "medical_review_state",
            "review_due_on",
            "is_stub",
            "is_thin",
            "created_at",
            "updated",
        ]
        read_only_fields = fields

    def get_is_stub(self, obj) -> bool:
        return is_placeholder_body(obj.body)

    def get_is_thin(self, obj) -> bool:
        return is_thin(obj.body_word_count)
