"""The exam a student prepares for (PATCH /api/auth/profile/ target_exam): one of the exams of
questions/exam_catalog.py, stored as its profile label, which the AI features and tests read."""
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIClient

from questions.exam_catalog import EXAMS, EXAM_KEYS, bank_for, exam_for, exam_for_user, exam_key

User = get_user_model()
PROFILE = '/api/auth/profile/'


class TargetExamProfileTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='exam-me', email='exam-me@example.com', password='unused-pw-9')
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_any_label_or_slug_is_stored_as_the_exams_profile_label(self):
        for sent, stored in (('neet-pg', 'NEET PG'), ('NEET PG', 'NEET PG'), ('ini_cet', 'INI-CET'), ('fmge', 'FMGE'),
                             ('MBBS', 'MBBS'), ('usmle', 'USMLE'), ('NORCET', 'Nursing Officer'), ('bcbr', 'BCBR'),
                             ('state medical officer', 'State Medical Officer'), ('UPSC CMS', 'UPSC CMS')):
            r = self.client.patch(PROFILE, {'target_exam': sent}, format='json')
            self.assertEqual(r.status_code, 200, r.data)
            self.user.refresh_from_db()
            self.assertEqual(self.user.target_exam, stored, sent)
            self.assertEqual(exam_for_user(self.user).profile_label, stored)

    def test_an_unknown_exam_is_refused_and_nothing_changes(self):
        r = self.client.patch(PROFILE, {'target_exam': 'Astrology finals'}, format='json')
        self.assertEqual(r.status_code, 400)
        self.assertIn('target_exam', r.data)
        self.user.refresh_from_db()
        self.assertEqual(self.user.target_exam, 'UPSC CMS')


class ExamCatalogTests(SimpleTestCase):
    def test_every_exam_is_listed_once_with_its_bank(self):
        self.assertEqual(tuple(EXAMS), EXAM_KEYS)
        self.assertEqual(bank_for('FMGE'), 'neet_pg')
        self.assertEqual(bank_for('MBBS'), 'neet_pg')
        self.assertIsNone(bank_for('USMLE'))
        self.assertEqual(bank_for('UPSC CMS'), 'cms')
        self.assertEqual(bank_for('Nursing Officer'), 'nursing')
        self.assertEqual(bank_for('BCBR'), 'bcbr')
        self.assertEqual(bank_for('State Medical Officer'), 'neet_pg')

    def test_labels_and_unknown_values(self):
        self.assertEqual(exam_key('NEET PG'), 'neet_pg')
        self.assertEqual(exam_key('Medical Officer'), 'cms')
        self.assertEqual(exam_key(None), 'cms')
        self.assertEqual(exam_key('nope', default=''), '')
        self.assertEqual(exam_for('ini-cet').name, 'INI-CET')

    def test_mock_patterns_are_the_official_ones(self):
        neet = EXAMS['neet_pg'].mock
        self.assertEqual((neet.questions, neet.minutes, neet.negative_fraction), (180, 210, 0.25))
        fmge = EXAMS['fmge'].mock
        self.assertEqual((fmge.questions, fmge.minutes, fmge.negative_fraction, fmge.parts), (150, 150, 0.0, 2))
        self.assertIsNone(EXAMS['mbbs'].mock)
        self.assertIsNone(EXAMS['usmle'].mock)
