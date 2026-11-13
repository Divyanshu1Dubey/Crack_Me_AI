"""Newsletter double opt-in (blog_engine.newsletter): sign-up, confirmation, unsubscribe, no address enumeration."""
from django.conf import settings
from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from blog_engine.models import NewsletterSubscriber

SUBSCRIBE = '/api/blog/newsletter/subscribe/'
CONFIRM = '/api/blog/newsletter/confirm/'
UNSUBSCRIBE = '/api/blog/newsletter/unsubscribe/'


@override_settings(FRONTEND_URL='https://cracklabs.example')
class NewsletterTests(TestCase):
    def setUp(self):
        cache.clear()  # the per-IP throttle counts across tests
        self.client = APIClient()

    def subscribe(self, **body):
        with self.captureOnCommitCallbacks(execute=True):
            return self.client.post(SUBSCRIBE, {'email': 'Reader@Example.com', **body}, format='json')

    def post(self, url, token):
        return self.client.post(url, {'token': token}, format='json')

    def test_subscribe_confirm_and_unsubscribe(self):
        r = self.subscribe(topics=['cms', 'not-a-topic'], source='/blog/upsc-cms-strategy')
        self.assertEqual(r.status_code, 200, r.data)
        sub = NewsletterSubscriber.objects.get(email='reader@example.com')  # stored lower-case
        self.assertIsNone(sub.confirmed_at)
        self.assertFalse(sub.active)
        self.assertEqual(sub.topics, ['cms'])
        self.assertEqual(sub.source, '/blog/upsc-cms-strategy')
        self.assertTrue(sub.consent_text.startswith('I agree'))
        self.assertEqual(len(mail.outbox), 1)
        body = mail.outbox[0].body
        self.assertIn(f'https://cracklabs.example/newsletter/confirm?token={sub.token}', body)
        self.assertIn(f'https://cracklabs.example/newsletter/unsubscribe?token={sub.token}', body)

        self.assertEqual(self.post(CONFIRM, sub.token).status_code, 200)
        sub.refresh_from_db()
        self.assertTrue(sub.active)
        self.assertEqual(self.post(UNSUBSCRIBE, sub.token).status_code, 200)
        sub.refresh_from_db()
        self.assertFalse(sub.active)
        self.assertEqual(self.post(CONFIRM, sub.token).status_code, 404)  # a confirmation after unsubscribing is void

    def test_no_topics_means_all_topics(self):
        self.subscribe()
        self.assertEqual(NewsletterSubscriber.objects.get().topics, ['articles', 'cms', 'jobs'])

    def test_the_answer_never_reveals_whether_an_address_is_known(self):
        first = self.subscribe()
        second = self.subscribe()
        self.assertEqual(first.data, second.data)
        self.assertEqual(len(mail.outbox), 1)  # pending: no second e-mail within 10 minutes
        NewsletterSubscriber.objects.update(confirmed_at=timezone.now())
        third = self.subscribe()
        self.assertEqual(third.data, first.data)
        self.assertEqual(len(mail.outbox), 1)  # confirmed: nothing to send
        self.assertEqual(NewsletterSubscriber.objects.count(), 1)

    def test_a_returning_reader_opts_in_again_with_a_new_token(self):
        self.subscribe()
        sub = NewsletterSubscriber.objects.get()
        old = sub.token
        self.post(CONFIRM, old)
        self.post(UNSUBSCRIBE, old)
        self.subscribe()
        sub.refresh_from_db()
        self.assertNotEqual(sub.token, old)
        self.assertIsNone(sub.confirmed_at)
        self.assertIsNone(sub.unsubscribed_at)
        self.assertEqual(len(mail.outbox), 2)
        self.assertEqual(self.post(CONFIRM, old).status_code, 404)  # the old link is dead
        self.assertEqual(self.post(CONFIRM, sub.token).status_code, 200)

    def test_invalid_address_honeypot_and_bad_tokens(self):
        self.assertEqual(self.subscribe(email='not-an-email').status_code, 400)
        r = self.subscribe(website='https://spam.example')
        self.assertEqual(r.status_code, 200)
        self.assertFalse(NewsletterSubscriber.objects.exists())
        self.assertEqual(len(mail.outbox), 0)
        self.assertEqual(self.post(CONFIRM, 'nope').status_code, 404)
        self.assertEqual(self.client.post(UNSUBSCRIBE, {}, format='json').status_code, 404)
        self.assertEqual(self.post(CONFIRM, 'x' * 65).status_code, 404)

    def test_the_throttle_scope_has_a_rate(self):
        self.assertIn('newsletter', settings.REST_FRAMEWORK['DEFAULT_THROTTLE_RATES'])
