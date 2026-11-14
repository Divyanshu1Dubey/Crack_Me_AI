"""GET /api/analytics/admin/content-metrics/ (staff, like the dashboard data): the "Content and trust" panel of
/admin/analytics-dashboard.

Every number is a count read straight from a table (blog posts and their proposals, reader feedback, confirmed
newsletter sign-ups, job listings and watched official sources): nothing is estimated and no personal data (no
e-mail address, no account) leaves the database. Search Console is not connected to the site, so search
impressions, clicks and positions are reported as unavailable instead of guessed.
"""
from __future__ import annotations

from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

SEARCH_CONSOLE_NOTE = ('Google Search Console is not connected, so search impressions, clicks, click-through rate and '
                       'positions are not shown. Connect it (or import its export) before reporting search results.')


def _feedback(model) -> dict:
    return model.objects.aggregate(
        yes=Count('id', filter=Q(helpful=True)), no=Count('id', filter=Q(helpful=False)),
        open=Count('id', filter=Q(resolved=False) & (Q(helpful=False) | ~Q(comment=''))))


def blog_metrics() -> dict:
    from blog_engine.models import BlogFeedback, BlogPost, BlogPostRevision, NewsletterSubscriber, ToolFeedback
    from blog_engine.review_schedule import is_review_due
    from blog_engine.text_stats import THIN_POST_WORDS
    from blog_engine.views import public_posts

    live = list(public_posts(BlogPost.objects.all()).select_related('medical_reviewer'))
    revisions = dict(BlogPostRevision.objects.values_list('status').annotate(n=Count('id')))
    subscribed = NewsletterSubscriber.objects.filter(confirmed_at__isnull=False, unsubscribed_at__isnull=True)
    topics = list(subscribed.values_list('topics', flat=True))
    return {
        'articles': {
            'published': len(live),
            'drafts': BlogPost.objects.filter(is_published=False).count(),
            'thin_published': sum(1 for p in live if p.body_word_count < THIN_POST_WORDS),
            'review_due': sum(1 for p in live if is_review_due(p)),
            'medically_reviewed': sum(1 for p in live if p.medical_review_is_current),
            'ai_assisted': sum(1 for p in live if p.ai_assisted),
            'corrections_logged': sum(1 for p in live for line in (p.revision_log or [])
                                      if isinstance(line, dict) and line.get('kind') == 'correction'),
        },
        'proposals': {name: revisions.get(name, 0) for name in ('proposed', 'applied', 'rejected', 'superseded', 'reverted')},
        'feedback': {'articles': _feedback(BlogFeedback), 'tools': _feedback(ToolFeedback)},
        'newsletter': {
            'confirmed': len(topics),
            'awaiting_confirmation': NewsletterSubscriber.objects.filter(
                confirmed_at__isnull=True, unsubscribed_at__isnull=True).count(),
            'by_topic': {topic: sum(1 for chosen in topics if topic in (chosen or [])) for topic in ('cms', 'jobs', 'articles')},
        },
    }


def jobs_metrics(now=None) -> dict:
    from jobs.models import Job, OfficialSource
    from jobs.official_sources import public_filter, verify_max_age_days

    now = now or timezone.now()
    stale = Q(last_verified_at__isnull=True) | Q(last_verified_at__lt=now - timedelta(days=verify_max_age_days()))
    open_deadline = Q(expires_at__isnull=True) | Q(expires_at__gte=now)
    sources = list(OfficialSource.objects.filter(is_active=True))
    return {
        'public_openings': Job.objects.filter(public_filter(now)).count(),
        'approved_needing_reverification': Job.objects.filter(status='approved', is_active=True).filter(open_deadline).filter(stale).count(),
        'drafts': Job.objects.filter(status='draft').count(),
        'sources_watched': len(sources),
        'sources_needing_review': sum(1 for s in sources if s.needs_review),
        'sources_with_errors': sum(1 for s in sources if s.last_status.startswith('error')),
    }


class ContentMetricsView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        now = timezone.now()
        return Response({
            'generated_at': now.isoformat(),
            **blog_metrics(),
            'jobs': jobs_metrics(now),
            'search_console': {'connected': False, 'note': SEARCH_CONSOLE_NOTE},
        })
