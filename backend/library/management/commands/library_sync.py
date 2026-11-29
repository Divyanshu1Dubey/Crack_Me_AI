"""Fetch records from a library source's official API and either import them or write them to a seed file.

    python manage.py library_sync --source europepmc --subject anatomy --limit 150 --apply
    python manage.py library_sync --source europepmc --all-subjects --limit 150 --export fixtures/library/europepmc.json
    python manage.py library_sync --source europepmc --guidelines --limit 200 --export ... --merge
    python manage.py library_sync --source doab_oai --limit 800 --export fixtures/library/doab.json

Polite by design (library/ingest/http.py): one request per host per interval, back-off on 429/5xx, honest user
agent. --export writes normalised records only (no database); --merge keeps the records already in the file.
"""
import json
from datetime import date
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from library import taxonomy
from library.importer import ensure_source, import_records
from library.ingest import adapter
from library.records import canonical_url


class Command(BaseCommand):
    help = 'Fetch library records from a source API; --apply imports, --export writes a seed file.'

    def add_arguments(self, parser):
        parser.add_argument('--source', required=True, choices=['europepmc', 'doab_oai'])
        parser.add_argument('--subject', choices=sorted(taxonomy.SUBJECTS))
        parser.add_argument('--all-subjects', action='store_true')
        parser.add_argument('--guidelines', action='store_true', help='Europe PMC: practice guidelines.')
        parser.add_argument('--limit', type=int, default=100, help='Records per query (subject).')
        parser.add_argument('--apply', action='store_true', help='Import into the database.')
        parser.add_argument('--export', help='Write a seed file instead (relative to backend/).')
        parser.add_argument('--merge', action='store_true', help='With --export: keep records already in the file.')

    def handle(self, *args, **options):
        if options['apply'] == bool(options['export']):
            raise CommandError('Choose one of --apply or --export.')
        module = adapter(options['source'])
        records, queries = [], []
        for hint, query in self._queries(module, options):
            queries.append(query)
            before = len(records)
            for raw in module.fetch(query, limit=options['limit']):
                record = module.normalize(raw, hint=hint)
                if record:
                    records.append(record)
            self.stdout.write(f'{hint or "query"}: {len(records) - before} records')
        if options['export']:
            self._export(module, records, queries, options)
            return
        source = ensure_source(module.SOURCE)
        result = import_records(source, records, mode='sync', params={'queries': queries[:30]})
        self.stdout.write(self.style.SUCCESS('Imported: ' + ', '.join(f'{k} {v}' for k, v in result['counts'].items())))

    def _queries(self, module, options):
        if options['source'] == 'europepmc':
            if options['guidelines']:
                return [(None, module.query_for(guidelines=True))]
            subjects = list(taxonomy.SUBJECTS) if options['all_subjects'] else [options['subject']]
            if not subjects or subjects == [None]:
                raise CommandError('Europe PMC needs --subject, --all-subjects or --guidelines.')
            return [(s, module.query_for(s)) for s in subjects]
        return [(None, module.default_query())]

    def _export(self, module, records, queries, options):
        path = Path(settings.BASE_DIR) / options['export']
        kept = []
        if options['merge'] and path.exists():
            kept = json.loads(path.read_text(encoding='utf-8')).get('records') or []
        merged, seen = [], set()
        for record in kept + records:
            key = record.get('source_record_id') or canonical_url(record.get('source_url'))
            if key in seen:
                continue
            seen.add(key)
            merged.append(record)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({
            'source': module.SOURCE,
            'fetched_at': date.today().isoformat(),
            'queries': queries[:60],
            'records': merged,
        }, ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n')
        self.stdout.write(self.style.SUCCESS(f'Wrote {len(merged)} records to {path}'))
