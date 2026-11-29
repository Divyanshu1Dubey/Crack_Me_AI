"""Copy redistributable files to our storage so students can read them in the library's reader.

Only for records whose licence allows redistribution (access_status download / public_domain), whose source the owner
switched on (LibrarySource.allow_file_hosting), with a download URL. Each file must be a PDF (magic bytes) under the
size cap; it is stored by its sha256, and a file already stored is reused. Runs where the media volume is mounted
(the web container: Railway shell or a django-q task), never in release.sh. Dry run by default.

    python manage.py library_fetch_files --limit 20 --max-mb 40 --apply
"""
import hashlib

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand

from library.ingest import http
from library.models import LibraryResource


class Command(BaseCommand):
    help = 'Download redistributable library files (licence + source switch required). Dry run unless --apply.'

    def add_arguments(self, parser):
        parser.add_argument('--limit', type=int, default=20)
        parser.add_argument('--max-mb', type=int, default=40)
        parser.add_argument('--source', help='Only this source key.')
        parser.add_argument('--apply', action='store_true')

    def handle(self, *args, **options):
        rows = (LibraryResource.objects
                .filter(status='published', access_status__in=LibraryResource.ACCESS_HOSTABLE,
                        source__allow_file_hosting=True, file='')
                .exclude(download_url=''))
        if options['source']:
            rows = rows.filter(source__key=options['source'])
        rows = list(rows.order_by('id')[:options['limit']])
        self.stdout.write(f'{len(rows)} files to fetch' + ('' if options['apply'] else ' (dry run)'))
        if not options['apply']:
            for row in rows:
                self.stdout.write(f'  {row.pk} {row.download_url}')
            return
        done = failed = 0
        for row in rows:
            try:
                data = http.get(row.download_url, accept='application/pdf', min_interval=2.0,
                                max_bytes=options['max_mb'] * 1024 * 1024, timeout=120)
            except http.FetchError as exc:
                failed += 1
                self.stderr.write(f'  {row.pk}: {exc}')
                continue
            if not data.startswith(b'%PDF-'):
                failed += 1
                self.stderr.write(f'  {row.pk}: not a PDF')
                continue
            digest = hashlib.sha256(data).hexdigest()
            twin = LibraryResource.objects.filter(file_sha256=digest).exclude(file='').first()
            if twin:
                row.file.name = twin.file.name
            else:
                row.file.save(f'{digest[:2]}/{digest}.pdf', ContentFile(data), save=False)
            row.file_sha256, row.file_size, row.file_mime = digest, len(data), 'application/pdf'
            row.resource_format = 'pdf'
            row.save(update_fields=['file', 'file_sha256', 'file_size', 'file_mime', 'resource_format', 'updated_at'])
            done += 1
        self.stdout.write(self.style.SUCCESS(f'Stored {done} files; {failed} failed.'))
