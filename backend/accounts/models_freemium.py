"""Freemium-related models: curated showcase questions for free users."""
from django.core.exceptions import ObjectDoesNotExist, ValidationError
from django.db import models
from django.db.models import Q

from questions.exam_catalog import EXAMS

# The question banks (Question.exam_type) students practise from, from the shared exam table
# (questions/exam_catalog.py): UPSC CMS, NEET PG (also the bank of FMGE and MBBS students) and INI-CET.
# Each bank has its own free showcase questions.
SHOWCASE_BANKS = tuple(dict.fromkeys(exam.bank for exam in EXAMS.values() if exam.bank))
SHOWCASE_BANK_CHOICES = [(bank, EXAMS[bank].name if bank in EXAMS else bank) for bank in SHOWCASE_BANKS]

# Older importers (e.g. import_neet_pg) left Question.exam_type at its 'cms' default and recorded the real
# exam only in exam_source ('NEET PG', 'INI-CET (recall)', ...). The rule of tests_engine.views.exam_scope_q,
# which picks an exam's questions for its tests, so a bank's showcase holds questions its tests can use.
_LEGACY_SOURCE_PREFIXES = {
    'neet_pg': ('NEET',),
    'ini_cet': ('INI',),
    'usmle': ('USMLE',),
    'fmge': ('FMGE',),
}
_NON_CMS_SOURCE_PREFIXES = ('NEET', 'INI', 'USMLE', 'FMGE', 'PLAB')


def bank_q(bank: str, prefix: str = '') -> Q:
    """Q() selecting the questions of one bank (exam_scope_q's rule).

    ``prefix`` reaches the question through a relation: ``bank_q('neet_pg', 'question__')`` filters
    FreeShowcaseQuestion rows. UPSC CMS is what remains of exam_type 'cms' once every other exam's
    exam_source is excluded.
    """
    exam_type, source = f'{prefix}exam_type', f'{prefix}exam_source__istartswith'
    if bank == 'cms':
        scope = Q(**{exam_type: 'cms'})
        for label in _NON_CMS_SOURCE_PREFIXES:
            scope &= ~Q(**{source: label})
        return scope
    scope = Q(**{exam_type: bank})
    for label in _LEGACY_SOURCE_PREFIXES.get(bank, ()):
        scope |= Q(**{exam_type: 'cms', source: label})
    return scope


def question_bank(question) -> str:
    """The bank (one of ``SHOWCASE_BANKS``) ``question`` is practised in, by bank_q's rule.

    '' when it is in none (a USMLE, FMGE or PLAB question).
    """
    exam_type = getattr(question, 'exam_type', '') or ''
    source = str(getattr(question, 'exam_source', '') or '').upper()
    if exam_type == 'cms':
        for exam, labels in _LEGACY_SOURCE_PREFIXES.items():
            if source.startswith(labels):
                return exam if exam in SHOWCASE_BANKS else ''
        return '' if source.startswith(_NON_CMS_SOURCE_PREFIXES) else 'cms'
    return exam_type if exam_type in SHOWCASE_BANKS else ''


class FreeShowcaseQuestion(models.Model):
    """Admin-curated set of 10 questions per question bank and year shown to free users.

    Each bank (``exam_type``: UPSC CMS, NEET PG and INI-CET; FMGE and MBBS students practise from the
    NEET PG bank) has its own 10 per year, so a free student finds free questions in their own bank.
    The same questions are visible to every free user -- keeps content deterministic, shareable, and
    SEO-friendly. Admin sets these in Django admin, ordered by ``(exam_type, year, position)``; the
    post-migrate auto-fill (accounts.signals) only adds rows to banks and years that have fewer than 10.
    A row is free content in every bank: the answer gates look rows up by question
    (questions.views.free_showcase_rows).

    ``exam_type`` is the bank of the row's question (``question_bank``): set from the question when a
    row is saved without one, and again whenever the row is validated (the Django admin form), so an
    admin only picks the question, the year and the position. '' = a question in no bank.

    Premium users are NOT affected; they see the full question bank.

    Scholarship-challenge questions (``is_scholarship_eligible``) cannot be
    showcase questions: they are never free (questions.views
    .free_showcase_rows skips them), so ``clean()`` -- run by the Django admin
    form -- refuses them.
    """
    question = models.OneToOneField(
        'questions.Question',
        on_delete=models.CASCADE,
        related_name='free_showcase',
    )
    exam_type = models.CharField(
        max_length=20,
        choices=SHOWCASE_BANK_CHOICES,
        blank=True,
        default='',
        help_text="The question's bank, set from the question: each bank has its own 10 free questions per year.",
    )
    year = models.PositiveSmallIntegerField(db_index=True)
    position = models.PositiveSmallIntegerField(
        help_text='Display order 0-9 within the bank and year (admin curates 10 per bank and year).'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('exam_type', 'year', 'position')
        ordering = ('exam_type', 'year', 'position')
        indexes = [models.Index(fields=['year'])]

    def __str__(self):
        return f'Showcase {self.exam_type or "-"} {self.year} #{self.position}: Q{self.question_id}'

    def _question_or_none(self):
        if not self.question_id:
            return None
        try:
            return self.question
        except ObjectDoesNotExist:
            return None

    def clean(self):
        super().clean()
        question = self._question_or_none()
        if question is None:
            return
        self.exam_type = question_bank(question)
        errors = {}
        if getattr(question, 'is_scholarship_eligible', False):
            errors['question'] = (
                'This is a scholarship-challenge question; it is never shown as free content. '
                'Pick another question for the showcase.'
            )
        # The bank is not a form field (it follows the question), so the admin form does not check
        # (exam_type, year, position) itself.
        if self.year is not None and self.position is not None and (
            type(self).objects
            .filter(exam_type=self.exam_type, year=self.year, position=self.position)
            .exclude(pk=self.pk)
            .exists()
        ):
            errors['position'] = (
                f'The {self.get_exam_type_display() or "no-bank"} {self.year} showcase already has a question '
                f'at position {self.position}. Pick another position.'
            )
        if errors:
            raise ValidationError(errors)

    def save(self, *args, **kwargs):
        if not self.exam_type:
            question = self._question_or_none()
            if question is not None:
                self.exam_type = question_bank(question)
        super().save(*args, **kwargs)
