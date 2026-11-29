"""Exam-aware AI prompts: the AI answers for the student's own exam, not always UPSC CMS.

* ``system_prompt_for``: UPSC CMS keeps ``CMS_SYSTEM_PROMPT`` word for word (pinned by its hash); every
  other exam of ``questions.exam_catalog`` gets the CMS textbook list and answering rules with its own
  name and ``prompt_context`` in place of the CMS pattern and syllabus, and no exam facts.
* ``AIService`` methods answer for the exam they are given (argument, else ``AIService(exam=...)``, else
  UPSC CMS). ``explain_after_answer`` takes a bank question's own ``exam_type`` and keeps the CMS
  past-paper hints for CMS questions only; ad-hoc explanations are cached per exam (CMS keys unchanged).
* Views: the request's ``exam`` (body on POST, query on GET) wins; a missing or unknown value falls back
  to the profile's target exam, else UPSC CMS. Explanations of bank questions use the question's exam.
  The high-yield cache is per exam and its offline fallback ranks the exam's own bank.

No test reaches an AI provider: clients are never built and ``_call_ai`` is replaced by a recorder.
"""
import hashlib
import json
import os
from datetime import timedelta
from unittest.mock import PropertyMock, patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import SimpleTestCase, TestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from accounts.models import Subscription
from ai_engine.services import (
    CMS_SYSTEM_PROMPT,
    AIService,
    rag_prompt_lines,
    student_phrase,
    system_prompt_for,
)
from questions.exam_catalog import EXAM_KEYS, EXAMS

User = get_user_model()

# sha256 of CMS_SYSTEM_PROMPT as it was before prompts became exam-aware.
CMS_PROMPT_SHA256 = '22ed9d119e48dfe92f985a037d8f94dc476e0ee3697f245c923f383b1608ce8d'
OTHER_EXAMS = [key for key in EXAM_KEYS if key != 'cms']

STEM = 'Edema in nephrotic syndrome is due to?'
OPTIONS = {'A': 'Hypertension', 'B': 'Hypoalbuminaemia', 'C': 'Heart failure', 'D': 'Liver failure'}
RICH = {
    'ai_verified_answer': 'B', 'answer_mismatch': False, 'confidence_note': '',
    'why_correct': 'Hypoalbuminaemia lowers plasma oncotic pressure, so fluid leaks into the tissues.',
    'why_wrong': {'A': 'Not the mechanism', 'C': 'Wrong organ', 'D': 'Wrong organ'},
    'core_concept': 'Oncotic pressure', 'mnemonic': 'PALE: proteinuria, albumin low, lipids, edema',
}
MCQS = [{'question_text': 'Q1?', 'option_a': 'a', 'option_b': 'b', 'option_c': 'c', 'option_d': 'd',
         'correct_answer': 'A', 'explanation': 'Harrison ch. 1'}]


class Recorder:
    """Stands in for ``AIService._call_ai``: records each prompt and system prompt, returns ``reply``."""

    def __init__(self, reply='A real answer'):
        self.reply = reply
        self.calls = []

    def __call__(self, prompt, system=CMS_SYSTEM_PROMPT, temperature=0.3, max_tokens=2048):
        self.calls.append({'prompt': prompt, 'system': system})
        return self.reply

    @property
    def prompt(self):
        return self.calls[-1]['prompt']

    @property
    def system(self):
        return self.calls[-1]['system']


def bank_question(exam_type, **fields):
    from questions.models import Question, Subject
    subject = Subject.objects.get_or_create(name='Medicine EX', defaults={'code': 'MEDEX'})[0]
    data = {
        'question_text': STEM, 'option_a': OPTIONS['A'], 'option_b': OPTIONS['B'],
        'option_c': OPTIONS['C'], 'option_d': OPTIONS['D'], 'correct_answer': 'B', 'year': 2024,
        'subject': subject, 'exam_type': exam_type,
    }
    data.update(fields)
    return Question.objects.create(**data)


class _Base(TestCase):
    def setUp(self):
        cache.clear()
        for p in (
            patch.object(AIService, '_init_clients', lambda self: None),
            patch.object(AIService, 'rag', new_callable=PropertyMock, return_value=None),
            patch.dict(os.environ, {'AI_OFFLINE_MODE': ''}),
        ):
            p.start()
            self.addCleanup(p.stop)

    def record(self, reply='A real answer'):
        recorder = Recorder(reply)
        p = patch.object(AIService, '_call_ai', recorder)
        p.start()
        self.addCleanup(p.stop)
        return recorder


# ─── System prompts ─────────────────────────────────────────────────────

class SystemPromptTests(SimpleTestCase):

    def test_cms_keeps_the_old_prompt(self):
        self.assertEqual(hashlib.sha256(CMS_SYSTEM_PROMPT.encode('utf-8')).hexdigest(), CMS_PROMPT_SHA256)
        self.assertIs(system_prompt_for(), CMS_SYSTEM_PROMPT)
        for value in ('cms', 'UPSC CMS', None, '', 'not-an-exam'):
            self.assertIs(system_prompt_for(value), CMS_SYSTEM_PROMPT, value)

    def test_neet_pg_prompt_names_neet_pg_and_not_upsc_cms(self):
        prompt = system_prompt_for('neet_pg')
        self.assertIn('NEET PG', prompt)
        self.assertNotIn('UPSC CMS', prompt)
        self.assertIn(EXAMS['neet_pg'].prompt_context, prompt)
        self.assertEqual(system_prompt_for('NEET PG'), prompt, 'profile labels work too')

    def test_every_other_exam_keeps_the_rules_and_drops_the_cms_pattern(self):
        rules = CMS_SYSTEM_PROMPT[CMS_SYSTEM_PROMPT.index('Standard textbooks you reference:'):]
        for key in OTHER_EXAMS:
            prompt = system_prompt_for(key)
            self.assertTrue(prompt.startswith(f'You are an expert {EXAMS[key].name} exam tutor'), key)
            self.assertIn(f'The student is {EXAMS[key].prompt_context}.', prompt)
            self.assertTrue(prompt.endswith(rules), f'{key}: the textbook list and rules, word for word')
            self.assertIn('never guess them', prompt)
            for cms_only in ('UPSC', 'CMS', 'Combined Medical Services', 'Paper I', '250 marks', '120 MCQs'):
                self.assertNotIn(cms_only, prompt, f'{key}: {cms_only}')

    def test_student_phrase_and_rag_lines(self):
        self.assertEqual(student_phrase('cms'), 'a UPSC CMS aspirant')
        self.assertEqual(student_phrase('neet_pg'), 'a NEET PG aspirant')
        self.assertEqual(student_phrase('fmge'), 'an FMGE candidate')
        self.assertEqual(student_phrase('mbbs'),
                         'an MBBS student in India preparing for university (professional) examinations')
        self.assertEqual(rag_prompt_lines(), ('You are a UPSC CMS exam preparation expert.',
                                              'You are a UPSC CMS medical exam expert.'))
        intro, system = rag_prompt_lines('ini_cet')
        self.assertEqual(intro, 'You are an expert in INI-CET exam preparation.')
        self.assertEqual(system, 'You are a medical exam expert helping an INI-CET aspirant.')

    def test_monica_prompt_is_exam_neutral_unless_given_an_exam(self):
        from knowledge_base.services.monica import Monica
        for name in ('UPSC', 'CMS', 'NEET'):
            self.assertNotIn(name, Monica.SYSTEM_PROMPT)
        self.assertIs(Monica.system_prompt(), Monica.SYSTEM_PROMPT)
        prompt = Monica.system_prompt('neet_pg')
        self.assertTrue(prompt.startswith('You are Monica, an AI tutor for a NEET PG aspirant. '))
        rules = Monica.SYSTEM_PROMPT[Monica.SYSTEM_PROMPT.index('Your answers'):]
        self.assertTrue(prompt.endswith(rules))


# ─── AIService methods ──────────────────────────────────────────────────

class ServiceExamTests(_Base):

    def test_ask_tutor_defaults_to_cms(self):
        rec = self.record()
        AIService().ask_tutor('Why does edema occur?')
        self.assertIs(rec.system, CMS_SYSTEM_PROMPT)
        self.assertIn('Key points for CMS exam revision', rec.prompt)

    def test_ask_tutor_for_neet_pg(self):
        rec = self.record()
        AIService().ask_tutor('Why does edema occur?', exam='neet_pg')
        self.assertEqual(rec.system, system_prompt_for('neet_pg'))
        self.assertIn('Key points for NEET PG exam revision', rec.prompt)
        self.assertNotIn('CMS', rec.prompt)

    def test_method_exam_wins_over_the_service_exam(self):
        rec = self.record()
        AIService(exam='ini_cet').ask_tutor('q?')
        self.assertEqual(rec.system, system_prompt_for('ini_cet'))
        AIService(exam='ini_cet').ask_tutor('q?', exam='fmge')
        self.assertEqual(rec.system, system_prompt_for('fmge'))
        AIService(exam='not-an-exam').ask_tutor('q?')
        self.assertIs(rec.system, CMS_SYSTEM_PROMPT)

    def test_generate_questions_in_the_exams_style(self):
        rec = self.record(json.dumps(MCQS))
        AIService().generate_questions('Medicine', count=3)
        self.assertTrue(rec.prompt.startswith('Generate 3 original UPSC CMS-style MCQs.'), rec.prompt[:80])
        self.assertIs(rec.system, CMS_SYSTEM_PROMPT)

        out = AIService().generate_questions('Medicine', count=3, exam='neet_pg')
        self.assertTrue(rec.prompt.startswith('Generate 3 original NEET PG-style single-best-answer MCQs.'),
                        rec.prompt[:80])
        self.assertNotIn('CMS', rec.prompt)
        self.assertEqual(rec.system, system_prompt_for('neet_pg'))
        self.assertEqual(len(out), 1)

    def test_explain_after_answer_takes_the_bank_questions_exam(self):
        q = bank_question('neet_pg')
        rec = self.record(json.dumps(RICH))
        result = AIService().explain_after_answer(STEM, OPTIONS, 'B', 'A', question_id=q.id)
        self.assertEqual(result['why_correct'], RICH['why_correct'])
        self.assertTrue(rec.prompt.startswith('A NEET PG aspirant just answered a question.'), rec.prompt[:80])
        self.assertEqual(rec.system, system_prompt_for('neet_pg'))
        self.assertNotIn('CMS', rec.prompt, 'no CMS past-paper hints for a NEET PG question')
        self.assertIn('Never invent a question or a year', rec.prompt)

    def test_cms_questions_keep_the_cms_pyq_hints(self):
        q = bank_question('cms')
        rec = self.record(json.dumps(RICH))
        AIService().explain_after_answer(STEM, OPTIONS, 'B', 'A', question_id=q.id)
        self.assertTrue(rec.prompt.startswith('A UPSC CMS aspirant just answered a question.'))
        self.assertIn("If none known, say 'Similar concepts tested in CMS 2020-2024'.", rec.prompt)
        self.assertIn('frequently tested alongside this topic in CMS exams', rec.prompt)
        self.assertIs(rec.system, CMS_SYSTEM_PROMPT)

    def test_given_exam_wins_over_the_bank_lookup(self):
        q = bank_question('cms')
        rec = self.record(json.dumps(RICH))
        AIService(exam='ini_cet').explain_after_answer(STEM, OPTIONS, 'B', 'A', question_id=q.id)
        self.assertTrue(rec.prompt.startswith('An INI-CET aspirant just answered a question.'))
        self.assertEqual(rec.system, system_prompt_for('ini_cet'))

    def test_ad_hoc_explanations_are_cached_per_exam(self):
        rec = self.record(json.dumps(RICH))
        scope = AIService.ADHOC_CACHE_SCOPE
        AIService(exam='neet_pg').explain_after_answer(STEM, OPTIONS, 'B', 'A', cache_scope=scope)
        self.assertIsNotNone(AIService.get_cached_explanation(STEM, OPTIONS, 'B', cache_scope=scope,
                                                              exam='neet_pg'))
        self.assertIsNone(AIService.get_cached_explanation(STEM, OPTIONS, 'B', cache_scope=scope),
                          'a UPSC CMS student does not get the NEET PG explanation')
        AIService(exam='neet_pg').explain_after_answer(STEM, OPTIONS, 'B', 'B', cache_scope=scope)
        self.assertEqual(len(rec.calls), 1, 'the second NEET PG call is a cache hit')

        self.assertEqual(AIService.explanation_cache_key(STEM, OPTIONS, 'B', cache_scope=scope, exam='cms'),
                         AIService.explanation_cache_key(STEM, OPTIONS, 'B', cache_scope=scope),
                         'UPSC CMS keys are unchanged')
        self.assertEqual(AIService.explanation_cache_key(STEM, OPTIONS, 'B', 5, exam='neet_pg'),
                         AIService.explanation_cache_key(STEM, OPTIONS, 'B', 5),
                         "a bank question's key does not depend on the exam")

    def test_admin_explanation_uses_the_questions_exam_type(self):
        rec = self.record(json.dumps({'explanation': 'B is right', 'why_correct': 'Because'}))
        AIService().generate_admin_explanation(STEM, OPTIONS, 'B', exam_type='ini_cet')
        self.assertTrue(rec.prompt.startswith(
            'You are a medical educator specializing in INI-CET exam preparation.'))
        self.assertEqual(rec.system, system_prompt_for('ini_cet'))
        AIService().generate_admin_explanation(STEM, OPTIONS, 'B')
        self.assertTrue(rec.prompt.startswith(
            'You are a medical educator specializing in UPSC CMS exam preparation.'))
        self.assertIs(rec.system, CMS_SYSTEM_PROMPT)

    def test_study_plan_states_the_cms_pattern_only_for_cms(self):
        rec = self.record('A plan')
        AIService().generate_study_plan(['Renal'], 30)
        self.assertIn('CMS Exam Structure:', rec.prompt)
        AIService().generate_study_plan(['Renal'], 30, exam='fmge')
        self.assertTrue(rec.prompt.startswith('Create a personalized FMGE study plan:'))
        for cms_only in ('CMS', 'Paper 1', '120 Qs', '-0.33'):
            self.assertNotIn(cms_only, rec.prompt)
        self.assertEqual(rec.system, system_prompt_for('fmge'))

    def test_other_text_methods_follow_the_service_exam(self):
        rec = self.record('Text')
        service = AIService(exam='mbbs')
        for name, call in (
            ('mnemonic', lambda: service.generate_mnemonic('Pancreatitis')),
            ('explain', lambda: service.explain_concept('Nephrotic syndrome')),
            ('analyze', lambda: service.analyze_question(STEM, OPTIONS, 'B')),
            ('high-yield', lambda: service.predict_high_yield_topics()),
        ):
            call()
            self.assertEqual(rec.system, system_prompt_for('mbbs'), name)
            self.assertIn('MBBS', rec.prompt, name)
            self.assertNotIn('UPSC', rec.prompt, name)
            self.assertNotIn('CMS', rec.prompt, name)
        self.assertNotIn('guaranteed', rec.prompt, 'no guarantee claims in the new high-yield prompt')

    def test_rag_answer_names_the_exam(self):
        class FakeRag:
            def search(self, query, n_results=5, book_filter=None):
                return [{'text': 'Edema follows low plasma oncotic pressure.', 'book': 'Ghai', 'page': 12,
                         'score': 2.0, 'norm_score': 0.6}]

        rec = self.record('A grounded answer')
        with patch.object(AIService, 'rag', new_callable=PropertyMock, return_value=FakeRag()):
            AIService(exam='usmle').rag_answer('Why does edema occur?')
            self.assertTrue(rec.prompt.startswith('You are an expert in USMLE exam preparation.'))
            self.assertEqual(rec.system, rag_prompt_lines('usmle')[1])
            AIService().rag_answer('Why does edema occur?')
            self.assertTrue(rec.prompt.startswith('You are a UPSC CMS exam preparation expert.'))
            self.assertEqual(rec.system, 'You are a UPSC CMS medical exam expert.')


# ─── Views ──────────────────────────────────────────────────────────────

class ViewExamTests(_Base):

    def setUp(self):
        super().setUp()
        self.factory = APIRequestFactory()
        self.neet = User.objects.create(username='exam-neet', role='student', target_exam='NEET PG')
        self.cms = User.objects.create(username='exam-cms', role='student')  # default target: UPSC CMS

    def post(self, view, data, user, **kwargs):
        request = self.factory.post('/api/ai/x/', data, format='json')
        force_authenticate(request, user=user)
        return view.as_view()(request, **kwargs)

    def get(self, view, params, user):
        request = self.factory.get('/api/ai/x/', params)
        force_authenticate(request, user=user)
        return view.as_view()(request)

    def subscribe(self, user):
        Subscription.objects.create(user=user, plan='1_month', status='active',
                                    expires_at=timezone.now() + timedelta(days=30))

    def test_tutor_answers_for_the_profiles_exam_when_the_request_names_none(self):
        from ai_engine.views import AskTutorView
        rec = self.record()
        resp = self.post(AskTutorView, {'question': 'Why does edema occur?'}, self.neet)
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(resp.data['response'], 'A real answer')
        self.assertEqual(rec.system, system_prompt_for('neet_pg'))
        self.assertIn('Key points for NEET PG exam revision', rec.prompt)

    def test_unknown_exam_is_ignored(self):
        from ai_engine.views import AskTutorView
        rec = self.record()
        for bad in ('mars', ['ini_cet'], 42):
            cache.clear()
            resp = self.post(AskTutorView, {'question': f'q {bad}?', 'exam': bad},
                             User.objects.create(username=f'exam-bad-{len(rec.calls)}', role='student',
                                                 target_exam='NEET PG'))
            self.assertEqual(resp.status_code, 200, resp.data)
            self.assertEqual(rec.system, system_prompt_for('neet_pg'), bad)
        resp = self.post(AskTutorView, {'question': 'q?', 'exam': 'mars'}, self.cms)
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertIs(rec.system, CMS_SYSTEM_PROMPT)

    def test_request_exam_wins_over_the_profile(self):
        from ai_engine.views import AskTutorView
        rec = self.record()
        self.assertEqual(self.post(AskTutorView, {'question': 'q?', 'exam': 'ini_cet'}, self.neet).status_code, 200)
        self.assertEqual(rec.system, system_prompt_for('ini_cet'))
        self.assertEqual(self.post(AskTutorView, {'question': 'q?', 'exam': 'cms'}, self.neet).status_code, 200)
        self.assertIs(rec.system, CMS_SYSTEM_PROMPT)

    def test_default_profile_is_upsc_cms(self):
        from ai_engine.views import AskTutorView
        rec = self.record()
        self.assertEqual(self.post(AskTutorView, {'question': 'q?'}, self.cms).status_code, 200)
        self.assertIs(rec.system, CMS_SYSTEM_PROMPT)

    def test_generate_questions_view_uses_the_profiles_exam(self):
        from ai_engine.views import GenerateQuestionsView
        rec = self.record(json.dumps(MCQS))
        resp = self.post(GenerateQuestionsView, {'subject': 'Medicine', 'count': 1}, self.neet)
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(resp.data['count'], 1)
        self.assertIn('NEET PG-style single-best-answer MCQs', rec.prompt)

    def test_explain_answer_for_a_bank_question_uses_the_questions_exam(self):
        from ai_engine.views import ExplainAfterAnswerView
        self.subscribe(self.cms)
        q = bank_question('neet_pg')
        rec = self.record(json.dumps(RICH))
        resp = self.post(ExplainAfterAnswerView, {'question_id': q.id, 'selected_answer': 'B', 'exam': 'cms'},
                         self.cms)
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertTrue(rec.prompt.startswith('A NEET PG aspirant just answered a question.'))
        self.assertEqual(rec.system, system_prompt_for('neet_pg'))

    def test_ad_hoc_explanation_uses_the_request_exam(self):
        from ai_engine.views import ExplainAfterAnswerView
        rec = self.record(json.dumps(RICH))
        data = {'question_text': 'An AI-generated question about edema?', 'correct_answer': 'B',
                'options': {'A': 'p', 'B': 'q', 'C': 'r', 'D': 's'}, 'selected_answer': 'B', 'exam': 'fmge'}
        resp = self.post(ExplainAfterAnswerView, data, self.cms)
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertTrue(rec.prompt.startswith('An FMGE candidate just answered a question.'))
        self.assertIsNotNone(AIService.get_cached_explanation(
            data['question_text'], data['options'], 'B', cache_scope=AIService.ADHOC_CACHE_SCOPE, exam='fmge'))

    def test_explain_question_uses_the_questions_exam(self):
        from ai_engine.views import ExplainQuestionView
        self.subscribe(self.neet)
        q = bank_question('ini_cet')
        rec = self.record('## Analysis\nLow albumin lowers oncotic pressure.')
        resp = self.post(ExplainQuestionView, {}, self.neet, question_id=q.id)
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertTrue(rec.prompt.startswith('Analyze this INI-CET question:'))
        self.assertEqual(rec.system, system_prompt_for('ini_cet'))

    def test_study_plan_view_reads_the_exam_from_the_body(self):
        from ai_engine.views import StudyPlanView
        rec = self.record('A plan')
        resp = self.post(StudyPlanView, {'weak_topics': ['Renal'], 'exam': 'usmle'}, self.cms)
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(resp.data['study_plan'], 'A plan')
        self.assertTrue(rec.prompt.startswith('Create a personalized USMLE study plan:'))

    def test_high_yield_is_cached_per_exam(self):
        from ai_engine.views import HighYieldTopicsView
        rec = self.record('## Medicine\n1. **Sepsis** (★★★)')
        resp = self.get(HighYieldTopicsView, {'exam': 'neet_pg'}, self.cms)
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertIn('NEET PG', rec.prompt)
        self.assertIsNotNone(cache.get('ai_high_yield_v1:neet_pg:all'))
        self.assertIsNone(cache.get('ai_high_yield_v1:all'))

        resp = self.get(HighYieldTopicsView, {}, self.cms)
        self.assertFalse(resp.data['cached'], 'UPSC CMS is a separate list')
        self.assertEqual(len(rec.calls), 2)
        self.assertIn('UPSC CMS', rec.prompt)
        self.assertIsNotNone(cache.get('ai_high_yield_v1:all'), 'UPSC CMS keeps its cache key')

        resp = self.get(HighYieldTopicsView, {}, self.neet)
        self.assertTrue(resp.data['cached'], "the NEET PG student's profile exam is served from the cache")
        self.assertEqual(len(rec.calls), 2)

    def test_high_yield_fallback_ranks_the_exams_bank(self):
        from ai_engine.views import HighYieldTopicsView
        from questions.models import Subject, Topic
        subject = Subject.objects.create(name='Medicine HY', code='MEDHY')
        sepsis = Topic.objects.create(subject=subject, name='Sepsis')
        malaria = Topic.objects.create(subject=subject, name='Malaria')
        for year in (2022, 2023):
            bank_question('neet_pg', question_text=f'Sepsis {year}?', year=year, subject=subject, topic=sepsis)
            bank_question('cms', question_text=f'Malaria {year}?', year=year, subject=subject, topic=malaria)
        with patch.dict(os.environ, {'AI_OFFLINE_MODE': '1'}):
            fmge = self.get(HighYieldTopicsView, {'exam': 'fmge'}, self.cms)
            cms = self.get(HighYieldTopicsView, {}, self.cms)
            usmle = self.get(HighYieldTopicsView, {'exam': 'usmle'}, self.cms)
        self.assertEqual(fmge.status_code, 200, fmge.data)
        self.assertIn('**Sepsis** (2 PYQs in 2 years) (★★)', fmge.data['predictions'])
        self.assertNotIn('Malaria', fmge.data['predictions'])
        self.assertIn('the NEET PG question bank', fmge.data['predictions'], 'FMGE practises from NEET PG')
        self.assertEqual(cms.status_code, 200, cms.data)
        self.assertIn('**Malaria** (2 PYQs in 2 years) (★★)', cms.data['predictions'])
        self.assertNotIn('Sepsis', cms.data['predictions'])
        self.assertIn('past CMS papers', cms.data['predictions'])
        self.assertEqual(usmle.status_code, 503, 'USMLE has no bank to rank')
        self.assertEqual(usmle.data['code'], 'ai_unavailable')
