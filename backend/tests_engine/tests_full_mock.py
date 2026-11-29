"""Full-length mocks in each exam's official pattern, and exam-aware practice (questions.exam_catalog).

* POST /api/tests/generate/ ``{"test_type": "full_mock", "exam": <key or label>, "part": 1|2}``: the pattern's
  questions (NEET PG 180, INI-CET 200, FMGE 150 from the NEET PG bank, UPSC CMS 120 per paper), minutes and
  negative marking, scorable questions only (a valid key, not dropped, active); a bank smaller than the pattern
  gives what it has with the minutes in proportion and ``short_of_pattern: true``; MBBS and USMLE have no mock
  (400); a free student gets the existing 402 at /start/ (more than 20 questions).
* daily / mixed / subject / topic / adaptive tests take FMGE and MBBS and practise from the NEET PG bank; UPSC CMS,
  NEET PG and INI-CET are unchanged.
* /pyq-simulation/ times another exam's paper at that exam's pace in that year (NEET PG: 210 minutes for 200
  questions up to 2025, for 180 from 2026).
* GET /api/tests/mock-patterns/?exam=...
"""
import io
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import SimpleTestCase, TestCase
from django.urls import resolve
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models_freemium import FreeShowcaseQuestion
from questions.exam_catalog import EXAMS
from questions.models import Question, Subject, Topic
from tests_engine import views as te_views
from tests_engine.models import Test, TestAttempt

User = get_user_model()

NEET = dict(exam_type='neet_pg', exam_source='NEET PG')
# An older import: exam_type left at its 'cms' default, the exam only in exam_source.
NEET_LEGACY = dict(exam_type='cms', exam_source='NEET PG (recall)')
INI = dict(exam_type='ini_cet', exam_source='INI-CET')

NEET_PATTERN = {
    'exam': 'neet_pg', 'name': 'NEET PG', 'label': 'NEET PG full mock (180 questions, 210 minutes)',
    'questions': 180, 'minutes': 210, 'negative_fraction': 0.25, 'negative_mark_value': 0.25, 'parts': 1,
    'bank': 'neet_pg',
}


def _bulk(prefix, n, subject, **fields):
    """``n`` questions (one bulk insert); returns their ids. Prefixes have no spaces, so none is another's start."""
    data = dict(option_a='A', option_b='B', option_c='C', option_d='D', correct_answer='A', year=2024)
    data.update(fields)
    Question.objects.bulk_create(
        [Question(question_text=f'{prefix} {i}', subject=subject, **data) for i in range(n)])
    return set(Question.objects.filter(question_text__startswith=f'{prefix} ').values_list('id', flat=True))


def _user(name, *, premium=False, **extra):
    user = User.objects.create_user(username=name, password='x', **extra)
    if premium:
        from accounts.models import Subscription
        Subscription.objects.create(user=user, plan='1_year', status='active',
                                    expires_at=timezone.now() + timedelta(days=365))
    return user


class _ApiCase(TestCase):
    def setUp(self):
        self.client = APIClient()

    def login(self, user):
        self.client.force_authenticate(user)
        return user

    def generate(self, body, url='/api/tests/generate/'):
        return self.client.post(url, body, format='json')

    def mock(self, exam, expect=201, **extra):
        r = self.generate({'test_type': 'full_mock', 'exam': exam, **extra})
        self.assertEqual(r.status_code, expect, getattr(r, 'data', None))
        return r

    @staticmethod
    def ids(test_id):
        return set(Test.objects.get(pk=test_id).questions.values_list('id', flat=True))


class FullMockTests(_ApiCase):
    @classmethod
    def setUpTestData(cls):
        cls.medicine = Subject.objects.create(name='FM Medicine', code='FMMED', paper=1)
        cls.surgery = Subject.objects.create(name='FM Surgery', code='FMSUR', paper=2)
        cls.anatomy = Subject.objects.create(name='FM Anatomy', code='FMANA', paper=1)
        # The NEET PG bank: exactly 180 scorable questions (legacy imports included), so its mock takes them all ...
        cls.neet = _bulk('FMNEET', 170, cls.anatomy, **NEET) | _bulk('FMLEGACY', 10, cls.anatomy, **NEET_LEGACY)
        # ... and never one of these: dropped by UPSC, without an answer key, inactive.
        cls.unscorable = (_bulk('FMDROP', 3, cls.anatomy, is_dropped=True, **NEET)
                          | _bulk('FMNOKEY', 3, cls.anatomy, correct_answer='', **NEET)
                          | _bulk('FMOFF', 3, cls.anatomy, is_active=False, **NEET))
        # UPSC CMS Paper 2: a question's own paper 2 (whatever its subject), or no own paper in a Paper 2 subject.
        cls.cms_p2 = _bulk('FMCMS2OWN', 20, cls.medicine, paper=2) | _bulk('FMCMS2SUBJ', 100, cls.surgery, paper=0)
        cls.cms_p1 = _bulk('FMCMS1OWN', 15, cls.surgery, paper=1) | _bulk('FMCMS1SUBJ', 15, cls.medicine, paper=0)
        # INI-CET: a small bank, 50 of the pattern's 200 questions.
        cls.ini = _bulk('FMINI', 50, cls.medicine, **INI)

    def setUp(self):
        super().setUp()
        self.user = self.login(_user('fm-premium', premium=True))

    def test_neet_pg_mock_follows_the_pattern(self):
        r = self.mock('neet_pg')
        test = Test.objects.get(pk=r.data['id'])
        self.assertEqual((test.test_type, test.exam_type, test.is_published), ('full_mock', 'neet_pg', False))
        self.assertEqual((test.num_questions, test.questions.count(), test.time_limit_minutes), (180, 180, 210))
        self.assertEqual((test.negative_marking, test.negative_mark_value), (True, 0.25))
        self.assertEqual(test.title, NEET_PATTERN['label'])
        self.assertEqual(self.ids(test.pk), self.neet)
        self.assertFalse(self.ids(test.pk) & self.unscorable)
        self.assertEqual((r.data['test_type'], r.data['short_of_pattern'], r.data['part']), ('full_mock', False, None))
        self.assertEqual(r.data['pattern'], NEET_PATTERN)

    def test_exam_labels_and_the_exam_type_field_name_the_exam(self):
        for body in ({'exam': 'NEET PG'}, {'exam': 'neet-pg'}, {'exam_type': 'neet_pg'}):
            r = self.generate({'test_type': 'full_mock', **body})
            self.assertEqual(r.status_code, 201, (body, r.data))
            self.assertEqual((r.data['exam_type'], r.data['num_questions'], r.data['time_limit_minutes']),
                             ('neet_pg', 180, 210), body)

    def test_fmge_practises_from_the_neet_pg_bank_without_negative_marking(self):
        r = self.mock('fmge')
        test = Test.objects.get(pk=r.data['id'])
        self.assertEqual((test.exam_type, test.num_questions, test.time_limit_minutes), ('fmge', 150, 150))
        self.assertEqual((test.negative_marking, test.negative_mark_value), (False, 0.0))
        self.assertEqual(len(self.ids(test.pk)), 150)
        self.assertLessEqual(self.ids(test.pk), self.neet)
        self.assertEqual(test.title, EXAMS['fmge'].mock.label)
        self.assertEqual((r.data['pattern']['bank'], r.data['pattern']['parts']), ('neet_pg', 2))
        part2 = self.mock('fmge', part=2)
        self.assertEqual((part2.data['title'], part2.data['part']), (f"{EXAMS['fmge'].mock.label} — part 2", 2))
        self.assertLessEqual(self.ids(part2.data['id']), self.neet)
        for bad in (0, 3, 'two'):
            self.mock('fmge', expect=400, part=bad)
        self.mock('neet_pg', expect=400, part=2)  # one paper only

    def test_cms_part_2_is_the_paper_2_mock_rule(self):
        r = self.mock('cms', part=2)
        test = Test.objects.get(pk=r.data['id'])
        self.assertEqual(self.ids(test.pk), self.cms_p2)
        self.assertEqual((test.exam_type, test.num_questions, test.time_limit_minutes), ('cms', 120, 120))
        self.assertEqual((test.negative_marking, test.negative_mark_value), (True, 0.33))
        self.assertEqual(test.title, f"{EXAMS['cms'].mock.label} — part 2")
        self.assertFalse(r.data['short_of_pattern'])
        # The same questions as the Paper 2 mock.
        self.assertEqual(self.ids(self.generate({'test_type': 'paper2'}).data['id']), self.cms_p2)
        # Part 1 is Paper 1 (30 questions here); no part: both papers.
        part1 = self.mock('cms', part=1)
        self.assertEqual(self.ids(part1.data['id']), self.cms_p1)
        self.assertTrue(part1.data['short_of_pattern'])
        self.assertEqual(part1.data['time_limit_minutes'], 30)
        both = self.mock('cms')
        self.assertEqual(both.data['num_questions'], 120)
        self.assertLessEqual(self.ids(both.data['id']), self.cms_p1 | self.cms_p2)
        self.assertEqual(both.data['title'], EXAMS['cms'].mock.label)

    def test_a_short_bank_scales_the_time_and_says_so(self):
        r = self.mock('ini_cet')
        test = Test.objects.get(pk=r.data['id'])
        self.assertEqual(self.ids(test.pk), self.ini)
        self.assertEqual((test.num_questions, test.time_limit_minutes), (50, 45))  # 50 x 180 / 200
        self.assertEqual((test.negative_marking, test.negative_mark_value), (True, 0.33))
        self.assertTrue(r.data['short_of_pattern'])
        self.assertEqual((r.data['pattern']['questions'], r.data['pattern']['minutes']), (200, 180))
        self.assertEqual(test.title, f"{EXAMS['ini_cet'].mock.label} — 50 of 200 questions")
        self.assertIn('45 minutes', test.description)

    def test_exams_without_a_mock_are_a_400(self):
        before = Test.objects.count()
        for exam in ('mbbs', 'usmle', 'MBBS'):
            self.assertEqual(self.mock(exam, expect=400).data['code'], 'no_mock')
        self.mock('mars', expect=400)
        self.assertEqual(Test.objects.count(), before)

    def test_free_student_gets_the_upgrade_402_premium_gets_the_mock(self):
        self.login(_user('fm-free'))
        r = self.mock('neet_pg')
        self.assertFalse(r.data['is_free_for_current_user'])
        test = Test.objects.get(pk=r.data['id'])
        started = self.client.post(f'/api/tests/{test.id}/start/')
        self.assertEqual(started.status_code, 402, started.data)
        self.assertEqual((started.data['code'], started.data['feature']), ('upgrade_required', 'Mock Tests'))
        self.assertFalse(TestAttempt.objects.filter(test=test).exists())

        self.login(self.user)
        own = self.mock('neet_pg')
        self.assertTrue(own.data['is_free_for_current_user'])
        started = self.client.post(f"/api/tests/{own.data['id']}/start/")
        self.assertEqual(started.status_code, 200, started.data)
        self.assertEqual((len(started.data['questions']), started.data['time_limit_seconds']), (180, 210 * 60))

    def test_free_student_mock_leaves_scholarship_questions_out(self):
        scholarship = _bulk('FMSCHOLAR', 1, self.medicine, is_scholarship_eligible=True, **INI)
        self.login(_user('fm-free-scholarship'))
        self.assertEqual(self.ids(self.mock('ini_cet').data['id']), self.ini)
        self.login(self.user)
        self.assertEqual(self.ids(self.mock('ini_cet').data['id']), self.ini | scholarship)

    def test_mocks_are_listed_by_test_type_and_exam(self):
        mock_id = self.mock('fmge').data['id']
        self.mock('neet_pg')
        r = self.client.get('/api/tests/', {'scope': 'mine', 'test_type': 'full_mock', 'exam_type': 'fmge'})
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual([row['id'] for row in r.data['results']], [mock_id])
        self.assertEqual(self.client.get('/api/tests/', {'exam_type': 'mbbs'}).status_code, 200)


class ExamPracticeTests(_ApiCase):
    """Practice tests for FMGE and MBBS draw from the NEET PG bank; the other exams keep their own."""

    @classmethod
    def setUpTestData(cls):
        cls.subject = Subject.objects.create(name='FMP Anatomy', code='FMPANA')
        cls.topic = Topic.objects.create(subject=cls.subject, name='FMP Brachial plexus')
        both = dict(topic=cls.topic)
        cls.neet = (_bulk('FMPNEET', 6, cls.subject, **both, **NEET)
                    | _bulk('FMPLEGACY', 2, cls.subject, **both, **NEET_LEGACY))
        cls.cms = _bulk('FMPCMS', 5, cls.subject, **both)
        cls.ini = _bulk('FMPINI', 3, cls.subject, **both, **INI)

    def setUp(self):
        super().setUp()
        self.user = self.login(_user('fmp-premium', premium=True))

    def test_fmge_and_mbbs_practise_from_the_neet_pg_bank(self):
        bodies = [
            {'test_type': 'daily'},
            {'test_type': 'mixed', 'num_questions': 50},
            {'test_type': 'subject', 'subject_id': self.subject.id, 'num_questions': 50},
            {'test_type': 'topic', 'topic_id': self.topic.id, 'num_questions': 50},
        ]
        for exam in ('fmge', 'mbbs', 'FMGE', 'MBBS'):
            for body in bodies:
                r = self.generate({**body, 'exam': exam})
                self.assertEqual(r.status_code, 201, (exam, body, r.data))
                self.assertEqual(self.ids(r.data['id']), self.neet, (exam, body))
                self.assertEqual((r.data['exam_type'], r.data['negative_marking'], r.data['negative_mark_value']),
                                 (exam.lower(), False, 0.0), (exam, body))
            r = self.generate({'num_questions': 50, 'exam': exam}, url='/api/tests/generate-adaptive/')
            self.assertEqual(r.status_code, 201, (exam, r.data))
            self.assertEqual(self.ids(r.data['id']), self.neet, exam)
            self.assertEqual((r.data['test_type'], r.data['exam_type']), ('adaptive', exam.lower()))
        # The older exam_type field takes them too.
        for url, body in (('/api/tests/generate/', {'test_type': 'mixed', 'num_questions': 50}),
                          ('/api/tests/generate-adaptive/', {'num_questions': 50})):
            r = self.generate({**body, 'exam_type': 'fmge'}, url=url)
            self.assertEqual((r.status_code, self.ids(r.data['id'])), (201, self.neet), url)

    def test_cms_neet_pg_and_ini_cet_are_unchanged(self):
        for body, ids, marking in (
            ({}, self.cms, ('cms', True, 0.33)),
            ({'exam_type': 'cms'}, self.cms, ('cms', True, 0.33)),
            ({'exam': 'neet_pg'}, self.neet, ('neet_pg', True, 0.25)),
            ({'exam_type': 'ini_cet'}, self.ini, ('ini_cet', True, 0.33)),
        ):
            r = self.generate({'test_type': 'mixed', 'num_questions': 50, **body})
            self.assertEqual(r.status_code, 201, (body, r.data))
            self.assertEqual(self.ids(r.data['id']), ids, body)
            self.assertEqual((r.data['exam_type'], r.data['negative_marking'], r.data['negative_mark_value']),
                             marking, body)
        # USMLE has no bank yet (nothing to practise); an unknown exam is refused.
        for body in ({'exam': 'usmle'}, {'exam': 'mars'}, {'exam_type': 'mars'}):
            self.assertEqual(self.generate({'test_type': 'mixed', **body}).status_code, 400, body)
            self.assertEqual(self.generate(body, url='/api/tests/generate-adaptive/').status_code, 400, body)

    def test_free_student_practises_the_free_neet_pg_questions(self):
        free_neet = sorted(self.neet)[:2]
        for position, question_id in enumerate(free_neet + sorted(self.cms)[:1]):
            FreeShowcaseQuestion.objects.create(question_id=question_id, year=2024, position=position)
        self.login(_user('fmp-free'))
        for url, body in (('/api/tests/generate/', {'test_type': 'mixed'}),
                          ('/api/tests/generate-adaptive/', {})):
            r = self.generate({**body, 'exam': 'fmge'}, url=url)
            self.assertEqual(r.status_code, 201, (url, r.data))
            self.assertEqual(self.ids(r.data['id']), set(free_neet), url)
            self.assertTrue(r.data['is_free_for_current_user'], url)


class PyqSimulationPaceTests(_ApiCase):
    """A previous-year paper of another exam than UPSC CMS is timed at that exam's pace (its mock pattern)."""

    @classmethod
    def setUpTestData(cls):
        subject = Subject.objects.create(name='FMS Pace', code='FMSPACE')
        _bulk('FMSNEETA', 200, subject, year=2023, **NEET)
        _bulk('FMSNEETB', 90, subject, year=2022, **NEET)
        _bulk('FMSNEETC', 180, subject, year=2026, **NEET)
        _bulk('FMSINI', 100, subject, year=2022, **INI)

    def setUp(self):
        super().setUp()
        self.login(_user('fms-premium', premium=True))

    def simulate(self, body, expect=201):
        r = self.client.post('/api/tests/pyq-simulation/', body, format='json')
        self.assertEqual(r.status_code, expect, (body, getattr(r, 'data', None)))
        return r

    def test_neet_pg_and_ini_cet_papers_follow_their_pattern_pace(self):
        for body, count, minutes in (
            # NEET PG up to 2025: 200 questions in 210 minutes; from 2026: 180 in 210.
            ({'year': 2023, 'exam_type': 'neet_pg'}, 200, 210),
            ({'year': 2022, 'exam': 'NEET PG'}, 90, 95),
            ({'year': 2026, 'exam_type': 'neet_pg'}, 180, 210),
            ({'year': 2022, 'exam_type': 'ini_cet'}, 100, 90),  # 200 questions in 180 minutes
        ):
            r = self.simulate(body)
            self.assertEqual((r.data['num_questions'], r.data['time_limit_minutes']), (count, minutes), body)
            self.assertEqual(r.data['test_type'], 'pyq_year')

    def test_fmge_and_mbbs_papers_are_their_own(self):
        # Never NEET PG questions under an FMGE / MBBS title: these exams have no papers here.
        for exam in ('fmge', 'mbbs'):
            self.simulate({'year': 2023, 'exam': exam}, expect=404)


class MockPatternsEndpointTests(_ApiCase):
    URL = '/api/tests/mock-patterns/'

    def setUp(self):
        super().setUp()
        self.login(_user('fm-patterns'))

    def test_the_mock_of_one_exam(self):
        r = self.client.get(self.URL, {'exam': 'neet_pg'})
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data, [NEET_PATTERN])
        fmge = self.client.get(self.URL, {'exam': 'FMGE'}).data
        self.assertEqual([(row['exam'], row['questions'], row['minutes'], row['negative_fraction'],
                           row['negative_mark_value'], row['parts'], row['bank']) for row in fmge],
                         [('fmge', 150, 150, 0.0, 0.0, 2, 'neet_pg')])
        cms = self.client.get(self.URL, {'exam_type': 'cms'}).data
        self.assertEqual([(row['exam'], row['questions'], row['minutes'], row['parts'], row['negative_mark_value'])
                          for row in cms], [('cms', 120, 120, 2, 0.33)])
        self.assertAlmostEqual(cms[0]['negative_fraction'], 1 / 3)

    def test_every_mock_and_the_exams_without_one(self):
        r = self.client.get(self.URL)
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual([row['exam'] for row in r.data], ['cms', 'neet_pg', 'ini_cet', 'fmge'])
        for exam in ('mbbs', 'usmle'):
            r = self.client.get(self.URL, {'exam': exam})
            self.assertEqual((r.status_code, r.data), (200, []), exam)
        self.assertEqual(self.client.get(self.URL, {'exam': 'mars'}).status_code, 400)

    def test_url_and_sign_in(self):
        self.assertEqual(resolve(self.URL).url_name, 'test-mock-patterns')
        self.client.force_authenticate(None)
        self.assertIn(self.client.get(self.URL).status_code, (401, 403))


class ExamCatalogConsistencyTests(SimpleTestCase):
    def test_exam_marking_follows_the_catalog_and_keeps_cms(self):
        self.assertEqual(te_views.EXAM_MARKING, {
            'cms': (True, 0.33), 'neet_pg': (True, 0.25), 'ini_cet': (True, 0.33),
            'fmge': (False, 0.0), 'mbbs': (False, 0.0), 'usmle': (False, 0.0),
            # No verified pattern: practice tests without negative marking.
            'state_mo': (False, 0.0), 'nursing': (False, 0.0), 'bcbr': (False, 0.0),
        })
        self.assertEqual((te_views.FULL_PAPER_QUESTIONS, te_views.CMS_PAPER_MINUTES), (120, 120))

    def test_every_catalog_exam_is_a_test_exam(self):
        self.assertEqual(set(EXAMS), {code for code, _ in Test.EXAM_CHOICES})
        self.assertIn('full_mock', {code for code, _ in Test.TEST_TYPES})


class TestsEngineMigrationsTests(TestCase):
    def test_models_and_migrations_agree(self):
        out = io.StringIO()
        try:
            call_command('makemigrations', 'tests_engine', '--check', '--dry-run', stdout=out, stderr=io.StringIO())
        except SystemExit:
            self.fail(f'tests_engine has model changes without a migration:\n{out.getvalue()}')
