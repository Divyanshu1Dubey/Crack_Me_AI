from django.contrib import admin

from .editorial import medical_review_state
from .models import (
    BlogFeedback,
    BlogPost,
    BlogPostRevision,
    BlogSeedImport,
    MedicalReviewer,
    NewsletterSubscriber,
    ToolFeedback,
    synced_status,
)


@admin.register(MedicalReviewer)
class MedicalReviewerAdmin(admin.ModelAdmin):
    """Doctors who review articles. Add one only after checking their identity, qualifications and registration,
    and with their consent to be named; an article shows the review only while the reviewer is public
    (verified + consenting + active). Reviews are recorded per article at /admin/blog."""

    list_display = ("name", "qualifications", "specialty", "identity_verified_on", "consent_to_publish",
                    "is_active", "public")
    list_filter = ("consent_to_publish", "is_active")
    search_fields = ("name", "slug", "specialty")
    prepopulated_fields = {"slug": ("name",)}

    @admin.display(boolean=True, description="Shown on articles")
    def public(self, obj):
        return obj.is_public


@admin.register(BlogPostRevision)
class BlogPostRevisionAdmin(admin.ModelAdmin):
    """Proposed article versions; apply, reject or revert them at /admin/blog/revisions (not here)."""

    list_display = ("post", "status", "source", "word_count", "created_at", "decided_at")
    list_filter = ("status", "source")
    search_fields = ("post__slug", "post__title")
    readonly_fields = [f.name for f in BlogPostRevision._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(BlogFeedback)
class BlogFeedbackAdmin(admin.ModelAdmin):
    list_display = ("post", "helpful", "reason", "short_comment", "resolved", "created_at")
    list_filter = ("helpful", "reason", "resolved")
    search_fields = ("post__slug", "comment")
    readonly_fields = ("post", "helpful", "reason", "comment", "created_at")
    list_editable = ("resolved",)

    def has_add_permission(self, request):
        return False

    @admin.display(description="Comment")
    def short_comment(self, obj):
        return (obj.comment[:80] + "…") if len(obj.comment) > 80 else obj.comment


@admin.register(ToolFeedback)
class ToolFeedbackAdmin(admin.ModelAdmin):
    list_display = ("tool_slug", "helpful", "reason", "short_comment", "resolved", "created_at")
    list_filter = ("helpful", "reason", "resolved")
    search_fields = ("tool_slug", "comment")
    readonly_fields = ("tool_slug", "helpful", "reason", "comment", "created_at")
    list_editable = ("resolved",)

    def has_add_permission(self, request):
        return False

    @admin.display(description="Comment")
    def short_comment(self, obj):
        return (obj.comment[:80] + "…") if len(obj.comment) > 80 else obj.comment


@admin.register(NewsletterSubscriber)
class NewsletterSubscriberAdmin(admin.ModelAdmin):
    """Read-mostly: subscribers manage themselves through the e-mailed links (blog_engine.newsletter)."""

    list_display = ("email", "topics", "source", "created_at", "confirmed_at", "unsubscribed_at")
    list_filter = ("confirmed_at", "unsubscribed_at")
    search_fields = ("email",)
    readonly_fields = ("email", "token", "consent_text", "source", "created_at", "confirmation_sent_at", "confirmed_at", "unsubscribed_at")

    def has_add_permission(self, request):
        return False  # a subscription needs the reader's own opt-in


def _set_published(queryset, published: bool) -> int:
    # save() per post: it keeps editorial_status in step with is_published (models.synced_status).
    count = 0
    for post in queryset:
        if post.is_published != published:
            post.is_published = published
            post.editorial_status = synced_status(published, post.editorial_status)
            post.save(update_fields=["is_published", "editorial_status", "updated"])
            count += 1
    return count


@admin.action(description="Publish selected posts")
def publish_posts(modeladmin, request, queryset):
    count = _set_published(queryset, True)
    modeladmin.message_user(request, f"{count} post(s) published.")


@admin.action(description="Unpublish selected posts")
def unpublish_posts(modeladmin, request, queryset):
    count = _set_published(queryset, False)
    modeladmin.message_user(request, f"{count} post(s) unpublished.")


@admin.register(BlogPost)
class BlogPostAdmin(admin.ModelAdmin):
    """The posts are edited at /admin/blog (the site's editor); this is the raw view."""

    list_display = [
        "title",
        "category",
        "author",
        "date_published",
        "is_published",
        "editorial_status",
        "pinned",
        "difficulty",
        "words",
    ]
    list_filter = ["category", "editorial_status", "article_type", "difficulty", "is_published", "pinned",
                   "date_published"]
    search_fields = ["title", "slug", "body", "excerpt", "tags", "author"]
    # word_count / reading_time: the seed's metadata, not shown on the site. The medical review is recorded at
    # /admin/blog (POST /api/blog/posts/<id>/medical-review/), which checks the reviewer and the reviewed text.
    # The editorial status is set at /admin/blog, where blog_engine.editorial.check_status_change applies
    # (never Medically reviewed without a recorded review); publishing here keeps it in step (synced_status).
    readonly_fields = ["created_at", "updated", "words", "reading_time", "word_count", "editorial_status",
                       "medical_reviewer", "medically_reviewed_on", "review_state"]
    actions = [publish_posts, unpublish_posts]
    list_editable = ["is_published", "pinned"]
    fieldsets = (
        ("Content", {
            "fields": ("title", "slug", "description", "excerpt", "body", "cover_image")
        }),
        ("Classification", {
            "fields": ("category", "subcategory", "tags", "difficulty")
        }),
        ("Author", {
            "fields": ("author_id", "reviewed_by", "author", "author_role", "date_published", "date_modified", "updated_at")
        }),
        ("Visibility", {
            "fields": ("is_published", "pinned", "trending", "words")
        }),
        ("Editorial workflow", {
            "fields": ("editorial_status", "article_type", "medical_reviewer", "medically_reviewed_on", "review_state")
        }),
        ("Extended Content", {
            "fields": ("primary_cta", "related_exam_paths", "faqs", "toc", "references", "revision_log", "prelude", "outro"),
            "classes": ("collapse",),
        }),
        ("Seed metadata (not shown on the site)", {
            "fields": ("reading_time", "word_count"),
            "classes": ("collapse",),
        }),
    )

    @admin.display(description="Words", ordering="body_word_count")
    def words(self, obj):
        thin = " (thin)" if obj.is_thin else ""
        return f"{obj.body_word_count} · {obj.reading_time_label}{thin}"

    @admin.display(description="Medical review")
    def review_state(self, obj):
        return {"none": "None recorded", "current": "Current (shown on the article)",
                "out_of_date": "Out of date: the article changed after the review",
                "hidden": "Hidden: the reviewer is not verified, consenting and active"}[medical_review_state(obj)]


@admin.register(BlogSeedImport)
class BlogSeedImportAdmin(admin.ModelAdmin):
    """Which static posts seed_blogs imported. Deleting a row lets the next
    deploy re-create that static post if it no longer exists."""

    list_display = ["slug", "content_hash", "imported_at", "updated_at"]
    search_fields = ["slug"]
    readonly_fields = ["slug", "content_hash", "imported_at", "updated_at"]

    def has_add_permission(self, request):
        return False
