"""Check library source links (least recently checked first) and mark broken ones.

A link that fails twice in a row is marked broken and hidden (status 'broken'); one that answers again is
published again. Polite: one request per host per two seconds. Dry run by default.

    python manage.py library_check_links --limit 200 --apply
"""
from django.core.management.base import BaseCommand
from django.db.models import F
from django.utils import timezone

from library.ingest import http
from library.models import LibraryResource


class Command(BaseCommand):
    help = 'Check library source links and mark broken ones. Dry run unless --apply.'

    def add_arguments(self, parser):
        parser.add_argument('--limit', type=int, default=100)
        parser.add_argument('--apply', action='store_true')

    def handle(self, *args, **options):
        rows = list(LibraryResource.objects.filter(status__in=('published', 'broken'))
                    .order_by(F('link_checked_at').asc(nulls_first=True), 'id')[:options['limit']])
        ok = broken = 0
        for row in rows:
            try:
                http.get(row.source_url, accept='text/html,application/json,*/*', min_interval=2.0,
                         max_bytes=3_000_000, timeout=30, retries=1)
                state = 'ok'
            except http.FetchError:
                state = 'broken'
            if state == 'ok':
                ok += 1
            else:
                broken += 1
            if not options['apply']:
                continue
            fields = {'link_status': state, 'link_checked_at': timezone.now()}
            if state == 'ok' and row.status == 'broken':
                fields['status'] = 'published'
            elif state == 'broken' and row.link_status == 'broken':
                fields['status'] = 'broken'
            LibraryResource.objects.filter(pk=row.pk).update(**fields)
        self.stdout.write(self.style.SUCCESS(f'Checked {len(rows)}: {ok} ok, {broken} failed'
                                             + ('' if options['apply'] else ' (dry run)')))
