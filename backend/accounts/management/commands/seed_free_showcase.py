"""Operational fallback for the freemium auto-seed (post_migrate signal).

Production never needs this — ``accounts.signals`` runs after every
``manage.py migrate`` and populates FreeShowcaseQuestion: 10 questions per
bank (UPSC CMS, NEET PG, INI-CET) and year. This command remains for ops
who want to:

    * re-run with custom flags (``--per-year``, ``--dry-run``)
    * audit what would happen without touching the DB
    * bootstrap on a DB where the post_migrate signal was skipped

Scholarship-challenge questions are never added to the showcase; existing
showcase rows that point at one are reported (they show as locked, never
free). Free preview tests are no longer seeded (Test.is_free_preview is
retired). Everything is idempotent.
"""
from django.core.management.base import BaseCommand

from accounts.signals import SHOWCASE_PER_YEAR, ensure_freemium_seed, showcase_targets


PER_YEAR_CAP = SHOWCASE_PER_YEAR


class Command(BaseCommand):
    help = (
        'Operational fallback for freemium auto-seed. Production deploys run '
        'this automatically via the post_migrate signal — see accounts.signals.'
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--per-year',
            type=int,
            default=PER_YEAR_CAP,
            help='Target showcase count per bank and year (default: 10).',
        )
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Print summary without writing (signal already runs idempotently, '
                 'so dry-run is informational only).',
        )

    def handle(self, *args, **options):
        if options['dry_run']:
            # Count what would be created without doing it.
            from accounts.models_freemium import FreeShowcaseQuestion
            for bank, year in showcase_targets():
                rows = FreeShowcaseQuestion.objects.filter(exam_type=bank, year=year)
                cur = rows.count()
                locked = rows.filter(question__is_scholarship_eligible=True).count()
                note = f' ({locked} scholarship question(s): shown as locked, replace them)' if locked else ''
                self.stdout.write(f'  {bank} year={year}: {cur}/{options["per_year"]}{note}')
            return

        summary = ensure_freemium_seed(per_year=options['per_year'])
        self.stdout.write(self.style.SUCCESS(
            f'Freemium auto-seed: {summary}'
        ))
