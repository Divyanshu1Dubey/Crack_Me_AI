"""Watch the bundled list of official recruitment pages (jobs/official_source_list.py) with the page-change monitor.

    python manage.py add_official_job_sources           # dry run: which pages would be added
    python manage.py add_official_job_sources --apply   # add them (an owner step; not run on deploy)

Adds only pages that are not watched yet and that are on official recruitment sites; never edits, re-activates or
removes an existing OfficialSource, and never creates a job listing. Then run `manage.py check_job_sources`.
"""
from django.core.management.base import BaseCommand
from django.db import transaction

from jobs.models import OfficialSource
from jobs.official_source_list import OFFICIAL_RECRUITMENT_PAGES
from jobs.official_sources import official_url


def plan_sources(pages):
    """(to add, already watched, refused) for a list of (name, url) pages."""
    watched = set(OfficialSource.objects.values_list('url', flat=True))
    add, present, refused = [], [], []
    seen = set()
    for name, url in pages:
        url = url.strip()
        if url in seen:
            continue
        seen.add(url)
        if not official_url(url):
            refused.append((name, url))
        elif url in watched:
            present.append((name, url))
        else:
            add.append((name, url))
    return add, present, refused


class Command(BaseCommand):
    help = 'Watch the bundled official recruitment pages (adds missing OfficialSource rows; never creates a listing).'

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true', help='Add the pages (default: dry run).')

    def handle(self, *args, apply=False, **options):
        add, present, refused = plan_sources(OFFICIAL_RECRUITMENT_PAGES)
        verb = 'added' if apply else 'would add'
        if apply and add:
            with transaction.atomic():
                OfficialSource.objects.bulk_create([OfficialSource(name=name[:200], url=url) for name, url in add])
        for name, url in add:
            self.stdout.write(f'  {verb}: {name} <{url}>')
        for name, url in refused:
            self.stdout.write(self.style.WARNING(f'  not an official recruitment site, skipped: {name} <{url}>'))
        self.stdout.write(f'{len(add)} {verb}, {len(present)} already watched, {len(refused)} refused.')
        if not apply and add:
            self.stdout.write('Dry run: add --apply to watch them, then run `python manage.py check_job_sources`.')
