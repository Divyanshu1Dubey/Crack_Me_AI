"""Self-service account deletion (2026-11-29).

Google Play requires apps with accounts to let users delete their account from inside the app and from a web page,
and the Terms promise "Settings > Delete Account". POST /api/auth/account/delete/ ({"confirm": "DELETE"}) runs
``delete_account``:

* **Deleted:** the student's learning data and content (attempts and answers, practice state, bookmarks, notes,
  flashcards, mistakes, quests, discussions and votes, AI chats and usage, progress, streaks, badges, feedback and
  contact messages, job bookmarks, uploads and their generated practice tests), and every way to sign in (linked
  Google identities, sessions, devices).
* **Kept, on an anonymised account:** payment records (PaymentAttempt, Subscription, CouponRedemption) and the token
  ledger, which tax law and payment disputes require. Name, email, phone and every profile field are erased, the
  password is made unusable and the account is deactivated, so nothing left identifies the person.
* Question error reports stay (they improve the bank) without the reporter.

Admin and staff accounts are refused: another admin removes them, so the platform is never locked out.
"""
from __future__ import annotations

from django.apps import apps
from django.db import transaction

DELETED_EMAIL_DOMAIN = 'deleted.invalid'

# (app_label, model, user field): rows that are the student's own data, deleted with the account.
PERSONAL_DATA = [
    ('questions', 'QuestionAttemptLog', 'user'),
    ('questions', 'QuestionAttempt', 'user'),
    ('questions', 'QuestionPracticeState', 'user'),
    ('questions', 'QuestionBookmark', 'user'),
    ('questions', 'Note', 'user'),
    ('questions', 'Flashcard', 'user'),
    ('questions', 'MistakeNotebook', 'user'),
    ('questions', 'StudyTimeBreakdown', 'user'),
    ('questions', 'UserQuest', 'user'),
    ('questions', 'QuestStreak', 'user'),
    ('questions', 'DiscussionVote', 'user'),
    ('questions', 'DiscussionReport', 'reporter'),
    ('library', 'LibraryBookmark', 'user'),
    ('library', 'LibraryCollection', 'user'),
    ('library', 'LibraryReadingProgress', 'user'),
    ('library', 'LibraryNote', 'user'),
    ('questions', 'UserBlock', 'blocker'),
    ('questions', 'UserBlock', 'blocked'),
    ('questions', 'Discussion', 'user'),
    ('tests_engine', 'TestAttempt', 'user'),
    ('ai_engine', 'ChatSession', 'user'),
    ('ai_engine', 'AITutorDailyUsage', 'user'),
    ('analytics', 'UserTopicPerformance', 'user'),
    ('analytics', 'DailyActivity', 'user'),
    ('analytics', 'StudyStreak', 'user'),
    ('analytics', 'XPEvent', 'user'),
    ('analytics', 'UserBadge', 'user'),
    ('analytics', 'Feedback', 'user'),
    ('analytics', 'ContactMessage', 'user'),
    ('jobs', 'JobBookmark', 'user'),
    ('textbooks', 'PDFUpload', 'user'),
    ('knowledge_base', 'UserUploadAttestation', 'user'),
    # Sign-in: linked identities (Google), sessions and devices.
    ('accounts', 'UserIdentity', 'user'),
    ('accounts', 'AuthSession', 'user'),
    ('accounts', 'UserDevice', 'user'),
    ('accounts', 'TokenBalance', 'user'),
]

# (app_label, model, user field): rows kept without the person.
DETACH = [
    ('questions', 'QuestionFeedback', 'user'),
    ('ai_engine', 'AIFeedback', 'user'),
]


class AccountDeletionRefused(Exception):
    """The account may not be deleted this way (admin or staff)."""


def is_protected(user) -> bool:
    return bool(user.is_staff or user.is_superuser or getattr(user, 'role', '') == 'admin')


def delete_account(user) -> dict[str, int]:
    """Delete ``user``'s personal data and close the account; returns rows deleted per model."""
    if is_protected(user):
        raise AccountDeletionRefused('Admin and staff accounts are removed by another admin.')
    deleted: dict[str, int] = {}
    with transaction.atomic():
        # Practice tests the student generated (private, never published): their own content.
        test_model = apps.get_model('tests_engine', 'Test')
        count, _ = test_model.objects.filter(created_by=user, is_published=False).delete()
        deleted['tests_engine.Test'] = count
        for app_label, model_name, field in PERSONAL_DATA:
            model = apps.get_model(app_label, model_name)
            count, _ = model.objects.filter(**{field: user}).delete()
            deleted[f'{app_label}.{model_name}'] = count
        for app_label, model_name, field in DETACH:
            model = apps.get_model(app_label, model_name)
            model.objects.filter(**{field: user}).update(**{field: None})

        user.username = f'deleted-{user.pk}'
        user.email = f'deleted-{user.pk}@{DELETED_EMAIL_DOMAIN}'
        user.first_name = ''
        user.last_name = ''
        for field, value in {
            'supabase_uid': None, 'phone': '', 'college': '', 'avatar_url': '', 'bio': '', 'state': '',
            'education_status': '', 'graduation_year': None, 'exam_attempt': None, 'daily_study_hours': None,
            'preferred_subjects': [], 'target_year': None, 'ui_preferences': {}, 'last_seen': None,
            'email_verified_at': None, 'current_session_id': '', 'session_key': None,
            'scholarship_challenge': None, 'active_exam_track': None,
        }.items():
            if hasattr(user, field):
                setattr(user, field, value)
        user.set_unusable_password()
        user.is_active = False
        user.save()
    return deleted
