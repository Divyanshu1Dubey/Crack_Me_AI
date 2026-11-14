"""GET /api/questions/daily/ (questions.views_daily): only official-key, verified, figure-free CMS questions; the same
question all day; no AI explanation in the payload; 404 when nothing qualifies."""
from datetime import date
from unittest import mock

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from key_audit.models import QuestionAudit
from questions.models import Question, QuestionImage, Subject
from questions.views_daily import daily_candidates, pick_for

URL = '/api/questions/daily/'


class DailyQuestionTests(TestCase):
    def setUp(self):
        self.subject = Subject.objects.create(name='General Medicine', code='DAILY-MED')

    def make(self, key='B', provenance='official_key', status='verified', stored=None, **kw):
        values = dict(
            subject=self.subject, question_text='Drug of choice for absence seizures?', option_a='Phenytoin',
            option_b='Ethosuximide', option_c='Carbamazepine', option_d='Phenobarbital', correct_answer=key,
            explanation='AI-written explanation that must not be published here.', exam_type='cms', year=2024,
            is_active=True)
        values.update(kw)
        q = Question.objects.create(**values)
        Question.objects.filter(pk=q.pk).update(answer_key_status=status)
        QuestionAudit.objects.create(question=q, status=status, key_provenance=provenance, stored_key=stored or key,
                                     audited_at=timezone.now())
        return q

    def test_only_official_verified_figure_free_questions_qualify(self):
        good = self.make()
        self.make(provenance='ai_enrichment')
        self.make(status='likely_correct')
        self.make(stored='C')  # the stored key no longer matches the official one
        self.make(is_disputed=True)
        self.make(is_dropped=True)
        self.make(is_active=False)
        self.make(exam_type='neet_pg')
        with_figure = self.make()
        QuestionImage.objects.create(question=with_figure, page_number=1, role='primary')
        self.assertEqual(list(daily_candidates().values_list('id', flat=True)), [good.id])

        data = APIClient().get(URL).data
        self.assertEqual(data['id'], good.id)
        self.assertEqual(data['answer'], 'B')
        self.assertEqual(data['options']['B'], 'Ethosuximide')
        self.assertEqual(data['answer_source'], 'UPSC official answer key')
        self.assertNotIn('explanation', data)
        self.assertNotIn('AI-written', str(data))

    def test_the_same_question_all_day_and_a_404_when_none(self):
        self.assertEqual(APIClient().get(URL).status_code, 404)
        ids = [self.make().id for _ in range(5)]
        day = date(2026, 11, 14)
        self.assertEqual(pick_for(day, ids), pick_for(day, ids))
        picks = {pick_for(date(2026, 11, d), ids) for d in range(1, 29)}
        self.assertGreater(len(picks), 1)  # it changes from day to day
        with mock.patch('questions.views_daily.timezone.localdate', return_value=day):
            first = APIClient().get(URL).data['id']
            second = APIClient().get(URL).data['id']
        self.assertEqual(first, second)
        self.assertEqual(first, pick_for(day, ids))
