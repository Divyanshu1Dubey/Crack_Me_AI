from django.conf import settings
from django.db import models
from django.utils import timezone

from .editorial_options import (
    ARTICLE_TYPE_CHOICES,
    EDITORIAL_STATUS_CHOICES,
    FEEDBACK_COMMENT_MAX,
    FEEDBACK_REASON_CHOICES,
    LIVE_STATUSES,
    infer_article_type,
)
from .text_stats import count_words, is_thin, reading_time_label


def synced_status(is_published: bool, status: str) -> str:
    """The editorial status that agrees with ``is_published``: a live post is 'published' or 'needs_update',
    a post readers cannot see is in one of the other states."""
    live = status in LIVE_STATUSES
    if is_published and not live:
        return "published"
    if not is_published and live:
        return "draft"
    return status


class MedicalReviewer(models.Model):
    """A doctor who reviews blog articles (blog_engine.editorial).

    Created by the owner in Django admin after checking the person's identity and medical registration, and only
    with their consent to be named. A review is shown on an article only while ``is_public`` (verified, consenting,
    active): CrackCMS never shows a reviewer it has not verified.
    """

    slug = models.SlugField(max_length=120, unique=True)
    name = models.CharField(max_length=200, help_text="Full name as registered, e.g. Dr Asha Rao.")
    qualifications = models.CharField(max_length=300, help_text="Degrees as verified, e.g. MBBS, MD (General Medicine).")
    specialty = models.CharField(max_length=200)
    registration = models.CharField(
        max_length=200, blank=True, default="",
        help_text="What the reviewer agreed to show about their registration, e.g. 'Registered with the Kerala "
                  "State Medical Council'. Leave empty rather than guess.")
    bio = models.TextField(blank=True, default="", max_length=600)
    profile_url = models.CharField(max_length=500, blank=True, default="",
                                   help_text="A public profile (institution page, professional profile).")
    identity_verified_on = models.DateField(
        null=True, blank=True,
        help_text="When the owner checked the person's identity, qualifications and registration.")
    consent_to_publish = models.BooleanField(
        default=False, help_text="The reviewer agreed to be named on the articles they review.")
    is_active = models.BooleanField(default=True)
    verification_notes = models.TextField(
        blank=True, default="", help_text="Internal: how identity and registration were checked. Never shown.")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    @property
    def is_public(self) -> bool:
        return bool(self.identity_verified_on and self.consent_to_publish and self.is_active)


class BlogPost(models.Model):
    """A blog post: the source of truth of the public /blog pages.

    The Next.js site renders the published rows (``is_published`` and a real
    body) server-side with ISR, through ``GET /api/blog/posts/catalog/`` and
    ``/by-slug/<slug>/``; admins edit them at /admin/blog. Every field the
    static post type of frontend/src/lib/blog.ts has is stored here
    (structured parts as JSON); ``manage.py seed_blogs`` imports the static
    posts (frontend/src/content/blog).
    """

    DIFFICULTY_CHOICES = [
        ("beginner", "Beginner"),
        ("intermediate", "Intermediate"),
        ("advanced", "Advanced"),
    ]

    slug = models.SlugField(max_length=200, unique=True, db_index=True)
    title = models.CharField(max_length=300)
    description = models.TextField()
    excerpt = models.TextField()
    cover_image = models.CharField(max_length=500, blank=True, default="")
    category = models.CharField(max_length=100, db_index=True)
    subcategory = models.CharField(max_length=100, blank=True, default="")
    tags = models.JSONField(default=list, blank=True)
    difficulty = models.CharField(
        max_length=20, choices=DIFFICULTY_CHOICES, default="intermediate"
    )
    author_id = models.CharField(max_length=200, default="crackcms-editorial")
    reviewed_by = models.CharField(max_length=200, blank=True, default="")
    author = models.CharField(max_length=200)
    author_role = models.CharField(max_length=200)
    date_published = models.CharField(max_length=50)
    date_modified = models.CharField(max_length=50, blank=True, default="")
    updated_at = models.CharField(max_length=50, blank=True, default="")
    # The static seed's metadata, kept so seed_blogs' content hashes stay
    # stable; never shown (most seeded posts claimed ~2,000 words for a
    # ~100-word body). The site shows body_word_count and the reading time
    # derived from it (blog_engine.text_stats).
    reading_time = models.CharField(
        max_length=20, default="10 min",
        help_text="Seed metadata only; the site shows the reading time computed from the body.")
    word_count = models.IntegerField(
        null=True, blank=True, default=None,
        help_text="Seed metadata only; the site shows body_word_count.")
    body_word_count = models.PositiveIntegerField(
        default=0, editable=False,
        help_text="Words in the body (blog_engine.text_stats.count_words), set on every save. "
                  "The API reports it as word_count, with reading_time derived from it.")
    primary_cta = models.JSONField(default=dict, blank=True)
    related_exam_paths = models.JSONField(default=list, blank=True)
    faqs = models.JSONField(default=list, blank=True)
    toc = models.JSONField(default=list, blank=True)
    references = models.JSONField(default=list, blank=True)
    revision_log = models.JSONField(default=list, blank=True)
    body = models.TextField()
    prelude = models.TextField(blank=True, default="")
    outro = models.TextField(blank=True, default="")
    pinned = models.BooleanField(default=False)
    trending = models.BooleanField(default=False)
    is_published = models.BooleanField(default=True, db_index=True)
    # Editorial workflow (blog_engine.editorial). Not content: seeding.CONTENT_FIELDS leaves these out, so
    # seed_blogs' hashes are unchanged by them.
    editorial_status = models.CharField(
        max_length=32, choices=EDITORIAL_STATUS_CHOICES, default="draft", db_index=True,
        help_text="Where the post is in the editorial workflow. Always agrees with is_published "
                  "(synced_status): a live post is Published or Needs update.")
    article_type = models.CharField(max_length=32, choices=ARTICLE_TYPE_CHOICES, blank=True, default="")
    ai_assisted = models.BooleanField(
        default=False,
        help_text="The text was drafted with AI-assisted research (shown on the article). Set when an AI-assisted "
                  "revision is applied; editors may set it for their own posts.")
    medical_reviewer = models.ForeignKey(
        MedicalReviewer, null=True, blank=True, on_delete=models.PROTECT, related_name="reviewed_posts",
        help_text="Set only through the medical-review action, by an admin, after a real review.")
    medically_reviewed_on = models.DateField(null=True, blank=True)
    medical_review_hash = models.CharField(
        max_length=64, blank=True, default="", editable=False,
        help_text="review_content_hash of the version the reviewer read. The review is shown only while the "
                  "post still has that content.")
    medical_review_recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, editable=False,
        related_name="recorded_blog_reviews", help_text="The admin who recorded the review.")
    created_at = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        # Newest first; posts of the same day: the most recently created first
        # (``-id`` settles rows created in the same instant).
        ordering = ["-date_published", "-created_at", "-id"]
        verbose_name = "Blog Post"
        verbose_name_plural = "Blog Posts"

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        # Every save path that writes the body (the API, Django admin, seed_blogs'
        # creates) recounts it; a save of other fields only leaves it alone.
        update_fields = kwargs.get("update_fields")
        if update_fields is None or "body" in update_fields:
            self.body_word_count = count_words(self.body)
            if update_fields is not None:
                kwargs["update_fields"] = update_fields = {*update_fields, "body_word_count"}
        # The editorial status follows the publish state on every save path (toggle-publish, Django admin).
        if update_fields is None or {"is_published", "editorial_status"} & set(update_fields):
            self.editorial_status = synced_status(self.is_published, self.editorial_status)
            if update_fields is not None:
                kwargs["update_fields"] = {*update_fields, "editorial_status"}
        if update_fields is None and not self.article_type:
            self.article_type = infer_article_type(self.category, self.subcategory, self.slug)
        # A post that goes live without a publication date (an imported draft, blog_engine.new_drafts) is dated
        # the day it is published, never the day the draft was made.
        if self.is_published and not (self.date_published or "").strip() and (
                update_fields is None or {"is_published", "date_published"} & set(update_fields)):
            self.date_published = timezone.localdate().isoformat()
            if update_fields is not None:
                kwargs["update_fields"] = {*kwargs["update_fields"], "date_published"}
        # "Medically reviewed" lasts only while the review covers the text (an edit after it waits for a new one).
        if update_fields is None and self.editorial_status == "medically_reviewed" and not self.medical_review_is_current:
            self.editorial_status = "awaiting_medical_review"
        super().save(*args, **kwargs)

    @property
    def medical_review_is_current(self) -> bool:
        """A recorded review by a verified, consenting reviewer, of the content the post has now."""
        from .editorial import review_content_hash

        reviewer = self.medical_reviewer
        return bool(
            reviewer and reviewer.is_public and self.medically_reviewed_on and self.medical_review_hash
            and self.medical_review_hash == review_content_hash(self)
        )

    @property
    def reading_time_label(self) -> str:
        return reading_time_label(self.body_word_count)

    @property
    def is_thin(self) -> bool:
        return is_thin(self.body_word_count)


class GeneratedBlogDraft(models.Model):
    """One row per slug ``generate_pyq_blog_drafts`` created a draft for (blog_engine.pyq_drafts): a draft is created
    once, so one an editor deleted or renamed is not created again."""

    slug = models.SlugField(max_length=200, unique=True)
    kind = models.CharField(max_length=20, help_text="'paper' or 'term'")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["slug"]

    def __str__(self):
        return self.slug


class BlogSeedImport(models.Model):
    """One row per slug ``seed_blogs`` has handled: a static post it imported,
    or a row of the previous seed it unpublished.

    A static post is imported once: a post deleted or renamed in the admin
    is not re-created on the next deploy (``seed_blogs --restore`` does that
    on purpose), and an unpublished old-seed row is left to the admin.
    ``content_hash`` is the hash of the content seed_blogs last wrote for the
    slug (blog_engine.seeding.content_hash); while the row still hashes to it
    nobody has edited the post, so a changed static file may update it. Empty
    when the content was not written by seed_blogs (an admin's edit, a row an
    older seed wrote and an admin changed, an unpublished old-seed row).
    """

    slug = models.SlugField(max_length=200, unique=True)
    content_hash = models.CharField(max_length=64, blank=True, default="")
    imported_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["slug"]
        verbose_name = "Blog seed import"
        verbose_name_plural = "Blog seed imports"

    def __str__(self):
        return self.slug


class NewsletterSubscriber(models.Model):
    """A reader who asked for the CrackCMS newsletter (blog_engine.newsletter).

    Double opt-in: the row is created unconfirmed and a confirmation link is e-mailed; only a click on the
    confirmation page sets ``confirmed_at``. ``token`` confirms and unsubscribes (it is in every e-mail).
    Nothing here sends a newsletter: that stays an editor's decision.
    """

    TOPIC_CHOICES = [
        ("cms", "UPSC CMS updates and strategy"),
        ("jobs", "Verified government medical jobs"),
        ("articles", "New articles and tools"),
    ]

    email = models.EmailField(unique=True)
    topics = models.JSONField(default=list, blank=True)
    source = models.CharField(max_length=120, blank=True, default="", help_text="page the form was on")
    token = models.CharField(max_length=64, unique=True)
    consent_text = models.CharField(max_length=300)
    created_at = models.DateTimeField(auto_now_add=True)
    confirmation_sent_at = models.DateTimeField(null=True, blank=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    unsubscribed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.email

    @property
    def active(self) -> bool:
        return bool(self.confirmed_at and not self.unsubscribed_at)


class BlogPostRevision(models.Model):
    """A proposed new version of a post's article text (blog_engine.editorial).

    Proposals come from ``manage.py import_blog_revisions`` (the bundled research rewrites in
    seed_data/revisions/) or an editor. Nothing changes on the site until a blog admin applies one at
    /admin/blog/revisions: applying copies ``content`` into the post, keeps the post's previous text in
    ``previous_content`` (so it can be reverted) and adds a line to the post's public revision history.
    """

    STATUS_CHOICES = [
        ("proposed", "Proposed"),
        ("applied", "Applied"),
        ("rejected", "Rejected"),
        ("superseded", "Superseded"),
        ("reverted", "Reverted"),
    ]

    post = models.ForeignKey(BlogPost, on_delete=models.CASCADE, related_name="revisions")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="proposed", db_index=True)
    source = models.CharField(max_length=120, blank=True, default="",
                              help_text="Where the proposal came from, e.g. the bundled file name.")
    content = models.JSONField(help_text="The proposed values of blog_engine.editorial.REVISION_FIELDS.")
    content_hash = models.CharField(max_length=64)
    previous_content = models.JSONField(null=True, blank=True,
                                        help_text="The post's values of the same fields when it was applied.")
    notes = models.TextField(blank=True, default="", help_text="What changed and what an editor should check.")
    sources_checked = models.JSONField(default=list, blank=True)
    ai_assisted = models.BooleanField(default=False, help_text="Drafted with AI-assisted research.")
    word_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    decided_at = models.DateTimeField(null=True, blank=True)
    decided_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                   related_name="blog_revision_decisions")
    decision_note = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            # A proposal is imported once per post and content (a rejected one is not proposed again).
            models.UniqueConstraint(fields=["post", "content_hash"], name="blog_revision_unique_content"),
        ]

    def __str__(self):
        return f"{self.post.slug} ({self.status})"


class BlogFeedback(models.Model):
    """"Was this article helpful?" from a reader (editorial_views.BlogFeedbackCreateView): anonymous, with no IP
    address, account or e-mail."""

    post = models.ForeignKey(BlogPost, on_delete=models.CASCADE, related_name="feedback")
    helpful = models.BooleanField()
    reason = models.CharField(max_length=20, choices=FEEDBACK_REASON_CHOICES, blank=True, default="")
    comment = models.TextField(blank=True, default="", max_length=FEEDBACK_COMMENT_MAX)
    resolved = models.BooleanField(default=False, help_text="An editor has handled this report.")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Blog feedback"
        verbose_name_plural = "Blog feedback"

    def __str__(self):
        return f"{self.post.slug}: {'yes' if self.helpful else 'no'}"


class ToolFeedback(models.Model):
    """"Was this tool helpful?" on a /tools page (editorial_views.ToolFeedbackCreateView): anonymous, with no IP
    address, account or e-mail. `tool_slug` is one of tool_catalog.TOOL_SLUGS."""

    tool_slug = models.SlugField(max_length=80, db_index=True)
    helpful = models.BooleanField()
    reason = models.CharField(max_length=20, choices=FEEDBACK_REASON_CHOICES, blank=True, default="")
    comment = models.TextField(blank=True, default="", max_length=FEEDBACK_COMMENT_MAX)
    resolved = models.BooleanField(default=False, help_text="An editor has handled this report.")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Tool feedback"
        verbose_name_plural = "Tool feedback"

    def __str__(self):
        return f"{self.tool_slug}: {'yes' if self.helpful else 'no'}"
