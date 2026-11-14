"""Check the watched official recruitment pages for changes (jobs.source_monitor). Never creates a listing.

    python manage.py check_job_sources                  # check every active source
    python manage.py check_job_sources --from-listings  # first add the official source pages of approved listings
    python manage.py check_job_sources --dry-run        # check and print, save nothing

Add or remove watched pages in Django admin (Jobs > Official sources); a changed page shows "needs review" there
until an admin marks it read.
"""
from django.core.management.base import BaseCommand

from jobs.models import Job, OfficialSource
from jobs.official_sources import official_url
from jobs.source_monitor import check_source


class Command(BaseCommand):
    help = 'Check the watched official recruitment pages for changes (never creates a listing).'

    def add_arguments(self, parser):
        parser.add_argument('--from-listings', action='store_true',
                            help='Watch the official source page of every approved listing too.')
        parser.add_argument('--dry-run', action='store_true', help='Check and print; save nothing.')

    def handle(self, *args, from_listings=False, dry_run=False, **options):
        if from_listings and not dry_run:
            added = 0
            for url, name in Job.objects.filter(status='approved').exclude(source_url='').values_list('source_url', 'hospital'):
                if official_url(url):
                    _, created = OfficialSource.objects.get_or_create(url=url, defaults={'name': (name or url)[:200]})
                    added += int(created)
            self.stdout.write(f'{added} source page(s) added from approved listings.')
        counts = {}
        for source in OfficialSource.objects.filter(is_active=True):
            outcome = check_source(source, save=not dry_run)
            key = outcome.split(':')[0]
            counts[key] = counts.get(key, 0) + 1
            if outcome != 'unchanged':
                self.stdout.write(f'{outcome:<12} {source.name} <{source.url}>')
                if outcome == 'changed':
                    for link in source.new_links[:10]:
                        self.stdout.write(f'    new: {link}')
        summary = ', '.join(f'{v} {k}' for k, v in sorted(counts.items())) or 'no active sources'
        self.stdout.write(f'Checked: {summary}.{" (dry run: nothing saved)" if dry_run else ""}')
