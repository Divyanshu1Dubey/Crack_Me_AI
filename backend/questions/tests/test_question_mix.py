"""The question bank's "Mixed for you" order (?order=mixed, questions.views.daily_mix_key).

The bank used to open on the newest-imported block (``-id``: one year, one subject, e.g. "2013 · Community
Medicine" again and again). With ?order=mixed a page mixes years, papers and subjects; the order is the same all day
(pages never repeat or skip a question) and changes every day. Callers that send no ?order (admin pages, exam mode,
search) keep the old order, and an explicit ?ordering= wins."""
from datetime import date, timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Subscription
from accounts.models_freemium import FreeShowcaseQuestion
from questions.models import Question, Subject
from questions.views import daily_mix_key

User = get_user_model()
URL = '/api/questions/'
YEARS = range(2016, 2026)


def _rows(res):
    data = res.data
    return data['results'] if isinstance(data, dict) and 'results' in data else data


class QuestionMixTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        subjects = [Subject.objects.create(name=n, code=c, exam_type='cms')
                    for n, c in (('General Medicine', 'MIXMED'), ('Community Medicine', 'MIXPSM'))]
        # Imported one year after another, like the real bank: newest-imported = one year, one subject.
        for year in YEARS:
            for subject in subjects:
                Question.objects.bulk_create([Question(
                    exam_type='cms', exam_source='UPSC CMS', question_text=f'{year} {subject.code} {i}',
                    option_a='a', option_b='b', option_c='c', option_d='d', correct_answer='A', year=year,
                    subject=subject, paper=1 if subject.code == 'MIXMED' else 2, display_number=i + 1,
                ) for i in range(12)])
        # The bank's practice questions (year 0, "Expert Curated"), imported last.
        Question.objects.bulk_create([Question(
            exam_type='cms', exam_source='UPSC CMS', question_text=f'practice {i}', option_a='a', option_b='b',
            option_c='c', option_d='d', correct_answer='A', year=0, subject=subjects[i % 2],
        ) for i in range(30)])
        cls.pyqs = Question.objects.filter(year__gt=0).count()
        cls.total = Question.objects.count()
        cls.member = User.objects.create_user(username='member', email='member@example.com', password='x')
        now = timezone.now()
        Subscription.objects.create(user=cls.member, plan='1_year', plan_display_name='1 Year', amount_paid=0,
                                    status='active', starts_at=now, expires_at=now + timedelta(days=365))
        cls.free = User.objects.create_user(username='free', email='free@example.com', password='x')

    def get(self, user, **params):
        client = APIClient()
        client.force_authenticate(user)
        res = client.get(URL, params)
        self.assertEqual(res.status_code, 200, res.data)
        return res

    def test_without_order_the_list_keeps_its_old_order(self):
        rows = _rows(self.get(self.member, page_size=20))
        self.assertEqual(rows[0]['id'], Question.objects.order_by('-id').first().id)

    def test_a_mixed_page_spreads_years_and_subjects(self):
        old = _rows(self.get(self.member, page_size=20))
        mixed = _rows(self.get(self.member, page_size=20, order='mixed'))
        self.assertEqual(len({r['year'] for r in old}), 1)  # the old opening: one block
        self.assertGreaterEqual(len({r['year'] for r in mixed}), 5)
        self.assertEqual(len({r['subject_name'] for r in mixed}), 2)

    def test_mixed_pages_show_every_question_exactly_once(self):
        seen = []
        for page in range(1, 20):
            res = self.get(self.member, page_size=50, page=page, order='mixed')
            seen += [r['id'] for r in _rows(res)]
            if not res.data.get('next'):
                break
        self.assertEqual(len(seen), self.total)
        self.assertEqual(len(set(seen)), self.total)

    def test_past_year_questions_come_before_practice_questions(self):
        years = []
        for page in range(1, 20):
            res = self.get(self.member, page_size=50, page=page, order='mixed')
            years += [r['year'] for r in _rows(res)]
            if not res.data.get('next'):
                break
        self.assertEqual(years.index(0), self.pyqs)          # every PYQ first...
        self.assertTrue(all(y == 0 for y in years[self.pyqs:]))  # ...then the practice questions
        self.assertEqual(len({r['year'] for r in _rows(self.get(self.member, page_size=20, year=0))}), 1)

    def test_an_explicit_ordering_wins(self):
        rows = _rows(self.get(self.member, page_size=20, order='mixed', ordering='-year,paper,display_number'))
        self.assertEqual({r['year'] for r in rows}, {max(YEARS)})
        self.assertEqual([r['display_number'] for r in rows[:3]], [1, 2, 3])

    def test_the_mix_is_stable_within_a_day_and_changes_daily(self):
        def order(day):
            return list(Question.objects.annotate(k=daily_mix_key(day)).order_by('k', 'id').values_list('id', flat=True))
        today = date(2026, 11, 29)
        self.assertEqual(order(today), order(today))
        self.assertNotEqual(order(today), order(today + timedelta(days=1)))

    def test_free_accounts_see_their_free_questions_first_then_a_mix(self):
        free_ids = list(Question.objects.filter(year=2020).order_by('id').values_list('id', flat=True)[:4])
        for position, qid in enumerate(free_ids):
            FreeShowcaseQuestion.objects.create(question_id=qid, exam_type='cms', year=2020, position=position)
        rows = _rows(self.get(self.free, page_size=20, order='mixed'))
        self.assertEqual({r['id'] for r in rows[:4]}, set(free_ids))
        self.assertTrue(all(r['is_showcase'] for r in rows[:4]))
        self.assertGreaterEqual(len({r['year'] for r in rows[4:]}), 4)
