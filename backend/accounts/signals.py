"""Freemium post-migrate signal handlers — make deployment zero-touch.

After `manage.py migrate`, this module ensures that every question bank
(UPSC CMS, NEET PG, INI-CET: ``models_freemium.SHOWCASE_BANKS``) and year
that has active ``Question`` rows has 10 ``FreeShowcaseQuestion`` rows of
that bank, so a free NEET PG or INI-CET student finds free questions in
their own bank. (The fill used to take a year's 10 from any exam, so a
year's free questions were usually UPSC CMS ones.) A bank's questions
follow ``models_freemium.bank_q``: older NEET PG / INI-CET imports saved
with exam_type 'cms' count for their real exam, the rule of
tests_engine.views.exam_scope_q. Existing rows are preserved so admin
curation is not overwritten: they are never changed or removed, and new
rows take the positions the bank and year do not use yet. Missing slots
are filled by deterministic pick (lowest-id active question of the bank
and year not already in the showcase). Scholarship-challenge questions
(``is_scholarship_eligible``) are never picked: they are never free
content (questions.views.free_showcase_rows skips them), so a showcase row
pointing at one only shows as locked. Existing rows like that are reported
with a warning so an admin can replace them.

(Free preview TESTS are no longer seeded: ``Test.is_free_preview`` is retired
and the test start gate ignores it -- AN-27.)

These guarantees run:
    * automatically after every ``migrate`` (post_migrate signal)
    * idempotently on fresh + existing + empty + rolled-back databases
    * never delete user-curated rows
    * never break tests (skip if 'test' in sys.argv OR no Question rows)

The companion ``seed_free_showcase`` management command remains for ops
who want to inspect / re-run with custom flags; production never needs it.

The same post_migrate hook also keeps the daily renewal-reminder schedule in
place (``renewal_reminders_post_migrate``, ACC-20).
"""
from __future__ import annotations

import itertools
import logging
import sys
from collections import defaultdict

from django.apps import apps
from django.db import transaction
from django.db.models import Count
from django.db.models.signals import post_migrate
from django.dispatch import receiver

from .models_freemium import SHOWCASE_BANKS, bank_q

logger = logging.getLogger(__name__)


SHOWCASE_PER_YEAR = 10  # Free users see this many PYQ per bank and year.


def _running_tests() -> bool:
    """Skip auto-bootstrap during unit-test runs (in-memory DB has no data)."""
    argv = sys.argv if sys.argv else []
    return 'test' in argv or 'test_all' in argv or 'pytest' in argv


def _app_label(model) -> str:
    return model._meta.app_label


def _warn_about_scholarship_rows(year: int | None = None) -> None:
    """Log the showcase rows that point at a scholarship-challenge question (one query)."""
    FreeShowcaseQuestion = apps.get_model('accounts', 'FreeShowcaseQuestion')
    rows = FreeShowcaseQuestion.objects.filter(question__is_scholarship_eligible=True)
    if year is not None:
        rows = rows.filter(year=year)
    locked = defaultdict(list)
    for exam_type, row_year, question_id in rows.values_list('exam_type', 'year', 'question_id'):
        locked[(exam_type, row_year)].append(question_id)
    for (exam_type, row_year), question_ids in sorted(locked.items()):
        logger.warning(
            'Free showcase %s %s holds scholarship-challenge question(s) %s; they are never shown '
            'as free. Replace them in Django admin (Free showcase questions).',
            exam_type or 'no-bank', row_year, sorted(question_ids),
        )


def showcase_targets() -> list[tuple[str, int]]:
    """The (bank, year) pairs that have active questions, bank by bank (one query per bank)."""
    Question = apps.get_model('questions', 'Question')
    targets = []
    for bank in SHOWCASE_BANKS:
        years = (
            Question.objects.filter(bank_q(bank), is_active=True)
            .values_list('year', flat=True).distinct().order_by('year')
        )
        targets.extend((bank, year) for year in years)
    return targets


def ensure_showcase(exam_type: str, year: int, per_year: int = SHOWCASE_PER_YEAR) -> int:
    """Fill the missing FreeShowcaseQuestion slots of one bank and year. Returns rows created.

    Safe to call inside a transaction. Existing rows are preserved: new rows
    take the lowest positions the bank and year do not use yet. Candidates are
    the bank's active questions of that year (``bank_q``), lowest id first,
    that are in no showcase row yet (a question is free content once).
    Scholarship-challenge questions are never added (see module docstring).
    """
    FreeShowcaseQuestion = apps.get_model('accounts', 'FreeShowcaseQuestion')
    Question = apps.get_model('questions', 'Question')

    taken = set(
        FreeShowcaseQuestion.objects
        .filter(exam_type=exam_type, year=year)
        .values_list('position', flat=True)
    )
    needed = per_year - len(taken)
    if needed <= 0:
        return 0

    candidate_ids = list(
        Question.objects
        .filter(bank_q(exam_type), year=year, is_active=True, is_scholarship_eligible=False)
        .exclude(id__in=FreeShowcaseQuestion.objects.values('question_id'))
        .order_by('id')
        .values_list('id', flat=True)[:needed]
    )

    free_positions = (position for position in itertools.count() if position not in taken)
    created = 0
    for qid in candidate_ids:
        position = next(free_positions)
        try:
            with transaction.atomic():
                FreeShowcaseQuestion.objects.create(
                    question_id=qid,
                    exam_type=exam_type,
                    year=year,
                    position=position,
                )
                created += 1
        except Exception as exc:  # noqa: BLE001 — one bad row must not abort others
            logger.warning('ensure_showcase(%s, %s): row %s skipped (%s)', exam_type, year, qid, exc)
    return created


def ensure_showcase_for_year(year: int, per_year: int = SHOWCASE_PER_YEAR) -> int:
    """Fill the missing FreeShowcaseQuestion slots of every bank for one year. Returns rows created.

    Safe to call inside a transaction. Existing rows are preserved.
    Scholarship-challenge questions are never added (see module docstring).
    """
    _warn_about_scholarship_rows(year)
    return sum(ensure_showcase(bank, year, per_year) for bank in SHOWCASE_BANKS)


def ensure_freemium_seed(per_year: int = SHOWCASE_PER_YEAR):
    """Run the freemium auto-bootstrap (showcase per bank and year). Idempotent and safe to re-run.

    Cheap when nothing is missing (every deploy runs it, twice): one query per
    bank for its years, one count of the existing rows, one for the warning
    about scholarship rows; only incomplete banks and years are filled.

    Returns a summary dict for logging/metrics. Never raises.
    """
    if _running_tests():
        return {'skipped': 'test-run'}
    try:
        FreeShowcaseQuestion = apps.get_model('accounts', 'FreeShowcaseQuestion')
        _warn_about_scholarship_rows()
        filled = {
            (row['exam_type'], row['year']): row['rows']
            for row in FreeShowcaseQuestion.objects.order_by()
            .values('exam_type', 'year').annotate(rows=Count('id'))
        }
        targets = showcase_targets()
        created_by_bank = {}
        for bank, year in targets:
            if filled.get((bank, year), 0) >= per_year:
                continue
            created = ensure_showcase(bank, year, per_year)
            if created:
                created_by_bank[bank] = created_by_bank.get(bank, 0) + created

        showcase_created = sum(created_by_bank.values())
        summary = {
            'showcase_created': showcase_created,
            'created_by_bank': created_by_bank,
            'years_processed': len({year for _, year in targets}),
            'bank_years_processed': len(targets),
        }
        if showcase_created:
            logger.info('Freemium auto-seed: %s', summary)
        return summary
    except Exception as exc:  # noqa: BLE001 — must never block migrate
        logger.warning('Freemium auto-seed skipped (%s)', exc)
        return {'error': str(exc)}


@receiver(post_migrate)
def freemium_post_migrate(sender, **kwargs):
    """Seed the showcase once per ``migrate`` run.

    post_migrate is sent once per installed app, after ALL migrations of the
    run are applied, so running for sender = this app is enough (it used to
    re-run the whole seed, and now its warnings, for every app).
    """
    if getattr(sender, 'label', '') != 'accounts':
        return
    # Cheap early exit if the freemium models aren't installed yet.
    try:
        apps.get_model('accounts', 'FreeShowcaseQuestion')
        apps.get_model('questions', 'Question')
    except LookupError:
        return
    ensure_freemium_seed()


@receiver(post_migrate)
def renewal_reminders_post_migrate(sender, **kwargs):
    """Keep the daily renewal-reminder schedule in place (ACC-20).

    /subscription promises reminder emails 7, 3 and 1 day before a plan
    expires, but nothing ever created the django-q schedule, so none were
    sent. The release step runs ``migrate``, so this (idempotent
    update_or_create) runs on every deploy. The schedule fires while a
    ``qcluster`` worker runs (Procfile ``worker``). Once per migrate run
    (sender = this app), never during test runs.
    """
    if getattr(sender, 'label', '') != 'accounts' or _running_tests():
        return
    try:
        from accounts.management.commands.send_subscription_reminders import schedule_subscription_reminders

        schedule_subscription_reminders()
    except Exception as exc:  # noqa: BLE001 -- must never block migrate
        logger.warning('Renewal reminder schedule not created (%s)', exc)
