import os
from datetime import date

from django.db.models import Count, Q
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.permissions import IsControlTowerAdmin
from crack_cms.filters import BoundedSearchFilter
from crack_cms.throttling import AnonRateThrottle, UserRateThrottle

from .editorial import EditorialError, clear_medical_review, record_medical_review
from .models import BlogFeedback, BlogPost, BlogPostRevision, MedicalReviewer
from .review_schedule import is_review_due
from .seeding import is_placeholder_body
from .serializers import PUBLISH_NEEDS_BODY, BlogPostListSerializer, BlogPostSerializer
from .text_stats import THIN_POST_WORDS

# Read-only actions anyone may call. Everyone but a blog admin sees published
# posts with a real body only; ``catalog`` (the public site's post list) and
# ``corrections`` are limited to those for everyone.
_PUBLIC_ACTIONS = {"list", "retrieve", "by_slug", "catalog", "corrections"}

# Who may see drafts and write: the control-tower admins the /admin pages
# gate on (role 'admin' or superuser) and staff accounts (the rule this API
# used before; QuestionImageViewSet combines the two the same way).
BlogAdminPermission = IsControlTowerAdmin | permissions.IsAdminUser


def is_blog_admin(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and (getattr(user, "is_admin", False) or user.is_superuser or user.is_staff)
    )


def public_posts(queryset):
    """Published posts with a real body: what the public blog may show."""
    return (
        queryset.filter(is_published=True)
        .exclude(body__iexact="full article content here.")
        .exclude(body__regex=r"^\s*$")
    )


class BlogReadThrottle(AnonRateThrottle):
    """Anonymous reads of the public blog API.

    The Next.js build and its ISR revalidation read the catalog and every
    post from one address; the project-wide anonymous rate (120/min) would
    answer part of a build with 429 (those pages would fall back to static
    copies). Override with DRF_THROTTLE_BLOG_READ or a 'blog_read' entry in
    DEFAULT_THROTTLE_RATES.
    """

    scope = "blog_read"

    def get_rate(self):
        return self.THROTTLE_RATES.get(self.scope) or os.getenv("DRF_THROTTLE_BLOG_READ", "1200/min")


class BlogPostViewSet(viewsets.ModelViewSet):
    """Blog posts: the source of truth of the public /blog pages.

    The Next.js site renders the published posts server-side with ISR
    (frontend/src/lib/blog.ts: ``catalog`` for lists, ``by-slug`` for a post);
    /admin/blog lists, creates, edits, (un)publishes and deletes them.

    * ``list`` / ``retrieve`` / ``by-slug``: public, published posts with a
      real body only; blog admins also see drafts. ``list`` takes
      ``?thin=true`` (under THIN_POST_WORDS words) / ``?thin=false`` and
      ``?ordering=body_word_count`` (shortest first).
    * ``catalog``: every published post (summary fields), unpaginated.
    * ``corrections``: the public corrections log, every "correction" line of
      the published posts' revision history, newest first.
    * ``facets``: admin totals, thin posts, posts due for review and
      categories for the filters. ``list`` also takes ``?review=due``.
    * writes and ``toggle-publish``: blog admins only.

    ``word_count`` / ``reading_time`` in every response are computed from the
    body (BlogPost.body_word_count); see blog_engine.text_stats.
    """

    queryset = BlogPost.objects.select_related("medical_reviewer")
    # BoundedSearchFilter: ?search= (open to anonymous callers) keeps at most
    # 10 distinct terms of up to 100 characters; each term is an ILIKE per
    # search field.
    filter_backends = [DjangoFilterBackend, BoundedSearchFilter, filters.OrderingFilter]
    filterset_fields = ["category", "difficulty", "is_published", "pinned", "trending", "author_id",
                        "editorial_status", "article_type"]
    search_fields = ["title", "slug", "body", "excerpt", "tags", "author", "category"]
    # body_word_count, not the seed's word_count column (never shown, mostly wrong).
    ordering_fields = ["date_published", "created_at", "updated", "title", "body_word_count"]

    def get_permissions(self):
        if self.action in _PUBLIC_ACTIONS:
            return [permissions.AllowAny()]
        return [BlogAdminPermission()]

    def get_throttles(self):
        if self.action in _PUBLIC_ACTIONS:
            return [BlogReadThrottle(), UserRateThrottle()]
        return super().get_throttles()

    def get_queryset(self):
        qs = super().get_queryset()
        if self.action in ("catalog", "corrections") or (
            self.action in _PUBLIC_ACTIONS and not is_blog_admin(self.request.user)
        ):
            qs = public_posts(qs)
        if self.action == "list":
            thin = (self.request.query_params.get("thin") or "").strip().lower()
            if thin in ("true", "1"):
                qs = qs.filter(body_word_count__lt=THIN_POST_WORDS)
            elif thin in ("false", "0"):
                qs = qs.filter(body_word_count__gte=THIN_POST_WORDS)
            if (self.request.query_params.get("review") or "").strip().lower() == "due":
                # Computed per post (review_schedule): a few hundred posts at most.
                qs = qs.filter(id__in=[post.id for post in qs if is_review_due(post)])
        return qs

    def get_serializer_class(self):
        if self.action in ("list", "catalog"):
            return BlogPostListSerializer
        return BlogPostSerializer

    @action(detail=False, methods=["get"], url_path="catalog")
    def catalog(self, request):
        """Every published post, newest first, without bodies (the public site's post list)."""
        rows = BlogPostListSerializer(self.get_queryset(), many=True).data
        return Response({"count": len(rows), "results": rows})

    @action(detail=False, methods=["get"], url_path="corrections")
    def corrections(self, request):
        """Every correction made to a published post (revision history lines of kind "correction"), newest first:
        the public corrections log (frontend /corrections)."""
        entries = []
        for post in self.get_queryset().values("slug", "title", "revision_log"):
            for line in post["revision_log"] or []:
                if isinstance(line, dict) and line.get("kind") == "correction" and line.get("date") and line.get("note"):
                    entries.append({"date": str(line["date"])[:10], "note": str(line["note"]),
                                    "slug": post["slug"], "title": post["title"]})
        entries.sort(key=lambda e: (e["date"], e["slug"]), reverse=True)
        return Response({"count": len(entries), "results": entries})

    @action(detail=False, methods=["get"], url_path="facets")
    def facets(self, request):
        """Totals and categories over every post, drafts included (the admin filters)."""
        posts = BlogPost.objects.all()
        total = posts.count()
        published = posts.filter(is_published=True).count()
        categories = (
            posts.values("category").annotate(count=Count("id")).order_by("-count", "category")
        )
        statuses = posts.values("editorial_status").annotate(count=Count("id"))
        types = posts.values("article_type").annotate(count=Count("id"))
        feedback = BlogFeedback.objects.aggregate(
            yes=Count("id", filter=Q(helpful=True)), no=Count("id", filter=Q(helpful=False)),
            open=Count("id", filter=Q(resolved=False) & (Q(helpful=False) | ~Q(comment=""))))
        return Response({
            "total": total,
            "published": published,
            "drafts": total - published,
            "thin": posts.filter(body_word_count__lt=THIN_POST_WORDS).count(),
            "thin_words": THIN_POST_WORDS,
            "categories": [{"name": row["category"], "count": row["count"]} for row in categories],
            "editorial_statuses": {row["editorial_status"]: row["count"] for row in statuses},
            "article_types": {row["article_type"]: row["count"] for row in types},
            "proposed_revisions": BlogPostRevision.objects.filter(status="proposed").count(),
            "medically_reviewed": sum(1 for post in posts.filter(medical_reviewer__isnull=False)
                                      .select_related("medical_reviewer") if post.medical_review_is_current),
            "review_due": sum(1 for post in posts.filter(is_published=True).select_related("medical_reviewer")
                              if is_review_due(post)),
            "feedback": feedback,
        })

    @action(detail=True, methods=["post", "delete"], url_path="medical-review")
    def medical_review(self, request, pk=None):
        """Record (POST {reviewer, reviewed_on, confirm: true}) or remove (DELETE) the doctor's review of the
        post's current text (blog_engine.editorial.record_medical_review)."""
        post = self.get_object()
        if request.method == "DELETE":
            clear_medical_review(post)
            return Response(BlogPostSerializer(post).data)
        data = request.data if isinstance(request.data, dict) else {}
        if data.get("confirm") is not True:
            return Response({"detail": "Confirm that the reviewer read this version of the article."},
                            status=status.HTTP_400_BAD_REQUEST)
        reviewer = MedicalReviewer.objects.filter(pk=data.get("reviewer")).first() \
            if str(data.get("reviewer") or "").isdigit() else None
        if reviewer is None:
            return Response({"detail": "Choose a reviewer."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            reviewed_on = date.fromisoformat(str(data.get("reviewed_on") or ""))
        except ValueError:
            return Response({"detail": "Give the review date, e.g. 2026-11-14."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            record_medical_review(post, reviewer, reviewed_on, request.user)
        except EditorialError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(BlogPostSerializer(post).data)

    @action(detail=True, methods=["post"], url_path="toggle-publish")
    def toggle_publish(self, request, pk=None):
        post = self.get_object()
        if not post.is_published and is_placeholder_body(post.body):
            return Response({"detail": PUBLISH_NEEDS_BODY}, status=status.HTTP_400_BAD_REQUEST)
        post.is_published = not post.is_published
        post.save(update_fields=["is_published", "updated"])
        return Response({
            "id": post.id,
            "is_published": post.is_published,
            "message": "Published" if post.is_published else "Unpublished",
        })

    @action(detail=False, methods=["get"], url_path="by-slug/(?P<slug>[^/.]+)")
    def by_slug(self, request, slug=None):
        post = self.get_queryset().filter(slug=slug).first()
        if not post:
            return Response({"detail": "Not found"}, status=status.HTTP_404_NOT_FOUND)
        return Response(BlogPostSerializer(post).data)
