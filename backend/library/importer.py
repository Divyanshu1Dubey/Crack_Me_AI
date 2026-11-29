"""Store normalised records (library.records) as LibraryResource rows: validation, duplicate detection and an
import log with counts (LibraryImportRun / LibraryImportLog).

Duplicates are found by DOI, then ISBN, then the canonical source URL, then the normalised title with first author
and year, across every source and within the run itself. A record already imported from the same source (same
source_record_id) is left as it is ("skipped"), so seed loads on every deploy change nothing; an editor's changes
(metadata_origin "human") are never overwritten. Failed records keep their payload so they can be retried.
"""
from __future__ import annotations

from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from . import records as rec
from . import taxonomy
from .models import LibraryImportLog, LibraryImportRun, LibraryResource, LibrarySource

BATCH = 400
COUNT_KEYS = ('discovered', 'created', 'updated', 'duplicates', 'skipped', 'failed', 'external',
              'pending_verification')


def ensure_source(spec: dict) -> LibrarySource:
    """The LibrarySource row for an adapter's or seed file's source description (created or refreshed)."""
    source, _ = LibrarySource.objects.update_or_create(
        key=spec['key'],
        defaults={
            'name': spec.get('name') or spec['key'],
            'homepage': spec.get('homepage', ''),
            'terms_url': spec.get('terms_url', ''),
            'terms_summary': spec.get('terms_summary', ''),
            'adapter': spec.get('adapter', 'seed'),
        },
    )
    return source


def resource_fields(record: dict) -> dict:
    """LibraryResource field values for a valid normalised record."""
    subjects = [s for s in (record.get('subjects') or []) if s in taxonomy.SUBJECTS]
    exams = [e for e in (record.get('exams') or taxonomy.exams_for(subjects))]
    authors = [rec.clean_text(a, 160) for a in (record.get('authors') or []) if rec.clean_text(a)][:20]
    title = rec.clean_text(record.get('title'), 500)
    year = record.get('publication_year') or None
    fields = {
        'title': title,
        'subtitle': rec.clean_text(record.get('subtitle'), 300),
        'authors': authors,
        'publisher': rec.clean_text(record.get('publisher'), 300),
        'publication_year': year,
        'language': (record.get('language') or 'en')[:10],
        'description': rec.clean_text(record.get('description'), 6000),
        'table_of_contents': [rec.clean_text(t, 300) for t in (record.get('table_of_contents') or [])][:120],
        'category': record['category'],
        'resource_format': record.get('resource_format') or 'link',
        'academic_level': record.get('academic_level') or '',
        'access_status': record.get('access_status') or 'unverified',
        'licence': rec.clean_text(record.get('licence'), 120),
        'licence_url': (record.get('licence_url') or '')[:500],
        'attribution': rec.clean_text(record.get('attribution'), 1000),
        'source_record_id': str(record.get('source_record_id') or '')[:200],
        'source_url': str(record['source_url'])[:1000],
        'download_url': str(record.get('download_url') or '')[:1000],
        'cover_url': str(record.get('cover_url') or '')[:1000],
        'doi': rec.norm_doi(record.get('doi')),
        'isbn': rec.norm_isbn(record.get('isbn')),
        'pmid': str(record.get('pmid') or '')[:20],
        'pmcid': str(record.get('pmcid') or '')[:20],
        'subject_slugs': taxonomy.to_tags(subjects),
        'exam_keys': taxonomy.to_tags(exams),
        'keywords': [rec.clean_text(k, 80) for k in (record.get('keywords') or []) if rec.clean_text(k)][:20],
        'url_key': rec.canonical_url(record['source_url']),
        'title_key': rec.title_key(title, authors, year),
        'status': record.get('status') or 'published',
        'metadata_origin': record.get('metadata_origin') or 'source',
        'is_featured': bool(record.get('featured')),
    }
    fields['search_text'] = rec.search_text({**record, 'title': title, 'authors': authors,
                                             'subjects': subjects, 'doi': fields['doi'], 'isbn': fields['isbn']})
    return fields


def _keys(fields: dict) -> list[tuple[str, str]]:
    keys = [('doi', fields['doi']), ('isbn', fields['isbn']), ('url_key', fields['url_key']),
            ('title_key', fields['title_key'])]
    return [(k, v) for k, v in keys if v]


def import_records(source: LibrarySource, items, *, mode: str, params: dict | None = None, user=None,
                   apply: bool = True) -> dict:
    """Import normalised records. Returns {'counts': {...}, 'run': LibraryImportRun | None}."""
    counts = dict.fromkeys(COUNT_KEYS, 0)
    run = LibraryImportRun.objects.create(source=source, mode=mode, params=params or {},
                                          triggered_by=user) if apply else None
    log_detail = mode != 'seed'  # a seed load runs on every deploy: counts only, failures always logged
    # key -> (doi, isbn) of the record in this run that holds it
    seen: dict[tuple[str, str], tuple[str, str]] = {}
    batch: list[dict] = []

    def conflicting_ids(fields: dict, other: tuple[str, str]) -> bool:
        """Two records with different DOIs (or ISBNs) are different works, even under the same title."""
        doi, isbn = other
        return bool((fields['doi'] and doi and fields['doi'] != doi)
                    or (fields['isbn'] and isbn and fields['isbn'] != isbn))

    def process(chunk: list[dict]):
        logs, to_create = [], []
        valid = []
        for record in chunk:
            found = rec.problems(record)
            if found:
                counts['failed'] += 1
                if run:
                    logs.append(LibraryImportLog(run=run, record_id=str(record.get('source_record_id') or '')[:200],
                                                 outcome='failed', message='; '.join(found)[:500], payload=record))
                continue
            valid.append((record, resource_fields(record)))
        if not valid:
            if logs:
                LibraryImportLog.objects.bulk_create(logs)
            return
        record_ids = {f['source_record_id'] for _, f in valid if f['source_record_id']}
        values = {k: set() for k in ('doi', 'isbn', 'url_key', 'title_key')}
        for _, f in valid:
            for k, v in _keys(f):
                values[k].add(v)
        # A dry run for a source that is not saved yet has no records of its own to find.
        query = Q(source=source, source_record_id__in=record_ids) if source.pk else Q(pk__in=[])
        for k, vals in values.items():
            if vals:
                query |= Q(**{f'{k}__in': vals})
        existing_same = set()
        existing_keys: dict[tuple[str, str], int] = {}
        existing_ids: dict[int, tuple[str, str]] = {}
        for row in LibraryResource.objects.filter(query).values('id', 'source_id', 'source_record_id', 'doi', 'isbn',
                                                                 'url_key', 'title_key'):
            if source.pk and row['source_id'] == source.pk and row['source_record_id']:
                existing_same.add(row['source_record_id'])
            existing_ids[row['id']] = (row['doi'], row['isbn'])
            for k in ('doi', 'isbn', 'url_key', 'title_key'):
                if row[k]:
                    existing_keys[(k, row[k])] = row['id']
        for record, fields in valid:
            rid = fields['source_record_id']
            if rid and rid in existing_same:
                counts['skipped'] += 1
                continue
            dup_of = None
            for key in _keys(fields):
                if key in existing_keys:
                    other, found = existing_ids.get(existing_keys[key], ('', '')), existing_keys[key]
                elif key in seen:
                    other, found = seen[key], -1
                else:
                    continue
                if key[0] == 'title_key' and conflicting_ids(fields, other):
                    continue  # same title, different DOI/ISBN: another volume or edition
                dup_of = found
                break
            if dup_of is not None:
                counts['duplicates'] += 1
                if run and log_detail:
                    logs.append(LibraryImportLog(run=run, record_id=rid, outcome='duplicate',
                                                 message='same DOI, ISBN, URL or title as a library record',
                                                 resource_id=dup_of if dup_of > 0 else None))
                continue
            for key in _keys(fields):
                seen[key] = (fields['doi'], fields['isbn'])
            to_create.append(LibraryResource(source=source, **fields))
        if apply and to_create:
            with transaction.atomic():
                created = LibraryResource.objects.bulk_create(to_create, batch_size=BATCH)
            if run and log_detail:
                logs.extend(LibraryImportLog(run=run, record_id=r.source_record_id, outcome='created',
                                             resource_id=r.pk) for r in created if r.pk)
        counts['created'] += len(to_create)
        counts['external'] += sum(1 for r in to_create if r.access_status not in LibraryResource.ACCESS_HOSTABLE)
        counts['pending_verification'] += sum(1 for r in to_create
                                              if r.access_status == 'unverified' or r.status == 'pending')
        if logs and apply:
            LibraryImportLog.objects.bulk_create(logs, batch_size=BATCH)

    try:
        for record in items:
            counts['discovered'] += 1
            batch.append(record)
            if len(batch) >= BATCH:
                process(batch)
                batch = []
        process(batch)
    except Exception as exc:  # a source that stops answering mid-run: keep what was imported
        if run:
            run.status, run.error = 'failed' if not counts['created'] else 'partial', f'{type(exc).__name__}: {exc}'[:2000]
            run.counts, run.finished_at = counts, timezone.now()
            run.save(update_fields=['status', 'error', 'counts', 'finished_at'])
        raise
    if run:
        run.status = 'succeeded' if not counts['failed'] else ('partial' if counts['created'] or counts['skipped']
                                                               else 'failed')
        run.counts, run.finished_at = counts, timezone.now()
        run.save(update_fields=['status', 'counts', 'finished_at'])
        if mode in ('sync', 'seed') and counts['created']:
            LibrarySource.objects.filter(pk=source.pk).update(last_synced_at=timezone.now())
    return {'counts': counts, 'run': run}


def retry_failed(run: LibraryImportRun, user=None) -> dict:
    """Import the failed records of a run again (their payloads were kept)."""
    payloads = [log.payload for log in run.logs.filter(outcome='failed') if isinstance(log.payload, dict)]
    return import_records(run.source, payloads, mode='retry', params={'retry_of': run.pk}, user=user)
