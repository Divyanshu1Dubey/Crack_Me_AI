"""Editorial API of the blog (blog_engine.editorial): proposed revisions, medical reviewers, article feedback.

    GET  /api/blog/revisions/                 admin: proposals (?status=proposed|applied|..., ?post=<id>, ?search=)
    GET  /api/blog/revisions/<id>/            admin: one proposal with its text and the post's current text
    POST /api/blog/revisions/<id>/apply/      admin: {note?} copy it into the post (public revision history line)
    POST /api/blog/revisions/<id>/reject/     admin: {note?}
    POST /api/blog/revisions/<id>/revert/     admin: {note?} put back the text an applied revision replaced
    GET  /api/blog/reviewers/                 public: verified, consenting reviewers; admins: every reviewer
    POST /api/blog/feedback/                  public: {slug, helpful, reason?, comment?} (throttled, no IP stored)
    GET  /api/blog/feedback-reports/          admin: answers (?post=<id>, ?helpful=, ?resolved=)
    POST /api/blog/feedback-reports/<id>/resolve/  admin
    GET  /api/blog/feedback-reports/summary/  admin: yes / no / open reports per post
    POST /api/blog/tool-feedback/             public: {tool, helpful, reason?, comment?} for a /tools page (same rules)
    GET  /api/blog/tool-feedback-reports/     admin: answers (?tool=<slug>, ?helpful=, ?resolved=)
    POST /api/blog/tool-feedback-reports/<id>/resolve/  admin
    GET  /api/blog/tool-feedback-reports/summary/  admin: yes / no / open reports per tool

The medical review of a post is recorded with POST/DELETE /api/blog/posts/<id>/medical-review/ (views.py).
"""
from __future__ import annotations

from django.db.models import Count, Q
from rest_framework import mixins, permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .editorial import (
    NEW_DRAFT_SOURCE_PREFIX,
    REVISION_FIELDS,
    EditorialError,
    apply_revision,
    is_new_article,
    reject_revision,
    revert_revision,
)
from .editorial_options import FEEDBACK_COMMENT_MAX, FEEDBACK_REASON_CHOICES
from .models import BlogFeedback, BlogPost, BlogPostRevision, MedicalReviewer, ToolFeedback
from .tool_catalog import TOOL_SLUGS
from .views import BlogAdminPermission, is_blog_admin, public_posts


def _admin_name(user) -> str:
    if user is None:
        return ""
    return (user.get_full_name() or "").strip() or f"Admin #{user.pk}"


# ── revisions ──────────────────────────────────────────────────────────────


class BlogPostRevisionSerializer(serializers.ModelSerializer):
    post_slug = serializers.CharField(source="post.slug", read_only=True)
    post_title = serializers.CharField(source="post.title", read_only=True)
    post_is_published = serializers.BooleanField(source="post.is_published", read_only=True)
    post_word_count = serializers.IntegerField(source="post.body_word_count", read_only=True)
    post_category = serializers.CharField(source="post.category", read_only=True)
    title = serializers.SerializerMethodField()
    references_count = serializers.SerializerMethodField()
    faqs_count = serializers.SerializerMethodField()
    decided_by_name = serializers.SerializerMethodField()
    is_new_article = serializers.SerializerMethodField()

    class Meta:
        model = BlogPostRevision
        fields = ["id", "post", "post_slug", "post_title", "post_is_published", "post_word_count", "post_category",
                  "status", "source", "is_new_article", "title", "word_count", "references_count", "faqs_count",
                  "notes", "ai_assisted", "created_at", "decided_at", "decided_by_name", "decision_note"]
        read_only_fields = fields

    def get_is_new_article(self, obj) -> bool:
        return is_new_article(obj)

    def get_title(self, obj) -> str:
        return str((obj.content or {}).get("title") or obj.post.title)

    def get_references_count(self, obj) -> int:
        return len((obj.content or {}).get("references") or [])

    def get_faqs_count(self, obj) -> int:
        return len((obj.content or {}).get("faqs") or [])

    def get_decided_by_name(self, obj) -> str:
        return _admin_name(obj.decided_by)


class BlogPostRevisionDetailSerializer(BlogPostRevisionSerializer):
    current = serializers.SerializerMethodField(help_text="The post's current values of the revised fields.")

    class Meta(BlogPostRevisionSerializer.Meta):
        fields = BlogPostRevisionSerializer.Meta.fields + ["content", "previous_content", "sources_checked", "current"]
        read_only_fields = fields

    def get_current(self, obj) -> dict:
        return {name: getattr(obj.post, name) for name in REVISION_FIELDS}


class BlogPostRevisionViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [BlogAdminPermission]
    queryset = BlogPostRevision.objects.select_related("post", "decided_by")

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        state = (params.get("status") or "").strip()
        if state:
            qs = qs.filter(status=state)
        post = (params.get("post") or "").strip()
        if post.isdigit():
            qs = qs.filter(post_id=int(post))
        search = (params.get("search") or "").strip()[:100]
        if search:
            qs = qs.filter(Q(post__slug__icontains=search) | Q(post__title__icontains=search))
        kind = (params.get("kind") or "").strip()
        if kind == "new":        # the first text of a new article (seed_data/drafts/)
            qs = qs.filter(source__startswith=NEW_DRAFT_SOURCE_PREFIX)
        elif kind == "rewrite":  # a new version of an existing article
            qs = qs.exclude(source__startswith=NEW_DRAFT_SOURCE_PREFIX)
        return qs

    def get_serializer_class(self):
        return BlogPostRevisionDetailSerializer if self.action != "list" else BlogPostRevisionSerializer

    def _decide(self, request, pk, decide):
        self.get_object()  # 404 for an unknown id
        note = request.data.get("note") if isinstance(request.data, dict) else ""
        try:
            revision = decide(int(pk), request.user, str(note or "")[:500])
        except EditorialError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_409_CONFLICT)
        revision = self.get_queryset().get(pk=revision.pk)
        return Response(BlogPostRevisionDetailSerializer(revision).data)

    @action(detail=True, methods=["post"])
    def apply(self, request, pk=None):
        return self._decide(request, pk, apply_revision)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self._decide(request, pk, reject_revision)

    @action(detail=True, methods=["post"])
    def revert(self, request, pk=None):
        return self._decide(request, pk, revert_revision)

    @action(detail=False, methods=["get"])
    def counts(self, request):
        rows = BlogPostRevision.objects.values("status").annotate(n=Count("id"))
        return Response({row["status"]: row["n"] for row in rows})


# ── medical reviewers ──────────────────────────────────────────────────────


class MedicalReviewerSerializer(serializers.ModelSerializer):
    reviewed_posts = serializers.SerializerMethodField()
    is_public = serializers.BooleanField(read_only=True)

    class Meta:
        model = MedicalReviewer
        # verification_notes stay in Django admin.
        fields = ["id", "slug", "name", "qualifications", "specialty", "registration", "bio", "profile_url",
                  "identity_verified_on", "is_public", "reviewed_posts"]
        read_only_fields = fields

    def get_reviewed_posts(self, obj) -> list:
        posts = public_posts(obj.reviewed_posts.all()).order_by("-medically_reviewed_on")
        return [{"slug": p.slug, "title": p.title, "reviewed_on": p.medically_reviewed_on.isoformat()}
                for p in posts if p.medical_review_is_current]


class MedicalReviewerViewSet(viewsets.ReadOnlyModelViewSet):
    """Public: the reviewers readers may see (verified, consenting, active). Admins: every reviewer."""

    serializer_class = MedicalReviewerSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = "slug"
    pagination_class = None

    def get_queryset(self):
        qs = MedicalReviewer.objects.all()
        if not is_blog_admin(self.request.user):
            qs = qs.filter(identity_verified_on__isnull=False, consent_to_publish=True, is_active=True)
        return qs


# ── article feedback ───────────────────────────────────────────────────────

REASONS = {value for value, _label in FEEDBACK_REASON_CHOICES}


class BlogFeedbackSerializer(serializers.ModelSerializer):
    post_slug = serializers.CharField(source="post.slug", read_only=True)
    post_title = serializers.CharField(source="post.title", read_only=True)

    class Meta:
        model = BlogFeedback
        fields = ["id", "post", "post_slug", "post_title", "helpful", "reason", "comment", "resolved", "created_at"]
        read_only_fields = fields


def _feedback_answer(data, what: str):
    """(helpful, reason, comment) of a reader's answer about an article or a tool, or a 400 response."""
    helpful = data.get("helpful")
    if not isinstance(helpful, bool):
        return Response({"detail": f"Say whether the {what} helped (true or false)."},
                        status=status.HTTP_400_BAD_REQUEST)
    reason = str(data.get("reason") or "").strip()
    if reason and reason not in REASONS:
        return Response({"detail": "Unknown reason."}, status=status.HTTP_400_BAD_REQUEST)
    comment = str(data.get("comment") or "").strip()
    if len(comment) > FEEDBACK_COMMENT_MAX:
        return Response({"detail": f"Keep the comment under {FEEDBACK_COMMENT_MAX} characters."},
                        status=status.HTTP_400_BAD_REQUEST)
    return helpful, reason, comment


class BlogFeedbackCreateView(APIView):
    """A reader's answer to "Was this helpful?" (optionally a reason and a comment). Anonymous: no session, token
    or IP address is stored, so an expired sign-in can never block it; ScopedRateThrottle limits it per address."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "blog_feedback"

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        if str(data.get("website") or "").strip():  # honeypot: a bot filled the hidden field
            return Response({"ok": True}, status=status.HTTP_201_CREATED)
        slug = str(data.get("slug") or "").strip()[:200]
        answer = _feedback_answer(data, "article")
        if isinstance(answer, Response):
            return answer
        helpful, reason, comment = answer
        post = public_posts(BlogPost.objects.all()).filter(slug=slug).first()
        if post is None:
            return Response({"detail": "Article not found."}, status=status.HTTP_404_NOT_FOUND)
        BlogFeedback.objects.create(post=post, helpful=helpful, reason=reason, comment=comment)
        return Response({"ok": True}, status=status.HTTP_201_CREATED)


class BlogFeedbackViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Blog admins read and resolve readers' answers (BlogFeedbackCreateView takes them)."""

    serializer_class = BlogFeedbackSerializer
    queryset = BlogFeedback.objects.select_related("post")
    permission_classes = [BlogAdminPermission]

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        post = (params.get("post") or "").strip()
        if post.isdigit():
            qs = qs.filter(post_id=int(post))
        for name in ("helpful", "resolved"):
            value = (params.get(name) or "").strip().lower()
            if value in ("true", "false"):
                qs = qs.filter(**{name: value == "true"})
        return qs

    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        item = self.get_object()
        item.resolved = True
        item.save(update_fields=["resolved"])
        return Response(BlogFeedbackSerializer(item).data)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        rows = (BlogFeedback.objects.values("post_id", "post__slug", "post__title")
                .annotate(yes=Count("id", filter=Q(helpful=True)), no=Count("id", filter=Q(helpful=False)),
                          open=Count("id", filter=Q(resolved=False) & (Q(helpful=False) | ~Q(comment=""))))
                .order_by("-no", "-open", "post__slug"))
        return Response([{"post": r["post_id"], "slug": r["post__slug"], "title": r["post__title"],
                          "yes": r["yes"], "no": r["no"], "open": r["open"]} for r in rows])


# ── tool feedback ──────────────────────────────────────────────────────────


class ToolFeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = ToolFeedback
        fields = ["id", "tool_slug", "helpful", "reason", "comment", "resolved", "created_at"]
        read_only_fields = fields


class ToolFeedbackCreateView(APIView):
    """"Was this tool helpful?" on a /tools page: the same rules as article feedback (anonymous, honeypot, throttled
    in the same per-address bucket), for the tools of tool_catalog.TOOL_SLUGS only."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "blog_feedback"

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        if str(data.get("website") or "").strip():  # honeypot
            return Response({"ok": True}, status=status.HTTP_201_CREATED)
        tool = str(data.get("tool") or "").strip()[:80]
        if tool not in TOOL_SLUGS:
            return Response({"detail": "Tool not found."}, status=status.HTTP_404_NOT_FOUND)
        answer = _feedback_answer(data, "tool")
        if isinstance(answer, Response):
            return answer
        helpful, reason, comment = answer
        ToolFeedback.objects.create(tool_slug=tool, helpful=helpful, reason=reason, comment=comment)
        return Response({"ok": True}, status=status.HTTP_201_CREATED)


class ToolFeedbackViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Blog admins read and resolve readers' answers about the tools."""

    serializer_class = ToolFeedbackSerializer
    queryset = ToolFeedback.objects.all()
    permission_classes = [BlogAdminPermission]

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        tool = (params.get("tool") or "").strip()[:80]
        if tool:
            qs = qs.filter(tool_slug=tool)
        for name in ("helpful", "resolved"):
            value = (params.get(name) or "").strip().lower()
            if value in ("true", "false"):
                qs = qs.filter(**{name: value == "true"})
        return qs

    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        item = self.get_object()
        item.resolved = True
        item.save(update_fields=["resolved"])
        return Response(ToolFeedbackSerializer(item).data)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        rows = (ToolFeedback.objects.values("tool_slug")
                .annotate(yes=Count("id", filter=Q(helpful=True)), no=Count("id", filter=Q(helpful=False)),
                          open=Count("id", filter=Q(resolved=False) & (Q(helpful=False) | ~Q(comment=""))))
                .order_by("-no", "-open", "tool_slug"))
        return Response([{"tool": r["tool_slug"], "yes": r["yes"], "no": r["no"], "open": r["open"]} for r in rows])
