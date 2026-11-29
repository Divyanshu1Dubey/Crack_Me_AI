"""Load the bundled library records (backend/fixtures/library/*.json) into the database.

Each file is one source: {"source": {key, name, homepage, terms_url, terms_summary, adapter}, "records": [...]} with
records already normalised by the source's adapter (library_sync --export). Idempotent: a record already present
from the same source is left as it is, duplicates of other sources are skipped. Dry run by default; release.sh runs
it with --apply on every deploy (database only, no files).
"""
import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from library.importer import ensure_source, import_records

SEED_DIR = Path(settings.BASE_DIR) / 'fixtures' / 'library'


class Command(BaseCommand):
    help = 'Load the bundled library seed files (fixtures/library/*.json). Dry run unless --apply.'

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true', help='Write to the database.')
        parser.add_argument('--source', help='Only this source key.')

    def handle(self, *args, **options):
        files = sorted(SEED_DIR.glob('*.json'))
        if not files:
            self.stdout.write('No library seed files.')
            return
        totals = {}
        for path in files:
            with path.open(encoding='utf-8') as fh:
                data = json.load(fh)
            spec = data.get('source') or {}
            if not spec.get('key'):
                raise CommandError(f'{path.name}: "source.key" is missing')
            if options['source'] and spec['key'] != options['source']:
                continue
            source = ensure_source(spec) if options['apply'] else None
            if source is None:
                from library.models import LibrarySource
                source = LibrarySource.objects.filter(key=spec['key']).first() or LibrarySource(key=spec['key'])
            result = import_records(source, data.get('records') or [], mode='seed',
                                    params={'file': path.name}, apply=options['apply'])
            counts = result['counts']
            for key, value in counts.items():
                totals[key] = totals.get(key, 0) + value
            self.stdout.write(f'{path.name}: ' + ', '.join(f'{k} {v}' for k, v in counts.items() if v))
        mode = 'loaded' if options['apply'] else 'would load (dry run; --apply writes)'
        self.stdout.write(self.style.SUCCESS(
            f'Library seed {mode}: {totals.get("created", 0)} new, {totals.get("skipped", 0)} already present, '
            f'{totals.get("duplicates", 0)} duplicates, {totals.get("failed", 0)} invalid.'))
