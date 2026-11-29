"""/practice follows the student's exam (2026-11-29): GET /api/questions/practice_queue/ draws from the bank of
the ``exam`` parameter or the profile's target exam (questions/exam_catalog.py; FMGE and MBBS practise from the
NEET PG bank, USMLE has none and keeps every bank). It used to mix every bank for everyone, and a free student's
fallback served the oldest free questions of any bank, i.e. UPSC CMS ones for a NEET PG student."""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models_freemium import FreeShowcaseQuestion
from questions.models import Question, Subject

User = get_user_model()
URL = '/api/questions/practice_queue/'

CMS = dict(exam_type='cms', exam_source='UPSC CMS')
NEET = dict(exam_type='neet_pg', exam_source='NEET PG (recall)')
# An older import: exam_type left at its 'cms' default, the exam only in exam_source.
NEET_LEGACY = dict(exam_type='cms', exam_source='NEET PG')
INI = dict(exam_type='ini_cet', exam_source='INI-CET (recall)')


def _questions(prefix, n, subject, **fields):
    data = dict(option_a='A', option_b='B', option_c='C', option_d='D', correct_answer='A', year=2024)
    data.update(fields)
    Question.objects.bulk_create([Question(question_text=f'{prefix} {i}', subject=subject, **data) for i in range(n)])
    return set(Question.objects.filter(question_text__startswith=f'{prefix} ').values_list('id', flat=True))


def _user(name, target_exam, *, premium=False):
    user = User.objects.create_user(username=name, password='unused-pw-7', target_exam=target_exam)
    if premium:
        from accounts.models import Subscription
        Subscription.objects.create(user=user, plan='1_year', status='active',
                                    expires_at=timezone.now() + timedelta(days=365))
    return user


class PracticeQueueBankTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        subject = Subject.objects.create(name='Practice Bank Subject', code='PRBANK')
        cls.cms = _questions('PBCMS', 3, subject, year=2020, **CMS)
        cls.neet = _questions('PBNEET', 3, subject, year=2021, **NEET) | _questions('PBLEG', 1, subject, year=2021, **NEET_LEGACY)
        cls.neet_2022 = _questions('PBNEETB', 2, subject, year=2022, **NEET)
        cls.ini = _questions('PBINI', 2, subject, year=2021, **INI)
        cls.everything = cls.cms | cls.neet | cls.neet_2022 | cls.ini

    def queue(self, user, **params):
        client = APIClient()
        client.force_authenticate(user)
        r = client.get(URL, {'mode': 'random', 'count': 50, **params})
        self.assertEqual(r.status_code, 200, getattr(r, 'data', None))
        return r.data

    def test_the_profile_exam_picks_the_bank(self):
        self.assertEqual(set(self.queue(_user('pb-neet', 'NEET PG', premium=True))['question_ids']), self.neet | self.neet_2022)
        # FMGE and MBBS practise from the NEET PG bank, older NEET PG rows included.
        self.assertEqual(set(self.queue(_user('pb-fmge', 'FMGE', premium=True))['question_ids']), self.neet | self.neet_2022)
        self.assertEqual(set(self.queue(_user('pb-cms', 'UPSC CMS', premium=True))['question_ids']), self.cms)
        self.assertEqual(set(self.queue(_user('pb-ini', 'INI-CET', premium=True))['question_ids']), self.ini)
        # USMLE has no bank: every bank, as before.
        self.assertEqual(set(self.queue(_user('pb-usmle', 'USMLE', premium=True))['question_ids']), self.everything)

    def test_an_exam_parameter_wins_and_an_unknown_one_is_ignored(self):
        user = _user('pb-param', 'NEET PG', premium=True)
        self.assertEqual(set(self.queue(user, exam='cms')['question_ids']), self.cms)
        self.assertEqual(set(self.queue(user, exam='INI-CET')['question_ids']), self.ini)
        self.assertEqual(set(self.queue(user, exam='astrology')['question_ids']), self.neet | self.neet_2022)

    def test_a_free_students_fallback_serves_their_own_banks_free_questions(self):
        # The oldest free rows are UPSC CMS ones (2020): the old fallback served them to everyone.
        for position, qid in enumerate(sorted(self.cms)):
            FreeShowcaseQuestion.objects.create(question_id=qid, year=2020, position=position)
        neet_free = sorted(self.neet)[:2]
        for position, qid in enumerate(neet_free):
            FreeShowcaseQuestion.objects.create(question_id=qid, year=2021, position=position)
        free = _user('pb-free-neet', 'NEET PG')
        # Its own free questions only.
        data = self.queue(free)
        self.assertEqual(set(data['question_ids']), set(neet_free))
        self.assertEqual((data['freemium'], data['showcase_count']), (True, 2))
        # 2022 has NEET PG questions but none free: the fallback is NEET PG's free questions, never UPSC CMS ones.
        data = self.queue(free, mode='custom', year=2022)
        self.assertEqual(set(data['question_ids']), set(neet_free))
        self.assertTrue(set(data['question_ids']).isdisjoint(self.cms))
