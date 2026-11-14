"""GET /api/analytics/admin/content-metrics/ (analytics.content_metrics): staff only, counts straight from the tables,
no personal data, Search Console reported as not connected."""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from blog_engine.models import BlogFeedback, BlogPost, NewsletterSubscriber, ToolFeedback
from jobs.models import OfficialSource
from jobs.testing import published_job

User = get_user_model()
URL = '/api/analytics/admin/content-metrics/'
BODY = '## Overview\n\n' + ('Real article text about anaemia in pregnancy. ' * 300).strip()


def post(slug, **extra):
    values = {'title': slug.replace('-', ' '), 'description': 'd', 'excerpt': 'e', 'category': 'Medicine', 'author': 'Editors',
              'author_role': 'Editors', 'date_published': '2026-10-01', 'body': BODY, **extra}
    return BlogPost.objects.create(slug=slug, **values)


class ContentMetricsTests(TestCase):
    def test_staff_only(self):
        self.assertIn(APIClient().get(URL).status_code, (401, 403))
        student = APIClient()
        student.force_authenticate(User.objects.create_user(username='metrics_student', password='x-Strong-Pass-1'))
        self.assertEqual(student.get(URL).status_code, 403)

    def test_counts_come_from_the_tables(self):
        live = post('live-one', revision_log=[{'date': '2026-10-05', 'note': 'Fixed a value.', 'kind': 'correction'}],
                    ai_assisted=True)
        post('old-recruitment', article_type='recruitment_update', date_published='2020-01-01')
        post('a-draft', is_published=False)
        BlogFeedback.objects.create(post=live, helpful=False, comment='Wrong figure.')
        ToolFeedback.objects.create(tool_slug='anion-gap-calculator', helpful=True)
        NewsletterSubscriber.objects.create(email='reader@example.com', topics=['jobs', 'cms'], token='t1',
                                            confirmed_at=timezone.now())
        NewsletterSubscriber.objects.create(email='pending@example.com', topics=['articles'], token='t2')
        published_job(title='Medical Officer', hospital='Board', location='Delhi', description='Posts.')
        published_job(title='Old check', hospital='Board', location='Delhi', description='Posts.',
                      last_verified_at=timezone.now() - timedelta(days=400))
        OfficialSource.objects.create(name='Board', url='https://www.example.gov.in/recruitment.html',
                                      changed_at=timezone.now(), last_status='HTTP 200')

        staff = APIClient()
        staff.force_authenticate(User.objects.create_user(username='metrics_staff', password='x-Strong-Pass-1', is_staff=True))
        data = staff.get(URL).data
        self.assertEqual(data['articles']['published'], 2)
        self.assertEqual(data['articles']['drafts'], 1)
        self.assertEqual(data['articles']['review_due'], 1)
        self.assertEqual(data['articles']['ai_assisted'], 1)
        self.assertEqual(data['articles']['corrections_logged'], 1)
        self.assertEqual(data['articles']['medically_reviewed'], 0)
        self.assertEqual(data['feedback']['articles'], {'yes': 0, 'no': 1, 'open': 1})
        self.assertEqual(data['feedback']['tools'], {'yes': 1, 'no': 0, 'open': 0})
        self.assertEqual(data['newsletter'], {'confirmed': 1, 'awaiting_confirmation': 1,
                                              'by_topic': {'cms': 1, 'jobs': 1, 'articles': 0}})
        self.assertEqual(data['jobs']['public_openings'], 1)
        self.assertEqual(data['jobs']['approved_needing_reverification'], 1)
        self.assertEqual(data['jobs']['sources_watched'], 1)
        self.assertEqual(data['jobs']['sources_needing_review'], 1)
        self.assertFalse(data['search_console']['connected'])
        self.assertNotIn('reader@example.com', str(data))  # counts only
