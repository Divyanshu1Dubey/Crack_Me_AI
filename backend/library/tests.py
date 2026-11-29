"""The digital library: licence rules, subject tagging, record normalisation, duplicate detection, the seed loader,
and the API (search, filters, facets, detail, files, personal library, AI summary rules, administration)."""
import json
import tempfile
from pathlib import Path
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.base import ContentFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from library import licences, records, taxonomy
from library.importer import ensure_source, import_records, retry_failed
from library.models import (LibraryBookmark, LibraryCollection, LibraryImportLog, LibraryNote, LibraryReadingProgress,
                            LibraryResource, LibrarySource)

User = get_user_model()
SOURCE = {'key': 'test-src', 'name': 'Test source', 'homepage': 'https://example.org', 'adapter': 'seed'}


def record(n, **extra):
    base = {
        'source_record_id': f'rec-{n}', 'title': f'Review of tuberculosis treatment {n}', 'authors': ['Rao A', 'Das B'],
        'publisher': 'Journal of Tests', 'publication_year': 2020 + n % 5, 'category': 'review',
        'resource_format': 'html', 'access_status': 'download', 'licence': 'CC BY 4.0',
        'source_url': f'https://example.org/articles/{n}', 'description': 'An abstract we may reuse.',
        'subjects': ['general-medicine'], 'keywords': ['tuberculosis'],
    }
    base.update(extra)
    return base


class LicenceTests(TestCase):
    def test_licences_map_to_what_students_may_do(self):
        cases = {
            ('cc by', ''): ('CC BY', 'download'),
            ('CC BY 4.0', ''): ('CC BY 4.0', 'download'),
            ('cc by-nc-nd', ''): ('CC BY-NC-ND', 'open_access'),
            ('cc0', ''): ('CC0 1.0', 'public_domain'),
            ('', 'https://creativecommons.org/licenses/by-nc-sa/3.0/igo/'): ('CC BY-NC-SA 3.0 IGO', 'open_access'),
            ('', 'https://creativecommons.org/licenses/by-nd/4.0/'): ('CC BY-ND 4.0', 'download'),
            ('', 'https://creativecommons.org/publicdomain/zero/1.0/'): ('CC0 1.0', 'public_domain'),
            ('Copyright 2020 the authors', ''): ('Copyright 2020 the authors', 'metadata'),
            ('', ''): ('', 'unverified'),
        }
        for (text, url), (label, access) in cases.items():
            got = licences.classify(text, url)
            self.assertEqual((got[0], got[2]), (label, access), (text, url))
        self.assertTrue(licences.hostable('download') and not licences.hostable('open_access'))


class TaxonomyAndRecordTests(TestCase):
    def test_subjects_are_tagged_from_the_text_and_a_query_hint_only_when_it_fits(self):
        self.assertEqual(taxonomy.classify('Neonatal sepsis in low-income settings')[:1], ['paediatrics'])
        # A query word matched an unrelated title: the hint is dropped when the text names another subject...
        self.assertEqual(taxonomy.classify('Adiposity in obstetric patients', hint='anatomy'),
                         ['obstetrics-gynaecology'])
        # ...and used when nothing else matched.
        self.assertEqual(taxonomy.classify('Something unrelated', hint='anatomy'), ['anatomy'])
        self.assertIn('cms', taxonomy.exams_for(['community-medicine']))
        self.assertNotIn('cms', taxonomy.exams_for(['anatomy']))
        self.assertEqual(taxonomy.exams_for(['nursing']), ['nursing'])
        self.assertEqual(taxonomy.from_tags(taxonomy.to_tags(['a', 'b', 'a'])), ['a', 'b'])

    def test_normalisation_keeps_text_plain_and_keys_stable(self):
        self.assertEqual(records.clean_text('<i>Hello</i> &amp; <b>world</b>'), 'Hello & world')
        self.assertEqual(records.norm_doi('https://doi.org/10.1000/ABC'), '10.1000/abc')
        self.assertEqual(records.norm_isbn('0-306-40615-2'), '9780306406157')
        self.assertEqual(records.norm_isbn('978-0-306-40615-7'), '9780306406157')
        self.assertEqual(records.norm_isbn('978-0-306-40615-8'), '')
        self.assertEqual(records.canonical_url('HTTP://www.Example.org/a/?utm_source=x&id=3#top'),
                         'https://example.org/a?id=3')
        self.assertEqual(records.problems({'title': '', 'source_url': 'ftp://x', 'category': 'zzz'})[:2],
                         ['no title', 'no http(s) source URL'])


class ImporterTests(TestCase):
    def setUp(self):
        self.source = ensure_source(SOURCE)

    def test_import_dedupes_by_doi_url_and_title_and_logs_failures(self):
        items = [record(1, doi='10.1/one'), record(2), record(3, doi='10.1/ONE', source_record_id='x3'),
                 record(4, source_url='https://www.example.org/articles/2/?utm_medium=a'),
                 record(5, title='', source_record_id='bad')]
        result = import_records(self.source, items, mode='sync')
        counts = result['counts']
        self.assertEqual((counts['created'], counts['duplicates'], counts['failed']), (2, 2, 1))
        self.assertEqual(LibraryResource.objects.count(), 2)
        run = result['run']
        self.assertEqual(run.status, 'partial')
        failed = LibraryImportLog.objects.get(run=run, outcome='failed')
        self.assertIn('no title', failed.message)
        # A second run of the same records changes nothing; a retry re-checks the failed payload.
        again = import_records(self.source, items[:2], mode='sync')['counts']
        self.assertEqual((again['created'], again['skipped']), (0, 2))
        self.assertEqual(retry_failed(run)['counts']['failed'], 1)

    def test_same_title_with_different_identifiers_is_a_different_work(self):
        items = [record(1, title='Breast Cancer', doi='10.1/vol-1', source_url='https://example.org/b1'),
                 record(2, title='Breast Cancer', doi='10.1/vol-2', source_url='https://example.org/b2',
                        publication_year=2021),
                 record(3, title='Breast Cancer', source_url='https://example.org/b3', publication_year=2021)]
        items[1]['publication_year'] = items[0]['publication_year']
        items[2]['publication_year'] = items[0]['publication_year']
        counts = import_records(self.source, items, mode='sync')['counts']
        # Two volumes with their own DOIs are kept; the third (same title, no identifier) is a duplicate.
        self.assertEqual((counts['created'], counts['duplicates']), (2, 1))

    def test_a_dry_run_for_a_new_source_does_not_touch_the_database(self):
        new_source = LibrarySource(key='not-saved', name='Not saved yet')
        counts = import_records(new_source, [record(1), record(2)], mode='seed', apply=False)['counts']
        self.assertEqual(counts['created'], 2)
        self.assertFalse(LibraryResource.objects.exists())

    def test_an_editors_record_is_never_overwritten_by_an_import(self):
        import_records(self.source, [record(1)], mode='sync')
        LibraryResource.objects.update(title='Edited title', metadata_origin='human')
        import_records(self.source, [record(1)], mode='sync')
        self.assertEqual(LibraryResource.objects.get().title, 'Edited title')

    def test_the_seed_loader_is_idempotent(self):
        with tempfile.TemporaryDirectory() as tmp:
            Path(tmp, 'test.json').write_text(json.dumps({'source': SOURCE, 'records': [record(1), record(2)]}),
                                               encoding='utf-8')
            with mock.patch('library.management.commands.library_load_seed.SEED_DIR', Path(tmp)):
                call_command('library_load_seed')  # dry run
                self.assertFalse(LibraryResource.objects.exists())
                call_command('library_load_seed', '--apply')
                call_command('library_load_seed', '--apply')
        self.assertEqual(LibraryResource.objects.count(), 2)


@override_settings(CACHES={'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}})
class LibraryApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.source = ensure_source(SOURCE)
        import_records(cls.source, [
            record(1, doi='10.1/a', subjects=['general-medicine', 'community-medicine']),
            record(2, title='Neonatal resuscitation guideline', category='guideline', subjects=['paediatrics'],
                   access_status='open_access', licence='CC BY-NC-SA 3.0 IGO', description='', keywords=['newborn']),
            record(3, title='Open nursing fundamentals textbook', category='book', subjects=['nursing'],
                   download_url='https://example.org/book.pdf', resource_format='pdf', keywords=['nursing']),
            record(4, title='Hidden pending record', status='pending'),
        ], mode='sync')
        cls.user = User.objects.create_user(username='reader', email='reader@example.com', password='x')
        cls.other = User.objects.create_user(username='other', email='other@example.com', password='x')
        cls.admin = User.objects.create_user(username='boss', email='boss@example.com', password='x',
                                             is_staff=True, is_superuser=True)

    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def as_user(self, user):
        self.client.force_authenticate(user)
        return self.client

    def ids(self, res):
        return [r['id'] for r in res.data['results']]

    def test_search_filters_and_sort_never_show_unpublished_records(self):
        res = self.client.get('/api/library/resources/', {'q': 'tuberculosis'})
        self.assertEqual(res.status_code, 200)
        titles = [r['title'] for r in res.data['results']]
        self.assertEqual(titles, ['Review of tuberculosis treatment 1'])
        self.assertEqual(self.client.get('/api/library/resources/', {'subject': 'nursing'}).data['count'], 1)
        self.assertEqual(self.client.get('/api/library/resources/', {'category': 'guideline,book'}).data['count'], 2)
        self.assertEqual(self.client.get('/api/library/resources/', {'exam': 'cms'}).data['count'], 2)
        self.assertEqual(self.client.get('/api/library/resources/', {'downloadable': '1'}).data['count'], 1)
        self.assertEqual(self.client.get('/api/library/resources/', {'access': 'open_access'}).data['count'], 1)
        pages = [self.ids(self.client.get('/api/library/resources/', {'page': p, 'page_size': 1, 'sort': 'title'}))
                 for p in (1, 2, 3)]
        self.assertEqual(len({i for page in pages for i in page}), 3)  # no repeats, no gaps
        facets = self.client.get('/api/library/facets/').data
        self.assertEqual(facets['total'], 3)
        self.assertIn('nursing', [s['value'] for s in facets['subject']])

    def test_detail_shows_licence_actions_honestly_and_counts_real_views(self):
        guideline = LibraryResource.objects.get(category='guideline')
        res = self.client.get(f'/api/library/resources/{guideline.pk}/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['download_url'], '')         # NC: read at the source, no download here
        self.assertFalse(res.data['downloadable'])
        self.assertFalse(res.data['indexable'])                 # a guideline with no description of its own
        self.assertFalse(res.data['ai_summary_allowed'])
        self.assertIn('vancouver', res.data['citation'])
        book = LibraryResource.objects.get(category='book')
        data = self.client.get(f'/api/library/resources/{book.pk}/').data
        self.assertEqual((data['download_url'], data['source_pdf_url']), ('https://example.org/book.pdf',) * 2)
        self.assertTrue(data['indexable'])
        sitemap = self.client.get('/api/library/sitemap/').data['results']
        self.assertEqual([row['id'] for row in sitemap], [book.pk])
        guideline.refresh_from_db()
        self.assertEqual(guideline.view_count, 0)  # a page render (or the site's own server) is not a reader
        self.assertEqual(self.client.post(f'/api/library/resources/{guideline.pk}/view/').status_code, 204)
        guideline.refresh_from_db()
        self.assertEqual(guideline.view_count, 1)
        hidden = LibraryResource.objects.get(status='pending')
        self.assertEqual(self.client.get(f'/api/library/resources/{hidden.pk}/').status_code, 404)

    def test_hosted_files_are_served_only_where_the_licence_allows(self):
        book = LibraryResource.objects.get(category='book')
        with tempfile.TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            book.file.save('t.pdf', ContentFile(b'%PDF-1.4 test'), save=True)
            res = self.client.get(f'/api/library/resources/{book.pk}/file/')
            self.assertEqual(res.status_code, 200)
            self.assertEqual(b''.join(res.streaming_content), b'%PDF-1.4 test')
            LibraryResource.objects.filter(pk=book.pk).update(access_status='open_access')
            self.assertEqual(self.client.get(f'/api/library/resources/{book.pk}/file/').status_code, 404)

    def test_the_personal_library_is_private(self):
        r = LibraryResource.objects.get(category='book')
        me = self.as_user(self.user)
        self.assertEqual(me.post(f'/api/library/resources/{r.pk}/bookmark/').status_code, 201)
        col = me.post('/api/library/collections/', {'name': 'CMS preparation'}, format='json')
        self.assertEqual(col.status_code, 201)
        self.assertEqual(me.post('/api/library/collections/', {'name': 'CMS preparation'}, format='json').status_code, 400)
        self.assertEqual(me.post(f"/api/library/collections/{col.data['id']}/items/", {'resource': r.pk},
                                 format='json').status_code, 201)
        me.post(f'/api/library/resources/{r.pk}/progress/', {'page': 12, 'page_count': 300}, format='json')
        note = me.post(f'/api/library/resources/{r.pk}/notes/', {'text': 'Read chapter 3', 'page': 12}, format='json')
        self.assertEqual(note.status_code, 201)
        data = me.get('/api/library/me/').data
        self.assertEqual([b['id'] for b in data['bookmarks']], [r.pk])
        self.assertEqual(data['collections'][0]['count'], 1)
        self.assertEqual(data['history'][0]['last_page'], 12)
        # Another learner sees none of it.
        other = APIClient()
        other.force_authenticate(self.other)
        self.assertEqual(other.get(f"/api/library/collections/{col.data['id']}/").status_code, 404)
        self.assertEqual(other.patch(f"/api/library/notes/{note.data['id']}/", {'text': 'x'}, format='json').status_code, 404)
        self.assertEqual(other.get('/api/library/me/').data['bookmarks'], [])
        self.assertEqual(APIClient().get('/api/library/me/').status_code, 401)

    def test_account_deletion_removes_the_personal_library(self):
        from accounts.account_deletion import delete_account
        r = LibraryResource.objects.get(category='book')
        LibraryBookmark.objects.create(user=self.user, resource=r)
        LibraryCollection.objects.create(user=self.user, name='Mine')
        LibraryReadingProgress.objects.create(user=self.user, resource=r, last_page=3)
        LibraryNote.objects.create(user=self.user, resource=r, text='private')
        delete_account(self.user)
        for model in (LibraryBookmark, LibraryCollection, LibraryReadingProgress, LibraryNote):
            self.assertFalse(model.objects.filter(user=self.user).exists(), model.__name__)

    @mock.patch.dict('os.environ', {'AI_OFFLINE_MODE': '1'})
    def test_ai_summaries_only_from_reusable_abstracts(self):
        me = self.as_user(self.user)
        nc = LibraryResource.objects.get(category='guideline')
        self.assertEqual(me.post(f'/api/library/resources/{nc.pk}/summary/').data['code'], 'summary_not_allowed')
        ok = LibraryResource.objects.get(title='Review of tuberculosis treatment 1')
        res = me.post(f'/api/library/resources/{ok.pk}/summary/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual((res.data['charged'], res.data['offline']), (False, True))
        self.assertIn('Review of tuberculosis treatment 1', res.data['citation'])

    def test_home_sections_and_admin_tools(self):
        home = self.client.get('/api/library/home/').data
        self.assertEqual(home['totals']['resources'], 3)
        self.assertTrue(home['recent'])
        self.assertEqual(self.client.get('/api/library/admin/stats/').status_code, 401)
        admin = self.as_user(self.admin)
        stats = admin.get('/api/library/admin/stats/').data
        self.assertEqual(stats['total'], 4)
        self.assertEqual(stats['by_status'].get('pending'), 1)
        pending = LibraryResource.objects.get(status='pending')
        self.assertEqual(admin.post('/api/library/admin/resources/bulk/', {'ids': [pending.pk], 'action': 'publish'},
                                    format='json').data['updated'], 1)
        admin.post('/api/library/admin/resources/bulk/', {'ids': [pending.pk], 'action': 'verify_licence'},
                   format='json')
        pending.refresh_from_db()
        self.assertEqual((pending.status, pending.licence_verified, pending.metadata_origin),
                         ('published', True, 'human'))
        self.assertTrue(admin.get('/api/library/admin/runs/').data)

    def test_url_import_refuses_private_addresses(self):
        admin = self.as_user(self.admin)
        res = admin.post('/api/library/admin/import-url/', {'url': 'http://127.0.0.1/admin'}, format='json')
        self.assertEqual(res.status_code, 400)
        res = admin.post('/api/library/admin/import-url/', {'url': 'file:///etc/passwd'}, format='json')
        self.assertEqual(res.status_code, 400)
        self.assertFalse(LibrarySource.objects.filter(key='admin-url').exists())
