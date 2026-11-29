"""Self-service account deletion (POST /api/auth/account/delete/, accounts/account_deletion.py)."""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import PaymentAttempt, Subscription, UserIdentity
from questions.models import Question, QuestionBookmark, Subject
from tests_engine.models import Test, TestAttempt

User = get_user_model()
URL = '/api/auth/account/delete/'


class AccountDeletionTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='leaving-student', email='leaving@example.com',
                                             password='unused-pw-1', first_name='Asha', phone='9999999999',
                                             college='Some College', bio='Preparing', supabase_uid='sb-uid-1')
        subject = Subject.objects.create(name='Deletion subject', code='DELSUB')
        question = Question.objects.create(question_text='Q', option_a='a', option_b='b', option_c='c', option_d='d',
                                           correct_answer='A', year=2024, subject=subject)
        QuestionBookmark.objects.create(user=self.user, question=question)
        own_test = Test.objects.create(title='My practice', test_type='mixed', created_by=self.user, is_published=False)
        library = Test.objects.create(title='Library test', test_type='mixed', is_published=True)
        TestAttempt.objects.create(user=self.user, test=library)
        UserIdentity.objects.create(user=self.user, provider='google', subject='google-sub-1', source='signup')
        Subscription.objects.create(user=self.user, plan='1_year', status='active',
                                    expires_at=timezone.now() + timedelta(days=30))
        PaymentAttempt.objects.create(user=self.user, razorpay_order_id='order_del_1', amount='1999.00')
        self.own_test_id, self.library_id = own_test.id, library.id
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_confirmation_is_required(self):
        r = self.client.post(URL, {}, format='json')
        self.assertEqual((r.status_code, r.data['code']), (400, 'confirmation_required'))
        self.user.refresh_from_db()
        self.assertTrue(self.user.is_active)
        self.assertTrue(QuestionBookmark.objects.filter(user=self.user).exists())

    def test_personal_data_goes_payments_stay_on_an_anonymised_account(self):
        r = self.client.post(URL, {'confirm': 'DELETE'}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data, {'deleted': True})
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_active)
        self.assertFalse(self.user.has_usable_password())
        self.assertEqual(self.user.email, f'deleted-{self.user.pk}@deleted.invalid')
        self.assertEqual(self.user.username, f'deleted-{self.user.pk}')
        self.assertEqual((self.user.first_name, self.user.phone, self.user.college, self.user.bio), ('', '', '', ''))
        self.assertIsNone(self.user.supabase_uid)
        # Personal data and sign-in links are gone ...
        self.assertFalse(QuestionBookmark.objects.filter(user=self.user).exists())
        self.assertFalse(TestAttempt.objects.filter(user=self.user).exists())
        self.assertFalse(UserIdentity.objects.filter(user=self.user).exists())
        self.assertFalse(Test.objects.filter(id=self.own_test_id).exists())
        # ... the library and the payment records are not.
        self.assertTrue(Test.objects.filter(id=self.library_id).exists())
        self.assertEqual(Subscription.objects.filter(user=self.user).count(), 1)
        self.assertEqual(PaymentAttempt.objects.filter(user=self.user).count(), 1)

    def test_admin_and_staff_accounts_are_refused(self):
        admin = User.objects.create_user(username='an-admin', email='admin@example.com', password='unused-pw-2',
                                         is_staff=True)
        self.client.force_authenticate(admin)
        r = self.client.post(URL, {'confirm': 'DELETE'}, format='json')
        self.assertEqual((r.status_code, r.data['code']), (403, 'account_protected'))
        admin.refresh_from_db()
        self.assertTrue(admin.is_active)

    def test_signed_out_requests_are_rejected(self):
        r = APIClient().post(URL, {'confirm': 'DELETE'}, format='json')
        self.assertIn(r.status_code, (401, 403))
