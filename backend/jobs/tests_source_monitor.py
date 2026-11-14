"""The official-source monitor (jobs.source_monitor, manage.py check_job_sources): link-set snapshots, change
detection, errors, and that it never creates or changes a listing. No network: pages are fakes."""
import io
from unittest import mock

from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.test import SimpleTestCase, TestCase
from django.utils import timezone

from .models import Job, OfficialSource
from .source_monitor import Page, check_source, page_links, snapshot
from .testing import published_job

URL = 'https://www.example.gov.in/recruitment.html'


def html_page(body: str, url: str = URL) -> Page:
    return Page(200, 'text/html; charset=utf-8', body.encode(), url)


NOTICES = """<html><body><p>Updated on 14 Nov 2026, 10:02</p>
<a href="/pdf/notice-1.pdf">Notice 1</a> <a href="notice-2.pdf#page=2">Notice 2</a>
<a href="javascript:void(0)">menu</a> <a href="mailto:x@example.gov.in">mail</a> <a href="#top">top</a>
</body></html>"""


class SnapshotTests(SimpleTestCase):
    def test_links_are_absolute_unique_and_sorted(self):
        self.assertEqual(page_links(NOTICES, URL), ['https://www.example.gov.in/notice-2.pdf',
                                                     'https://www.example.gov.in/pdf/notice-1.pdf'])

    def test_text_changes_do_not_change_the_snapshot_but_a_new_notice_does(self):
        first, links = snapshot(html_page(NOTICES))
        clock_only, _ = snapshot(html_page(NOTICES.replace('10:02', '11:45')))
        self.assertEqual(first, clock_only)
        newer, more = snapshot(html_page(NOTICES.replace('</body>', '<a href="/pdf/notice-3.pdf">Notice 3</a></body>')))
        self.assertNotEqual(first, newer)
        self.assertEqual(set(more) - set(links), {'https://www.example.gov.in/pdf/notice-3.pdf'})

    def test_a_pdf_is_hashed_whole(self):
        a, links = snapshot(Page(200, 'application/pdf', b'%PDF-1.7 one', URL))
        b, _ = snapshot(Page(200, 'application/pdf', b'%PDF-1.7 two', URL))
        self.assertEqual(links, [])
        self.assertNotEqual(a, b)


class CheckSourceTests(TestCase):
    def setUp(self):
        self.source = OfficialSource.objects.create(name='Example board', url=URL)

    def test_first_check_then_unchanged_then_changed_then_reviewed(self):
        self.assertEqual(check_source(self.source, fetch_page=lambda url: html_page(NOTICES)), 'first check')
        self.assertFalse(self.source.needs_review)
        self.assertEqual(check_source(self.source, fetch_page=lambda url: html_page(NOTICES)), 'unchanged')
        added = NOTICES.replace('</body>', '<a href="/pdf/notice-3.pdf">Notice 3</a></body>')
        self.assertEqual(check_source(self.source, fetch_page=lambda url: html_page(added)), 'changed')
        self.source.refresh_from_db()
        self.assertEqual(self.source.new_links, ['https://www.example.gov.in/pdf/notice-3.pdf'])
        self.assertTrue(self.source.needs_review)
        self.assertEqual(self.source.last_status, 'HTTP 200')
        self.source.reviewed_at = timezone.now()
        self.assertFalse(self.source.needs_review)

    def test_errors_are_recorded_and_keep_the_last_snapshot(self):
        check_source(self.source, fetch_page=lambda url: html_page(NOTICES))
        digest = self.source.content_hash

        def broken(url):
            raise TimeoutError('timed out')

        outcome = check_source(self.source, fetch_page=broken)
        self.assertTrue(outcome.startswith('error: TimeoutError'))
        self.source.refresh_from_db()
        self.assertEqual(self.source.content_hash, digest)
        self.assertIn('TimeoutError', self.source.last_status)

    def test_only_official_pages_are_watched_or_fetched(self):
        unofficial = OfficialSource(name='Coaching site', url='https://jobs.example.com/doctors')
        with self.assertRaises(ValidationError):
            unofficial.full_clean()
        fetch = mock.Mock()
        self.assertEqual(check_source(unofficial, fetch_page=fetch, save=False), 'error: not an official recruitment site')
        fetch.assert_not_called()


class CommandTests(TestCase):
    def test_the_command_checks_adds_listing_sources_and_never_touches_listings(self):
        job = published_job(title='Medical Officer', hospital='Example Board', location='Delhi', description='Posts.',
                            source_url='https://www.example.gov.in/notice.html')
        OfficialSource.objects.create(name='Example board', url=URL)
        before = Job.objects.values_list('id', 'status', 'last_verified_at').get(pk=job.pk)
        with mock.patch('jobs.source_monitor.fetch', side_effect=lambda url: html_page(NOTICES, url)):
            out = io.StringIO()
            call_command('check_job_sources', '--from-listings', stdout=out)
        self.assertIn('1 source page(s) added from approved listings', out.getvalue())
        self.assertIn('Checked: 2 first check.', out.getvalue())
        self.assertEqual(OfficialSource.objects.filter(content_hash='').count(), 0)
        self.assertEqual(Job.objects.count(), 1)
        self.assertEqual(Job.objects.values_list('id', 'status', 'last_verified_at').get(pk=job.pk), before)

    def test_a_dry_run_saves_nothing(self):
        OfficialSource.objects.create(name='Example board', url=URL)
        with mock.patch('jobs.source_monitor.fetch', side_effect=lambda url: html_page(NOTICES, url)):
            out = io.StringIO()
            call_command('check_job_sources', '--dry-run', stdout=out)
        self.assertIn('dry run: nothing saved', out.getvalue())
        self.assertEqual(OfficialSource.objects.get().content_hash, '')
