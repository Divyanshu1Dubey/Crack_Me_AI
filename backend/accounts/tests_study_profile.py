"""Study profile (Settings -> Study profile): the fields PATCH /api/auth/profile/ accepts, and their validation."""
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.profile_options import EDUCATION_CHOICES, INDIAN_STATES, MAX_PREFERRED_SUBJECTS, PROFILE_SUBJECTS

User = get_user_model()
PROFILE = '/api/auth/profile/'


class StudyProfileTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='study-me', email='study-me@example.com', password='unused-pw-9')
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def patch(self, **data):
        return self.client.patch(PROFILE, data, format='json')

    def test_the_profile_returns_and_saves_the_study_fields(self):
        empty = self.client.get(PROFILE).data
        for field in ('education_status', 'graduation_year', 'state', 'exam_attempt', 'daily_study_hours', 'preferred_subjects', 'bio'):
            self.assertIn(field, empty)
        self.assertEqual(empty['preferred_subjects'], [])
        r = self.patch(education_status='intern', graduation_year=2025, state='Kerala', exam_attempt=2,
                       daily_study_hours=6.25, preferred_subjects=['Paediatrics', 'General Medicine', 'Paediatrics'],
                       bio='  Intern preparing for UPSC CMS 2027.  ')
        self.assertEqual(r.status_code, 200, r.data)
        self.user.refresh_from_db()
        self.assertEqual((self.user.education_status, self.user.graduation_year, self.user.state, self.user.exam_attempt),
                         ('intern', 2025, 'Kerala', 2))
        self.assertEqual(self.user.daily_study_hours, 6.2)  # one decimal
        self.assertEqual(self.user.preferred_subjects, ['Paediatrics', 'General Medicine'])  # duplicates dropped
        self.assertEqual(self.user.bio, 'Intern preparing for UPSC CMS 2027.')
        self.assertEqual(self.patch(state='', graduation_year=None, exam_attempt=None).status_code, 200)  # can be cleared

    def test_values_outside_the_allowed_sets_are_refused(self):
        for bad in ({'education_status': 'professor'}, {'graduation_year': 1900}, {'exam_attempt': 0},
                    {'daily_study_hours': 20}, {'state': 'Atlantis'}, {'preferred_subjects': ['Astrology']},
                    {'preferred_subjects': 'General Medicine'}, {'preferred_subjects': PROFILE_SUBJECTS[:MAX_PREFERRED_SUBJECTS + 1]},
                    {'bio': 'x' * 281}):
            r = self.patch(**bad)
            self.assertEqual(r.status_code, 400, bad)
        self.user.refresh_from_db()
        self.assertEqual((self.user.education_status, self.user.state, self.user.preferred_subjects), ('', '', []))

    def test_the_option_lists_are_sane(self):
        self.assertEqual(len(INDIAN_STATES), len(set(INDIAN_STATES)))
        self.assertIn('Delhi', INDIAN_STATES)
        self.assertEqual(len(PROFILE_SUBJECTS), len(set(PROFILE_SUBJECTS)))
        self.assertEqual({value for value, _ in EDUCATION_CHOICES} >= {'mbbs_student', 'intern', 'graduate'}, True)
