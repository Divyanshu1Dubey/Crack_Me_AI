from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import DatabaseError, IntegrityError, transaction
from .models import AdminAuditLog, TokenBalance, TokenConfig, TokenTransaction
from .supabase_auth import sync_user_to_supabase_auth

User = get_user_model()


def _is_unmetered_staff(user) -> bool:
    """Admins, superusers and staff: AI use is never metered or capped.

    Mirrors ai_engine.views._is_unmetered_staff (the enforcement), so the
    token wallet's ``unlimited_ai`` and the profile's AI tutor cap tell staff
    the same thing the AI endpoints do (tests_wave3b_auth pins the parity).
    """
    return bool(
        getattr(user, 'is_admin', False) or getattr(user, 'is_superuser', False)
        or getattr(user, 'is_staff', False)
    )


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password2 = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'password', 'password2',
                  'first_name', 'last_name', 'phone', 'target_exam', 'target_year']

    def validate(self, data):
        if data['password'] != data['password2']:
            raise serializers.ValidationError({"password": "Passwords must match."})
        validate_password(data['password'])
        return data

    def create(self, validated_data):
        validated_data.pop('password2')
        raw_password = validated_data.get('password', '')
        user = User.objects.create_user(**validated_data)

        # Optional: mirror user into Supabase Auth so it appears in Supabase Auth > Users.
        # Requires SUPABASE_AUTH_MIRROR_ENABLED=true and service-role credentials.
        try:
            sync_user_to_supabase_auth(
                email=user.email,
                password=raw_password,
                username=user.username,
            )
        except Exception:
            # Registration should remain successful even if Supabase mirror fails.
            pass

        # Auto-create token balance for new users
        try:
            TokenBalance.objects.get_or_create(user=user)
        except DatabaseError:
            # Keep registration functional even if token tables are not migrated yet.
            pass
        return user


class UserSerializer(serializers.ModelSerializer):
    """Serializer for user profile — includes token balance info."""
    # The public handle (discussions, leaderboard). The learner may change it
    # (PATCH /api/auth/profile/); a new value must pass
    # accounts.handles.handle_error. An unchanged value is accepted as is, so
    # older usernames that predate those rules never block a profile save.
    username = serializers.CharField(required=False, max_length=150)
    role = serializers.SerializerMethodField()
    is_admin = serializers.SerializerMethodField()
    token_info = serializers.SerializerMethodField()
    # Whether an active plan (Subscription row) exists, not the raw column:
    # the bare flag was set without payment by the removed /auth/subscribe/
    # endpoint and grants nothing (accounts.utils.is_premium).
    is_subscribed = serializers.SerializerMethodField()
    subscription_info = serializers.SerializerMethodField()

    is_online = serializers.SerializerMethodField()
    # Freemium conversion layer (Task 9): exposes per-user AI tutor daily
    # counter + per-year showcase quota so the frontend can render the
    # <UsageBanner> "X/2 AI chats used today" copy and the question bank
    # can show the showcase progress badge.
    ai_tutor_used_today = serializers.SerializerMethodField()
    ai_tutor_daily_cap = serializers.SerializerMethodField()
    showcase_questions_remaining = serializers.SerializerMethodField()
    is_premium = serializers.SerializerMethodField()
    # Django-native sign-in (AUTH_PROVIDER=django): how this account can sign
    # in ({password, google}; Settings -> Sign-in methods) and whether its
    # email address is verified.
    auth_methods = serializers.SerializerMethodField()
    email_verified = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name',
                  'phone', 'college', 'role', 'target_exam', 'target_year', 'avatar_url',
                  'education_status', 'graduation_year', 'state', 'exam_attempt', 'daily_study_hours',
                  'preferred_subjects', 'bio',
                  'created_at', 'is_admin', 'token_info', 'profile_bonus_rewarded', 'is_subscribed',
                  'scholarship_test_passed', 'scholarship_test_attempts', 'scholarship_granted_price',
                  'subscription_info', 'last_seen', 'is_online',
                  'ai_tutor_used_today', 'ai_tutor_daily_cap',
                  'showcase_questions_remaining', 'is_premium', 'auth_methods', 'email_verified']
        read_only_fields = ['id', 'email', 'role', 'created_at', 'token_info', 'profile_bonus_rewarded', 'is_subscribed', 'scholarship_test_passed', 'scholarship_test_attempts', 'scholarship_granted_price', 'subscription_info', 'last_seen', 'is_online', 'ai_tutor_used_today', 'ai_tutor_daily_cap', 'showcase_questions_remaining', 'is_premium', 'auth_methods', 'email_verified']

    def validate_target_exam(self, value):
        """One of the exams the app serves (questions/exam_catalog.py), stored as its profile label ("NEET PG")."""
        from questions.exam_catalog import EXAMS, exam_key
        key = exam_key(value, default='')
        if key not in EXAMS:
            raise serializers.ValidationError(
                'Choose one of: ' + ', '.join(exam.profile_label for exam in EXAMS.values()) + '.')
        return EXAMS[key].profile_label

    # ── study profile (accounts/profile_options.py) ─────────────────────────
    def validate_graduation_year(self, value):
        from django.utils import timezone

        if value is not None and not (1960 <= value <= timezone.now().year + 7):
            raise serializers.ValidationError('Enter a year between 1960 and the expected year of completion.')
        return value

    def validate_exam_attempt(self, value):
        if value is not None and not (1 <= value <= 15):
            raise serializers.ValidationError('Enter an attempt number from 1 to 15.')
        return value

    def validate_daily_study_hours(self, value):
        if value is not None and not (0 <= value <= 16):
            raise serializers.ValidationError('Daily study hours must be between 0 and 16.')
        return round(value, 1) if value is not None else value

    def validate_state(self, value):
        from .profile_options import INDIAN_STATES

        value = (value or '').strip()
        if value and value not in INDIAN_STATES:
            raise serializers.ValidationError('Choose a state or union territory from the list.')
        return value

    def validate_preferred_subjects(self, value):
        from .profile_options import MAX_PREFERRED_SUBJECTS, PROFILE_SUBJECTS

        if not isinstance(value, list) or not all(isinstance(s, str) for s in value):
            raise serializers.ValidationError('A list of subjects.')
        chosen = list(dict.fromkeys(s.strip() for s in value if s.strip()))
        unknown = [s for s in chosen if s not in PROFILE_SUBJECTS]
        if unknown:
            raise serializers.ValidationError(f'Unknown subject: {unknown[0]}.')
        if len(chosen) > MAX_PREFERRED_SUBJECTS:
            raise serializers.ValidationError(f'Choose up to {MAX_PREFERRED_SUBJECTS} subjects.')
        return chosen

    def validate_bio(self, value):
        return (value or '').strip()

    def validate_username(self, value):
        from .handles import handle_error

        if self.instance is not None and value == self.instance.username:
            return value
        problem = handle_error(value, user=self.instance, User=User)
        if problem:
            raise serializers.ValidationError(problem)
        return value

    def update(self, instance, validated_data):
        """Write only the fields this request edited.

        ModelSerializer.update() calls instance.save() with no update_fields,
        rewriting the whole row from the snapshot loaded at the start of the
        request. A concurrent change (payment webhook flipping
        is_subscribed, an admin block, the profile bonus flag) was silently
        undone by any profile edit.
        """
        from .handles import HANDLE_TAKEN_MESSAGE

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if validated_data:
            try:
                with transaction.atomic():
                    instance.save(update_fields=list(validated_data))
            except IntegrityError:
                # Another account took this username after validate_username ran.
                if 'username' in validated_data:
                    raise serializers.ValidationError({'username': [HANDLE_TAKEN_MESSAGE]})
                raise
        return instance

    def get_is_online(self, obj):
        from django.utils import timezone
        from datetime import timedelta
        if obj.last_seen:
            return (timezone.now() - obj.last_seen) < timedelta(minutes=10)
        return False

    def get_auth_methods(self, obj):
        from .native_auth import auth_methods

        return auth_methods(obj)

    def get_email_verified(self, obj):
        return getattr(obj, 'email_verified_at', None) is not None

    def get_role(self, obj):
        return 'admin' if obj.is_admin else 'student'

    def get_is_admin(self, obj):
        return obj.is_admin

    def _active_subscription(self, obj):
        """Subscription.get_active_subscription(obj), once per user per serializer."""
        from .models import Subscription

        cache = self.__dict__.setdefault('_active_subscription_cache', {})
        if obj.pk not in cache:
            cache[obj.pk] = Subscription.get_active_subscription(obj)
        return cache[obj.pk]

    def get_is_subscribed(self, obj):
        return self._active_subscription(obj) is not None

    def get_subscription_info(self, obj):
        """Return current subscription details for the user.

        From Subscription rows only: the bare ``is_subscribed`` flag (no row)
        used to produce a "Legacy Early Bird (Lifetime)" stub, but the removed
        unpaid /auth/subscribe/ endpoint set that flag for anyone. Accounts
        that paid before the Subscription model got real rows (accounts.0026).
        """
        sub = self._active_subscription(obj)
        if sub:
            return {
                'plan': sub.plan,
                'plan_display_name': sub.plan_display_name,
                'status': sub.status,
                'is_active': sub.is_active,
                'starts_at': sub.starts_at.isoformat() if sub.starts_at else None,
                'expires_at': sub.expires_at.isoformat() if sub.expires_at else None,
                'days_remaining': sub.days_remaining,
                'amount_paid': float(sub.amount_paid),
            }
        return None

    def get_token_info(self, obj):
        """Return current token balance summary for the user."""
        try:
            balance, _ = TokenBalance.objects.get_or_create(user=obj)
            config = TokenConfig.get_config()
        except DatabaseError:
            return {
                'available': 0,
                'purchased': 0,
                'feedback_credits': 0,
                'daily_used': 0,
                'weekly_used': 0,
                'daily_limit': 0,
                'weekly_limit': 0,
                'total_used': 0,
                'is_admin': obj.is_admin,
            }
        return {
            'available': balance.available_tokens,
            'purchased': balance.purchased_tokens,
            'feedback_credits': balance.feedback_credits,
            'daily_used': balance.daily_tokens_used,
            'weekly_used': balance.weekly_tokens_used,
            'daily_limit': config.free_daily_tokens,
            'weekly_limit': config.free_weekly_tokens,
            'total_used': balance.total_tokens_used,
            'is_admin': obj.is_admin,
        }

    # ── Freemium conversion layer (Task 9) ───────────────────────────
    def get_is_premium(self, obj):
        """True if the user has any active subscription OR is admin/staff.

        Mirrors `accounts.utils.is_premium()` — exposed inline here so the
        frontend can gate render logic without making a second API call.
        Admins and lifetime subscribers always read as premium.
        """
        try:
            from .utils import is_premium
            return bool(is_premium(obj))
        except Exception:
            # Never let a freemium payload crash the profile fetch.
            return bool(getattr(obj, 'is_admin', False))

    def get_ai_tutor_used_today(self, obj):
        """Today's AI tutor message count for this user (0 if no row).

        Premium, admin and staff users always read as 0 so the soft banner's
        progress copy (`X/2`) is hidden — they are unlimited.
        """
        try:
            from ai_engine.models_usage import get_today_usage
            if _is_unmetered_staff(obj) or self.get_is_premium(obj):
                return 0
            return int(get_today_usage(obj))
        except Exception:
            # Never break profile fetch on freemium telemetry lookup.
            return 0

    def get_ai_tutor_daily_cap(self, obj):
        """Daily AI tutor cap for this user. Premium, admin and staff → None (unlimited).

        Same source as the enforcement (ai_engine.views._ai_tutor_cap, i.e.
        TokenConfig.ai_tutor_daily_cap), so the usage banner shows the real cap.
        Staff are exempt there too (ai_engine.views._is_unmetered_staff).
        """
        try:
            from ai_engine.views import _ai_tutor_cap
            if _is_unmetered_staff(obj) or self.get_is_premium(obj):
                return None
            return int(_ai_tutor_cap())
        except Exception:
            return 2

    def get_showcase_questions_remaining(self, obj):
        """Count of FreeShowcaseQuestion rows per year for the user's track.

        Premium users → None (they see the full bank, no per-year cap).
        Free users → 10 (the admin-curated ceiling — UI can refine per year).
        """
        try:
            if self.get_is_premium(obj):
                return None
            from accounts.models_freemium import FreeShowcaseQuestion
            # 10/year is the admin-curated ceiling. We just confirm at least
            # one year has been curated; if not, surface 0 so the banner can
            # prompt "no showcase for your track yet — subscribe for full PYQ".
            return int(FreeShowcaseQuestion.objects.values('year').distinct().count() and 10)
        except Exception:
            return 10


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField()


class TokenBalanceSerializer(serializers.ModelSerializer):
    """Full token balance details for the settings/token page."""
    available = serializers.IntegerField(source='available_tokens', read_only=True)
    daily_limit = serializers.SerializerMethodField()
    weekly_limit = serializers.SerializerMethodField()
    token_price = serializers.SerializerMethodField()
    is_admin = serializers.SerializerMethodField()
    # Same rule as the AI metering (ai_engine.views.consume_ai_token):
    # admins, superusers and staff, and an active plan with unlimited AI
    # (1 year / legacy / admin grant), are never charged tokens.
    unlimited_ai = serializers.SerializerMethodField()

    class Meta:
        model = TokenBalance
        fields = ['available', 'purchased_tokens', 'feedback_credits',
                  'daily_tokens_used', 'weekly_tokens_used', 'total_tokens_used',
                  'daily_limit', 'weekly_limit', 'token_price', 'is_admin', 'unlimited_ai']

    def get_daily_limit(self, obj):
        return TokenConfig.get_config().free_daily_tokens

    def get_weekly_limit(self, obj):
        return TokenConfig.get_config().free_weekly_tokens

    def get_token_price(self, obj):
        return float(TokenConfig.get_config().token_price)

    def get_is_admin(self, obj):
        return obj.user.is_admin

    def get_unlimited_ai(self, obj):
        from .models import Subscription

        if _is_unmetered_staff(obj.user):
            return True
        try:
            sub = Subscription.get_active_subscription(obj.user)
        except DatabaseError:
            return False
        return bool(sub and sub.is_active and sub.unlimited_ai)


class TokenPurchaseSerializer(serializers.Serializer):
    """Validates token purchase requests."""
    amount = serializers.IntegerField(min_value=1)
    payment_id = serializers.CharField(max_length=200, required=False, default='')

    def validate_amount(self, value):
        config = TokenConfig.get_config()
        if value < config.min_purchase:
            raise serializers.ValidationError(f"Minimum purchase is {config.min_purchase} tokens.")
        if value > config.max_purchase:
            raise serializers.ValidationError(f"Maximum purchase is {config.max_purchase} tokens.")
        return value


class TokenTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = TokenTransaction
        fields = ['id', 'transaction_type', 'amount', 'price_paid', 'note', 'created_at']


# ─── ADMIN-ONLY SERIALIZERS ─────────────────────────────

class AdminTokenTransferSerializer(serializers.Serializer):
    """Validates admin token transfer requests (take from one user, give to another)."""
    from_user_id = serializers.IntegerField(required=False, help_text='User to take tokens from (optional)')
    to_user_id = serializers.IntegerField(help_text='User to give tokens to')
    amount = serializers.IntegerField(min_value=1, help_text='Number of tokens to transfer')
    note = serializers.CharField(max_length=500, required=False, default='')


class AdminTokenGrantSerializer(serializers.Serializer):
    """Validates admin token grant/revoke requests."""
    user_id = serializers.IntegerField(help_text='Target user ID')
    amount = serializers.IntegerField(help_text='Tokens to grant (positive) or revoke (negative)')
    note = serializers.CharField(max_length=500, required=False, default='')


class AdminUserTokenSerializer(serializers.ModelSerializer):
    """Shows a user's token info for the admin dashboard.

    Pass ``context={'token_config': TokenConfig.get_config()}``: availability
    is computed without per-row queries or writes (see
    TokenBalance.available_tokens_readonly).
    """
    user_id = serializers.IntegerField(source='user.id')
    username = serializers.CharField(source='user.username')
    email = serializers.CharField(source='user.email')
    is_admin = serializers.BooleanField(source='user.is_admin')
    available = serializers.SerializerMethodField()

    def get_available(self, obj):
        config = self.context.get('token_config') or TokenConfig.get_config()
        return obj.available_tokens_readonly(config)

    class Meta:
        model = TokenBalance
        fields = ['user_id', 'username', 'email', 'is_admin', 'available', 'purchased_tokens',
                  'feedback_credits', 'daily_tokens_used', 'weekly_tokens_used',
                  'total_tokens_used']


class AdminAuditLogSerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(source='actor.username', read_only=True)

    class Meta:
        model = AdminAuditLog
        fields = [
            'id',
            'actor',
            'actor_username',
            'action',
            'resource_type',
            'resource_id',
            'detail',
            'metadata',
            'created_at',
        ]


class UserDeviceSerializer(serializers.ModelSerializer):
    # True for the device the request comes from: context 'current_device_id'
    # (the row the authenticator resolved from the Supabase session), else
    # 'current_device_fingerprint' (the request's X-Session-ID); always false
    # without that context (e.g. the admin view of another user's devices).
    is_current = serializers.SerializerMethodField()

    class Meta:
        from .models import UserDevice
        model = UserDevice
        fields = ['id', 'device_name', 'browser', 'ip_address', 'last_login', 'is_active', 'created_at', 'is_current']

    def get_is_current(self, obj):
        current_id = self.context.get('current_device_id')
        if current_id is not None:
            return obj.pk == current_id
        current = self.context.get('current_device_fingerprint') or ''
        return bool(current) and obj.device_fingerprint == current

