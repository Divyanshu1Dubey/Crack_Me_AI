"""The free showcase per question bank (accounts.0033, accounts.signals).

Each bank -- UPSC CMS, NEET PG (also the bank of FMGE and MBBS students) and INI-CET -- gets its own 10 free
questions per year, so a free NEET PG or INI-CET student can try real answers in their own bank. The fill used to
take a year's 10 from any exam (lowest ids first), so they were usually UPSC CMS questions. Older NEET PG imports
saved with exam_type 'cms' and exam_source 'NEET PG' count for NEET PG (tests_engine.views.exam_scope_q's rule).
Rows an admin chose are never changed or removed; the fill only adds rows, at the free positions.
"""
import importlib
from io import StringIO
from unittest import mock

from django.apps import apps as django_apps
from django.contrib import admin as django_admin
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.db import IntegrityError, connection, transaction
from django.test import RequestFactory, TestCase
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from accounts.models_freemium import SHOWCASE_BANKS, FreeShowcaseQuestion, bank_q, question_bank
from accounts.signals import SHOWCASE_PER_YEAR, ensure_freemium_seed, ensure_showcase, ensure_showcase_for_year
from questions.models import Question, Subject

User = get_user_model()

CMS = {'exam_type': 'cms', 'exam_source': 'UPSC CMS'}
NEET = {'exam_type': 'neet_pg', 'exam_source': 'NEET PG'}
LEGACY_NEET = {'exam_type': 'cms', 'exam_source': 'NEET PG'}  # older import_neet_pg rows
INI = {'exam_type': 'ini_cet', 'exam_source': 'INI-CET'}
LEGACY_INI = {'exam_type': 'cms', 'exam_source': 'INI-CET (recall)'}

ROW_FIELDS = ('id', 'question_id', 'exam_type', 'year', 'position', 'created_at')

label_existing_rows = importlib.import_module(
    'accounts.migrations.0033_freeshowcasequestion_exam_type'
).label_existing_rows


def _seed():
    """ensure_freemium_seed() as a deploy's migrate runs it (it skips itself under the test runner)."""
    with mock.patch('accounts.signals._running_tests', return_value=False):
        return ensure_freemium_seed()


def _rows(exam_type, year):
    return list(FreeShowcaseQuestion.objects.filter(exam_type=exam_type, year=year).order_by('position'))


def _snapshot():
    return {row['id']: row for row in FreeShowcaseQuestion.objects.values(*ROW_FIELDS)}


class _BankData(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.subject = Subject.objects.create(name='Showcase per exam', code='SPE')

    @classmethod
    def _questions(cls, n, year, exam, **extra):
        return [
            Question.objects.create(
                question_text=f'{exam["exam_source"]} {year} stem {i}',
                option_a='alpha', option_b='beta', option_c='gamma', option_d='delta', correct_answer='C',
                explanation=f'Gamma is right ({exam["exam_source"]} {year}, {i}).',
                year=year, subject=cls.subject, **exam, **extra,
            )
            for i in range(n)
        ]


class ShowcasePerBankTests(_BankData):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        # NEET PG first: the lowest ids of 2024 are NEET PG questions, which the old any-exam fill
        # would have given all ten of 2024's free slots.
        cls.neet_2024 = cls._questions(12, 2024, NEET)
        cls.cms_2024 = cls._questions(12, 2024, CMS)
        cls.legacy_neet_2023 = cls._questions(11, 2023, LEGACY_NEET)
        cls.cms_2023 = cls._questions(4, 2023, CMS)
        cls.ini_2024 = cls._questions(3, 2024, INI) + cls._questions(2, 2024, LEGACY_INI)

    def _assert_bank_rows(self, exam_type, year, questions, count):
        rows = _rows(exam_type, year)
        expected = sorted(q.pk for q in questions)[:count]
        self.assertEqual([row.question_id for row in rows], expected, (exam_type, year))
        self.assertEqual([row.position for row in rows], list(range(count)), (exam_type, year))

    def test_a_neet_pg_year_and_a_cms_year_each_get_their_own_free_questions(self):
        # The original nursing and BCBR banks (backend/fixtures/original) have their own free questions too.
        self.assertEqual(SHOWCASE_BANKS, ('cms', 'neet_pg', 'ini_cet', 'nursing', 'bcbr'))
        summary = _seed()

        self._assert_bank_rows('cms', 2024, self.cms_2024, SHOWCASE_PER_YEAR)
        self._assert_bank_rows('neet_pg', 2024, self.neet_2024, SHOWCASE_PER_YEAR)
        self._assert_bank_rows('ini_cet', 2024, self.ini_2024, 5)
        # The older NEET PG rows (exam_type 'cms') are NEET PG's free questions, never UPSC CMS ones.
        self._assert_bank_rows('neet_pg', 2023, self.legacy_neet_2023, SHOWCASE_PER_YEAR)
        self._assert_bank_rows('cms', 2023, self.cms_2023, 4)
        for row in FreeShowcaseQuestion.objects.select_related('question'):
            self.assertEqual(question_bank(row.question), row.exam_type, row)

        self.assertEqual(summary['showcase_created'], 39)
        self.assertEqual(summary['created_by_bank'], {'cms': 14, 'neet_pg': 20, 'ini_cet': 5})
        self.assertEqual(summary['years_processed'], 2)
        self.assertEqual(summary['bank_years_processed'], 5)

    def test_inactive_and_scholarship_questions_of_a_bank_are_never_picked(self):
        Question.objects.filter(pk__in=[q.pk for q in self.neet_2024[:2]]).update(is_active=False)
        Question.objects.filter(pk=self.neet_2024[2].pk).update(is_scholarship_eligible=True)

        self.assertEqual(ensure_showcase('neet_pg', 2024), 9)
        self.assertEqual(
            [row.question_id for row in _rows('neet_pg', 2024)], [q.pk for q in self.neet_2024[3:]],
        )

    def test_ensure_showcase_for_year_fills_every_bank_of_that_year(self):
        self.assertEqual(ensure_showcase_for_year(2024), 25)
        self.assertEqual(
            {bank: len(_rows(bank, 2024)) for bank in SHOWCASE_BANKS},
            {'cms': 10, 'neet_pg': 10, 'ini_cet': 5, 'nursing': 0, 'bcbr': 0},
        )
        self.assertFalse(FreeShowcaseQuestion.objects.filter(year=2023).exists())

    def test_dry_run_reports_each_bank_and_year(self):
        out = StringIO()
        call_command('seed_free_showcase', '--dry-run', stdout=out)
        self.assertIn('neet_pg year=2023: 0/10', out.getvalue())
        self.assertIn('cms year=2024: 0/10', out.getvalue())
        self.assertFalse(FreeShowcaseQuestion.objects.exists())


class FreeNeetPgStudentTests(_BankData):
    """A free NEET PG student opens the answers of their bank's showcase questions, and only those."""

    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.cms_2024 = cls._questions(10, 2024, CMS)
        cls.neet_2024 = cls._questions(12, 2024, NEET)
        cls.legacy_neet_2022 = cls._questions(3, 2022, LEGACY_NEET)
        _seed()
        cls.free = User.objects.create_user(
            username='spe-free', email='spe-free@example.com', password='unused-pw-1', target_exam='NEET PG',
        )
        cls.showcase = cls.neet_2024[0]
        cls.locked = cls.neet_2024[11]  # past the ten free slots

    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.client.force_authenticate(self.free)

    def test_the_neet_pg_showcase_question_is_free_and_another_neet_pg_question_is_not(self):
        from questions.views import user_can_view_answer

        self.assertEqual(FreeShowcaseQuestion.objects.get(question=self.showcase).exam_type, 'neet_pg')
        self.assertFalse(FreeShowcaseQuestion.objects.filter(question=self.locked).exists())
        self.assertTrue(user_can_view_answer(self.free, self.showcase))
        self.assertFalse(user_can_view_answer(self.free, self.locked))
        # An older NEET PG import (exam_type 'cms') is in the NEET PG showcase too.
        self.assertTrue(user_can_view_answer(self.free, self.legacy_neet_2022[0]))

    def test_the_answer_endpoints_open_the_showcase_question_only(self):
        res = self.client.post(f'/api/questions/{self.showcase.pk}/attempt/', {'selected_answer': 'A'}, format='json')
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data['correct_answer'], 'C')
        self.assertEqual(res.data['explanation'], self.showcase.explanation)

        res = self.client.post(f'/api/questions/{self.locked.pk}/attempt/', {'selected_answer': 'A'}, format='json')
        self.assertEqual(res.status_code, 402)
        self.assertEqual(res.data['code'], 'upgrade_required')
        self.assertNotIn('correct_answer', res.data)

        detail = self.client.get(f'/api/questions/{self.showcase.pk}/')
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data['correct_answer'], 'C')
        self.assertEqual(self.client.get(f'/api/questions/{self.locked.pk}/').status_code, 404)


class AdminCurationTests(_BankData):
    """Rows an admin chose are kept as they are; the fill takes the positions they leave free."""

    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.cms_2024 = cls._questions(12, 2024, CMS)
        cls.neet_2024 = cls._questions(12, 2024, NEET)
        cls.cms_2019 = cls._questions(3, 2019, CMS)
        picks = [
            (cls.cms_2024[11], 2024, 0), (cls.cms_2024[5], 2024, 3), (cls.cms_2024[8], 2024, 7),
            (cls.cms_2019[0], 2024, 9),  # an older question in the 2024 showcase
            (cls.neet_2024[6], 2024, 2),
        ]
        cls.admin_rows = [
            FreeShowcaseQuestion.objects.create(question=question, year=year, position=position)
            for question, year, position in picks
        ]

    def test_admin_rows_are_kept_and_the_fill_takes_the_free_positions(self):
        before = _snapshot()
        _seed()
        after = _snapshot()
        for row_id, row in before.items():
            self.assertEqual(after[row_id], row)

        cms_rows = _rows('cms', 2024)
        self.assertEqual([row.position for row in cms_rows], list(range(10)))
        added = {row.position: row.question_id for row in cms_rows if row.id not in before}
        picked = {self.cms_2024[11].pk, self.cms_2024[5].pk, self.cms_2024[8].pk}
        self.assertEqual(sorted(added), [1, 2, 4, 5, 6, 8])
        self.assertEqual(sorted(added.values()), sorted(q.pk for q in self.cms_2024 if q.pk not in picked)[:6])

        neet_rows = _rows('neet_pg', 2024)
        self.assertEqual([row.position for row in neet_rows], list(range(10)))
        self.assertEqual(neet_rows[2].question_id, self.neet_2024[6].pk)

        # The 2019 question an admin put in the 2024 showcase is not offered again for 2019.
        self.assertEqual([row.question_id for row in _rows('cms', 2019)], [q.pk for q in self.cms_2019[1:]])

    def test_a_full_bank_and_year_is_left_alone(self):
        taken = set(FreeShowcaseQuestion.objects.values_list('question_id', flat=True))
        unused = [q for q in self.cms_2024 if q.pk not in taken]
        for question, position in zip(unused, (1, 2, 4, 5, 6, 8)):
            FreeShowcaseQuestion.objects.create(question=question, year=2024, position=position)
        before = _snapshot()
        self.assertEqual(ensure_showcase('cms', 2024), 0)
        self.assertEqual(_snapshot(), before)


class FillIsIdempotentTests(_BankData):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls._questions(12, 2024, CMS)
        cls._questions(12, 2024, NEET)
        cls._questions(4, 2024, INI)
        cls._questions(12, 2023, LEGACY_NEET)

    def test_a_second_run_creates_nothing_and_stays_cheap(self):
        self.assertEqual(_seed()['showcase_created'], 34)
        before = _snapshot()
        with CaptureQueriesContext(connection) as queries:
            summary = _seed()
        self.assertEqual(summary['showcase_created'], 0)
        self.assertEqual(_snapshot(), before)
        # Every deploy runs it (release.sh and start_web.sh both migrate): one query per bank for its
        # years, one count of the rows, one for the scholarship warning; the ini_cet 2024 bank and year
        # has fewer than ten questions and is looked at again (two queries).
        self.assertLessEqual(len(queries), 4 + len(SHOWCASE_BANKS), [q['sql'] for q in queries])
        self.assertEqual(ensure_showcase_for_year(2024), 0)
        self.assertEqual(ensure_showcase('neet_pg', 2023), 0)


class RowBankTests(_BankData):
    """The bank of a row follows its question: on save, in the admin form, and in the 0033 data step."""

    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.cms, cls.cms_b = cls._questions(2, 2024, CMS)
        cls.neet, cls.neet_b = cls._questions(2, 2024, NEET)
        cls.legacy_neet = cls._questions(1, 2024, LEGACY_NEET)[0]
        cls.legacy_ini = cls._questions(1, 2024, LEGACY_INI)[0]
        cls.usmle = cls._questions(1, 2024, {'exam_type': 'usmle', 'exam_source': 'USMLE'})[0]

    def test_a_row_takes_the_bank_of_its_question(self):
        expected = {self.cms: 'cms', self.neet: 'neet_pg', self.legacy_neet: 'neet_pg',
                    self.legacy_ini: 'ini_cet', self.usmle: ''}
        for position, (question, bank) in enumerate(expected.items()):
            row = FreeShowcaseQuestion.objects.create(question_id=question.pk, year=2024, position=position)
            self.assertEqual(FreeShowcaseQuestion.objects.get(pk=row.pk).exam_type, bank, question.exam_source)

    def test_each_bank_has_its_own_positions(self):
        FreeShowcaseQuestion.objects.create(question=self.cms, year=2024, position=0)
        FreeShowcaseQuestion.objects.create(question=self.neet, year=2024, position=0)
        with self.assertRaises(IntegrityError), transaction.atomic():
            FreeShowcaseQuestion.objects.create(question=self.neet_b, year=2024, position=0)

    def test_the_admin_form_sets_the_bank_and_reports_a_taken_position(self):
        FreeShowcaseQuestion.objects.create(question=self.neet, year=2024, position=0)
        request = RequestFactory().post('/admin/accounts/freeshowcasequestion/add/')
        request.user = User.objects.create_user(username='spe-admin', email='spe-admin@local.test', password=None,
                                                role='admin', is_superuser=True, is_staff=True)
        model_admin = django_admin.site._registry[FreeShowcaseQuestion]

        form = model_admin.get_form(request)(data={'question': self.neet_b.pk, 'year': 2024, 'position': 0})
        self.assertFalse(form.is_valid())
        self.assertIn('NEET PG 2024 showcase already has a question at position 0', str(form.errors['position']))
        # The same position is free in the UPSC CMS bank.
        form = model_admin.get_form(request)(data={'question': self.cms.pk, 'year': 2024, 'position': 0})
        self.assertTrue(form.is_valid(), form.errors)
        row = form.save()
        self.assertEqual(FreeShowcaseQuestion.objects.get(pk=row.pk).exam_type, 'cms')

        # Changing the question moves the row to that question's bank.
        form = model_admin.get_form(request, row)(
            data={'question': self.neet_b.pk, 'year': 2024, 'position': 1}, instance=row,
        )
        self.assertTrue(form.is_valid(), form.errors)
        form.save()
        self.assertEqual(FreeShowcaseQuestion.objects.get(pk=row.pk).exam_type, 'neet_pg')

    def test_the_migration_labels_existing_rows_without_moving_them(self):
        # 0033 adds exam_type as '' on every row; bulk_create skips save(), as the old rows had no bank.
        old = [(self.legacy_neet, 0), (self.cms, 1), (self.neet, 2), (self.legacy_ini, 3), (self.usmle, 4)]
        FreeShowcaseQuestion.objects.bulk_create(
            FreeShowcaseQuestion(question=question, year=2021, position=position) for question, position in old
        )
        self.assertEqual(set(FreeShowcaseQuestion.objects.values_list('exam_type', flat=True)), {''})
        label_existing_rows(django_apps, None)
        self.assertEqual(
            list(FreeShowcaseQuestion.objects.order_by('position').values_list('question_id', 'year', 'position',
                                                                              'exam_type')),
            [(self.legacy_neet.pk, 2021, 0, 'neet_pg'), (self.cms.pk, 2021, 1, 'cms'),
             (self.neet.pk, 2021, 2, 'neet_pg'), (self.legacy_ini.pk, 2021, 3, 'ini_cet'),
             (self.usmle.pk, 2021, 4, '')],
        )


class UpgradePathTests(_BankData):
    """Production before 0033: a year's ten rows mix exams (the any-exam fill). After the migration and
    the post-migrate fill each bank has ten, and the old rows are where they were."""

    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.old_questions = []
        for i in range(10):
            cls.old_questions += cls._questions(1, 2021, LEGACY_NEET if i in (2, 5, 8) else CMS)
        cls.more_cms = cls._questions(5, 2021, CMS)
        cls.more_neet = cls._questions(10, 2021, LEGACY_NEET)
        FreeShowcaseQuestion.objects.bulk_create(
            FreeShowcaseQuestion(question=question, year=2021, position=position)
            for position, question in enumerate(cls.old_questions)
        )

    def test_old_rows_stay_and_each_bank_is_topped_up_to_ten(self):
        old = {row['question_id']: (row['year'], row['position'])
               for row in FreeShowcaseQuestion.objects.values('question_id', 'year', 'position')}
        label_existing_rows(django_apps, None)
        summary = _seed()

        self.assertEqual(summary['created_by_bank'], {'cms': 3, 'neet_pg': 7})
        for question_id, place in old.items():
            row = FreeShowcaseQuestion.objects.get(question_id=question_id)
            self.assertEqual((row.year, row.position), place)
        cms_rows, neet_rows = _rows('cms', 2021), _rows('neet_pg', 2021)
        self.assertEqual([row.position for row in cms_rows], list(range(10)))
        self.assertEqual([row.position for row in neet_rows], list(range(10)))
        self.assertEqual(
            {row.question_id for row in cms_rows if row.position in (2, 5, 8)}, {q.pk for q in self.more_cms[:3]},
        )
        self.assertTrue(all(question_bank(row.question) == 'cms' for row in cms_rows))
        self.assertTrue(all(question_bank(row.question) == 'neet_pg' for row in neet_rows))


class BankRuleMatchesTestScopeTests(_BankData):
    """bank_q / question_bank pick the same questions as tests_engine.views.exam_scope_q, which draws a
    bank's tests (a free student's generated tests use the showcase rows of that scope)."""

    CASES = (
        ({'exam_type': 'cms', 'exam_source': 'UPSC CMS'}, 'cms'),
        ({'exam_type': 'cms', 'exam_source': 'NEET PG'}, 'neet_pg'),
        ({'exam_type': 'cms', 'exam_source': 'neet pg (recall)'}, 'neet_pg'),
        ({'exam_type': 'cms', 'exam_source': 'INI-CET (recall)'}, 'ini_cet'),
        ({'exam_type': 'cms', 'exam_source': 'INICET'}, 'ini_cet'),
        ({'exam_type': 'cms', 'exam_source': 'USMLE Step 1'}, ''),
        ({'exam_type': 'cms', 'exam_source': 'FMGE 2023'}, ''),
        ({'exam_type': 'cms', 'exam_source': 'PLAB 1'}, ''),
        ({'exam_type': 'neet_pg', 'exam_source': 'NEET PG'}, 'neet_pg'),
        ({'exam_type': 'neet_pg', 'exam_source': 'UPSC CMS'}, 'neet_pg'),
        ({'exam_type': 'ini_cet', 'exam_source': 'INI-CET'}, 'ini_cet'),
        ({'exam_type': 'usmle', 'exam_source': 'USMLE'}, ''),
        ({'exam_type': 'fmge', 'exam_source': 'FMGE'}, ''),
    )

    def test_bank_rule_matches_exam_scope_q(self):
        from tests_engine.views import exam_scope_q

        questions = [(self._questions(1, 2020, exam)[0], bank) for exam, bank in self.CASES]
        for question, bank in questions:
            self.assertEqual(question_bank(question), bank, question.exam_source)
        for bank in SHOWCASE_BANKS:
            self.assertEqual(
                set(Question.objects.filter(bank_q(bank)).values_list('pk', flat=True)),
                set(Question.objects.filter(exam_scope_q(bank)).values_list('pk', flat=True)),
                bank,
            )
            self.assertEqual(
                set(Question.objects.filter(bank_q(bank)).values_list('pk', flat=True)),
                {question.pk for question, expected in questions if expected == bank},
                bank,
            )
