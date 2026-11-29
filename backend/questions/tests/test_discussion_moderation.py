"""Reporting and blocking in question discussions, and AI-answer reports (Google Play's user-generated content and
AI-generated content policies): questions.views DiscussionReportView, DiscussionBlockAuthorView, BlockedUsersView,
BlockedUserDetailView, _discussion_queryset; questions.admin DiscussionReportAdmin; ai_engine.views AIFeedbackView;
accounts.account_deletion."""
from datetime import timedelta
from unittest import mock

from django.contrib import admin
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.account_deletion import delete_account
from accounts.models import Subscription
from ai_engine.models import AIFeedback
from questions.admin import DiscussionReportAdmin
from questions.models import Discussion, DiscussionReport, Question, Subject, UserBlock
from questions.views import DISCUSSION_REPORT_HIDE_AT

User = get_user_model()
LIST = '/api/questions/discussions/'


def _premium(user):
    now = timezone.now()
    Subscription.objects.create(user=user, plan='1_year', plan_display_name='1 Year', amount_paid=0,
                                status='active', starts_at=now, expires_at=now + timedelta(days=365))
    return user


class DiscussionModerationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        subject = Subject.objects.create(name='Medicine', code='MED', exam_type='cms')
        cls.question = Question.objects.create(
            exam_type='cms', exam_source='UPSC CMS', question_text='Which drug?', option_a='a', option_b='b',
            option_c='c', option_d='d', correct_answer='A', year=2024, subject=subject,
        )
        cls.author = _premium(User.objects.create_user(username='author', email='author@example.com', password='x'))
        cls.readers = [
            _premium(User.objects.create_user(username=f'reader{i}', email=f'reader{i}@example.com', password='x'))
            for i in range(DISCUSSION_REPORT_HIDE_AT + 1)
        ]
        cls.staff = User.objects.create_user(username='mod', email='mod@example.com', password='x', is_staff=True)

    def setUp(self):
        self.post = Discussion.objects.create(question=self.question, user=self.author, text='Rude post')

    def client_for(self, user):
        client = APIClient()
        client.force_authenticate(user)
        return client

    def ids_seen_by(self, user):
        res = self.client_for(user).get(LIST, {'question': self.question.pk})
        self.assertEqual(res.status_code, 200)
        data = res.data['results'] if isinstance(res.data, dict) else res.data
        return [row['id'] for row in data]

    def report(self, user, reason='abuse', pk=None):
        return self.client_for(user).post(f'{LIST}{pk or self.post.pk}/report/', {'reason': reason}, format='json')

    def test_a_report_needs_a_reason_and_cannot_be_about_your_own_post(self):
        self.assertEqual(self.report(self.readers[0], reason='because').data['code'], 'invalid_reason')
        self.assertEqual(self.report(self.author).data['code'], 'own_post')
        self.assertFalse(DiscussionReport.objects.exists())

    def test_one_report_per_learner_and_enough_reports_hide_the_post(self):
        first = self.report(self.readers[0])
        self.assertEqual((first.status_code, first.data['hidden']), (201, False))
        again = self.report(self.readers[0], reason='spam')
        self.assertEqual((again.status_code, again.data['already_reported']), (200, True))
        for reader in self.readers[1:DISCUSSION_REPORT_HIDE_AT]:
            last = self.report(reader)
        self.assertTrue(last.data['hidden'])
        self.post.refresh_from_db()
        self.assertTrue(self.post.is_hidden)
        # Hidden from other learners; its author and the moderators still see it.
        self.assertNotIn(self.post.pk, self.ids_seen_by(self.readers[-1]))
        self.assertIn(self.post.pk, self.ids_seen_by(self.author))
        self.assertIn(self.post.pk, self.ids_seen_by(self.staff))

    def test_a_moderator_can_keep_a_post_and_new_reports_count_from_zero(self):
        for reader in self.readers[:DISCUSSION_REPORT_HIDE_AT]:
            self.report(reader)
        model_admin = DiscussionReportAdmin(DiscussionReport, admin.site)
        with mock.patch.object(model_admin, 'message_user'):
            model_admin.keep_posts(None, DiscussionReport.objects.filter(discussion=self.post))
        self.post.refresh_from_db()
        self.assertFalse(self.post.is_hidden)
        self.assertEqual(set(DiscussionReport.objects.values_list('status', flat=True)), {'kept'})
        self.assertEqual(self.report(self.readers[-1]).data['hidden'], False)
        with mock.patch.object(model_admin, 'message_user'):
            model_admin.hide_posts(None, DiscussionReport.objects.filter(discussion=self.post))
        self.post.refresh_from_db()
        self.assertTrue(self.post.is_hidden)

    def test_blocking_hides_every_post_and_reply_by_that_learner_until_unblocked(self):
        reader, other = self.readers[0], self.readers[1]
        thread = Discussion.objects.create(question=self.question, user=other, text='Good thread')
        Discussion.objects.create(question=self.question, user=self.author, parent=thread, text='Rude reply')
        Discussion.objects.create(question=self.question, user=other, parent=thread, text='Fine reply')
        client = self.client_for(reader)

        self.assertEqual(client.post(f'{LIST}{self.post.pk}/block/').status_code, 201)
        # The post is gone for the blocker now, so it cannot be blocked (or reported) again.
        self.assertEqual(client.post(f'{LIST}{self.post.pk}/block/').status_code, 404)
        self.assertEqual(self.ids_seen_by(reader), [thread.pk])
        replies = client.get(f'{LIST}{thread.pk}/replies/').data
        replies = replies['results'] if isinstance(replies, dict) else replies
        self.assertEqual([r['text'] for r in replies], ['Fine reply'])
        listed = client.get(LIST, {'question': self.question.pk}).data
        listed = listed['results'] if isinstance(listed, dict) else listed
        self.assertEqual(listed[0]['reply_count'], 1)
        self.assertEqual(listed[0]['is_own'], False)
        # The author cannot see who blocked them, and others still see the author's posts.
        self.assertIn(self.post.pk, self.ids_seen_by(other))

        blocked = client.get('/api/questions/blocked-users/').data
        self.assertEqual([row['blocked'] for row in blocked], [self.author.pk])
        self.assertEqual(client.delete(f'/api/questions/blocked-users/{self.author.pk}/').status_code, 204)
        self.assertEqual(client.delete(f'/api/questions/blocked-users/{self.author.pk}/').status_code, 404)
        self.assertIn(self.post.pk, self.ids_seen_by(reader))

    def test_you_cannot_block_yourself(self):
        res = self.client_for(self.author).post(f'{LIST}{self.post.pk}/block/')
        self.assertEqual((res.status_code, res.data['code']), (400, 'own_post'))
        self.assertFalse(UserBlock.objects.exists())

    def test_deleting_an_account_removes_its_reports_and_blocks(self):
        reader = self.readers[0]
        self.report(reader)
        UserBlock.objects.create(blocker=reader, blocked=self.author)
        UserBlock.objects.create(blocker=self.author, blocked=reader)
        delete_account(reader)
        self.assertFalse(DiscussionReport.objects.filter(reporter=reader).exists())
        self.assertFalse(UserBlock.objects.filter(blocker=reader).exists())
        self.assertFalse(UserBlock.objects.filter(blocked=reader).exists())


class AIFeedbackReportTests(TestCase):
    def test_reports_are_bounded_and_a_string_false_is_not_helpful(self):
        user = User.objects.create_user(username='student', email='student@example.com', password='x')
        client = APIClient()
        client.force_authenticate(user)
        res = client.post('/api/ai/feedback/', {
            'query': 'q', 'response_text': 'answer', 'is_helpful': 'false', 'report_reason': 'ai_tutor: ' + 'x' * 400,
        }, format='json')
        self.assertEqual(res.status_code, 200)
        row = AIFeedback.objects.get()
        self.assertFalse(row.is_helpful)
        self.assertEqual(len(row.report_reason), 255)
        self.assertIn(AIFeedback, admin.site._registry)
