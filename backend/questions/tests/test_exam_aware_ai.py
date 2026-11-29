"""AI texts outside ai_engine answer for the right exam (2026-11-29, questions/exam_catalog.py).

* Per-question AI texts (questions/ai_per_question.py: concept, why correct, clinical significance, mnemonic, the
  batched sections) name the question's own exam and use its system prompt; they said "NEET-PG" for every
  question, UPSC CMS ones included. A UPSC CMS question keeps the default system prompt.
* The Ask-AI dock (POST /api/questions/chat/) answers for the student's exam: the request's ``exam``, else the
  profile's target exam.
"""
from unittest import mock

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from ai_engine.services import CMS_SYSTEM_PROMPT, system_prompt_for
from questions import ai_per_question as ai
from questions.models import Question, Subject

User = get_user_model()


def _question(subject, n, **fields):
    data = dict(question_text=f'Exam-aware AI stem {n}', option_a='A', option_b='B', option_c='C', option_d='D',
                correct_answer='A', year=2024, subject=subject)
    data.update(fields)
    return Question.objects.create(**data)


class PerQuestionExamTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        subject = Subject.objects.create(name='Exam-aware AI', code='EXAMAI')
        cls.cms = _question(subject, 1, exam_type='cms', exam_source='UPSC CMS')
        cls.neet = _question(subject, 2, exam_type='neet_pg', exam_source='NEET PG (recall)')
        # An older import: exam_type left at 'cms', the exam only in exam_source.
        cls.legacy = _question(subject, 3, exam_type='cms', exam_source='NEET PG')
        cls.ini = _question(subject, 4, exam_type='ini_cet', exam_source='INI-CET (recall)')

    def test_a_questions_exam_is_its_bank(self):
        self.assertEqual([ai._exam_of(q) for q in (self.cms, self.neet, self.legacy, self.ini)],
                         ['cms', 'neet_pg', 'neet_pg', 'ini_cet'])
        self.assertEqual(ai._exam_name(self.legacy), 'NEET PG')
        self.assertEqual(ai._exam_of({'id': 1}), 'cms')

    def call(self, q):
        with mock.patch('ai_engine.services.AIService._call_ai', autospec=True, return_value='text') as call:
            self.assertEqual(ai._ai_call('prompt', max_tokens=50, q=q), 'text')
        return call

    def test_the_system_prompt_follows_the_question_and_cms_calls_are_unchanged(self):
        self.assertNotIn('system', self.call(self.cms).call_args.kwargs)  # the default CMS_SYSTEM_PROMPT
        for q, exam in ((self.neet, 'neet_pg'), (self.legacy, 'neet_pg'), (self.ini, 'ini_cet')):
            system = self.call(q).call_args.kwargs['system']
            self.assertEqual(system, system_prompt_for(exam))
            self.assertNotEqual(system, CMS_SYSTEM_PROMPT)

    def test_the_prompts_name_the_questions_exam(self):
        prompts = []
        with mock.patch.object(ai, '_ai_call', side_effect=lambda prompt, **kw: prompts.append(prompt) or 'x'):
            for q in (self.cms, self.neet):
                ai.concept(q, allow_ai=True, fallback=False)
                ai.why_correct(q, allow_ai=True, fallback=False)
                ai.clinical_significance(q, allow_ai=True, fallback=False)
        cms, neet = prompts[:3], prompts[3:]
        self.assertTrue(all('UPSC CMS' in p and 'NEET' not in p for p in cms), cms)
        self.assertTrue(all('NEET PG' in p for p in neet), neet)


class ChatDockExamTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='dock-neet', password='unused-pw-8', target_exam='NEET PG',
                                             is_staff=True)  # staff: no token accounting in the way
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def exam_of_reply(self, **body):
        with mock.patch('ai_engine.services.AIService') as service:
            service.return_value.ask_tutor.return_value = 'A real tutor answer'
            r = self.client.post('/api/questions/chat/', {'message': 'Explain shock', **body}, format='json')
        self.assertEqual(r.status_code, 200, getattr(r, 'data', None))
        return service.call_args.kwargs.get('exam')

    def test_the_dock_answers_for_the_profiles_exam_or_the_requested_one(self):
        self.assertEqual(self.exam_of_reply(), 'neet_pg')
        self.assertEqual(self.exam_of_reply(exam='ini-cet'), 'ini_cet')
        self.assertEqual(self.exam_of_reply(exam='astrology'), 'neet_pg')
