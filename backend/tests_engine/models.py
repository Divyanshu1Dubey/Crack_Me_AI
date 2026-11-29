from django.db import models
from django.conf import settings


# Freemium rule: a non-premium user may start a test only if it has at most
# this many questions (counted on the server, never taken from the client),
# all of them free showcase questions (tests_engine.entitlement).
FREE_TEST_MAX_QUESTIONS = 20


class Test(models.Model):
    """A test/quiz configuration."""
    TEST_TYPES = [
        ('subject', 'Subject-wise Test'),
        ('topic', 'Topic-wise Micro Test'),
        ('mixed', 'Mixed Practice Test'),
        ('paper1', 'Full Paper 1 Mock'),
        ('paper2', 'Full Paper 2 Mock'),
        ('daily', 'Daily Quick Test'),
        ('pyq_year', 'Previous Year Paper'),
        ('weak', 'Weak Topic Test'),
        ('adaptive', 'AI Adaptive Test'),
        # A full-length mock in an exam's official pattern (questions.exam_catalog: EXAMS[exam].mock).
        ('full_mock', 'Full-length Mock'),
    ]
    # The exams of questions.exam_catalog (Test.exam_type is the exam the test
    # is for; FMGE and MBBS tests draw their questions from the NEET PG bank).
    EXAM_CHOICES = [
        ('cms', 'UPSC CMS'),
        ('neet_pg', 'NEET PG'),
        ('ini_cet', 'INI-CET'),
        ('usmle', 'USMLE'),
        ('fmge', 'FMGE'),
        ('mbbs', 'MBBS'),
        ('state_mo', 'State Medical Officer'),
        ('nursing', 'Nursing Officer'),
        ('bcbr', 'BCBR'),
    ]

    title = models.CharField(max_length=300)
    exam_type = models.CharField(max_length=20, choices=EXAM_CHOICES, default='cms')
    test_type = models.CharField(max_length=20, choices=TEST_TYPES)
    description = models.TextField(blank=True)
    subject = models.ForeignKey(
        'questions.Subject', null=True, blank=True,
        on_delete=models.SET_NULL, related_name='tests'
    )
    topic = models.ForeignKey(
        'questions.Topic', null=True, blank=True,
        on_delete=models.SET_NULL, related_name='tests'
    )
    questions = models.ManyToManyField('questions.Question', related_name='tests', blank=True)
    num_questions = models.IntegerField(default=20)
    time_limit_minutes = models.IntegerField(default=30, help_text='Time limit in minutes')
    negative_marking = models.BooleanField(default=True)
    negative_mark_value = models.FloatField(default=0.33)
    is_published = models.BooleanField(default=True)
    # Retired: the start gate ignores it. Free users may start tests of at
    # most FREE_TEST_MAX_QUESTIONS free showcase questions and no others (the
    # public copy promises short practice tests), so a curated "free"
    # full-length mock would contradict it. Kept only so existing rows and
    # seeding code still load. (The help_text predates the free-question
    # rule; rewording it needs a migration.)
    is_free_preview = models.BooleanField(
        default=False,
        db_index=True,
        help_text=(
            'Retired, has no effect: free users may start any test of at most '
            f'{FREE_TEST_MAX_QUESTIONS} questions and no others.'
        ),
    )
    version = models.PositiveIntegerField(default=1)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='created_tests'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} ({self.get_test_type_display()})"


class TestAttempt(models.Model):
    """A user's attempt at a test."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='test_attempts')
    test = models.ForeignKey(Test, on_delete=models.CASCADE, related_name='attempts')
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    score = models.FloatField(null=True, blank=True)
    total_marks = models.FloatField(null=True, blank=True)
    correct_count = models.IntegerField(default=0)
    incorrect_count = models.IntegerField(default=0)
    unanswered_count = models.IntegerField(default=0)
    time_taken_seconds = models.IntegerField(null=True, blank=True)
    is_completed = models.BooleanField(default=False, db_index=True)
    # Submitted after started_at + the time limit + a short grace period. The
    # submission is still accepted and scored (an expired attempt resumed on
    # reload is auto-submitted with the answers saved on the device), but it
    # earns no XP and is kept off the leaderboard.
    is_late = models.BooleanField(
        default=False,
        help_text='Submitted after the time limit (plus grace): scored, but no XP and off the leaderboard.',
    )
    # Scoring (tests_engine.scoring): questions UPSC dropped are not scored; an answer-key change scores the
    # attempt again, keeping its first score here and the details in AttemptRescore.
    not_scored = models.JSONField(default=list, blank=True,
                                  help_text='Question ids not scored (dropped by UPSC) in score / total_marks.')
    original_score = models.FloatField(null=True, blank=True, help_text='Score before the first re-scoring.')
    original_total_marks = models.FloatField(null=True, blank=True)
    rescored_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-started_at']
        indexes = [
            models.Index(fields=['user', 'is_completed', 'started_at']),
        ]
        # Bug #3 (mock-test sweep, 2026-07-27): a user could previously
        # have multiple in-flight (is_completed=False) attempts on the
        # same Test from different devices / tabs, leading to double
        # analytics credit, inconsistent scoring, and a 500 on
        # QuestionResponse bulk_create due to the (attempt, question)
        # unique_together when both attempts target the same question
        # pool. The partial unique constraint (Postgres + SQLite ≥ 3.8)
        # enforces at most one active attempt per (user, test) at the
        # database level. Completed attempts are exempt so a user can
        # re-take a test after submitting.
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'test'],
                condition=models.Q(is_completed=False),
                name='one_active_test_attempt_per_user',
            ),
        ]

    def __str__(self):
        return f"{self.user.username} — {self.test.title} ({self.started_at.date()})"

    @property
    def accuracy(self):
        total = self.correct_count + self.incorrect_count
        if total == 0:
            return 0
        return round((self.correct_count / total) * 100, 1)


class AttemptRescore(models.Model):
    """One re-scoring of a completed attempt (tests_engine.scoring.rescore_attempt): the figures before and after
    and every answer whose verdict changed. Never edited; the attempt keeps its first score as well."""
    attempt = models.ForeignKey(TestAttempt, on_delete=models.CASCADE, related_name='rescores')
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    reason = models.CharField(max_length=300)
    key_changes = models.JSONField(default=list, blank=True, help_text='questions.AnswerKeyChange ids')
    negative_mark = models.FloatField(default=0)
    old_score = models.FloatField(null=True)
    new_score = models.FloatField(null=True)
    old_total_marks = models.FloatField(null=True)
    new_total_marks = models.FloatField(null=True)
    old_correct = models.IntegerField(default=0)
    new_correct = models.IntegerField(default=0)
    old_incorrect = models.IntegerField(default=0)
    new_incorrect = models.IntegerField(default=0)
    old_unanswered = models.IntegerField(default=0)
    new_unanswered = models.IntegerField(default=0)
    # [{question_id, selected, was, now, scored_before, scored_now}]
    answers = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'Attempt {self.attempt_id}: {self.old_score} -> {self.new_score}'


class QuestionResponse(models.Model):
    """Individual question response within a test attempt."""
    attempt = models.ForeignKey(TestAttempt, on_delete=models.CASCADE, related_name='responses')
    question = models.ForeignKey('questions.Question', on_delete=models.CASCADE)
    selected_answer = models.CharField(max_length=1, blank=True, null=True)
    is_correct = models.BooleanField(null=True)
    time_taken_seconds = models.IntegerField(null=True, blank=True)
    is_marked_for_review = models.BooleanField(default=False)
    confidence_level = models.IntegerField(
        null=True, blank=True,
        help_text='1-5 confidence rating'
    )

    class Meta:
        unique_together = ['attempt', 'question']

    def __str__(self):
        status = 'Correct' if self.is_correct else ('Incorrect' if self.is_correct is not None else 'Unanswered')
        return f"Q{self.question.id}: {status}"
