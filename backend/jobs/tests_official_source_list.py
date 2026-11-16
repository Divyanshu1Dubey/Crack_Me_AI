"""The bundled official recruitment pages (jobs.official_source_list) and ``add_official_job_sources``: only official
recruitment sites, each once; the command adds what is missing and never touches a row an admin already has."""
import io
from unittest import mock

from django.core.management import call_command
from django.test import SimpleTestCase, TestCase

from jobs.models import Job, OfficialSource
from jobs.official_source_list import OFFICIAL_RECRUITMENT_PAGES
from jobs.official_sources import official_url

PAGES = [
    ('UPSC: recruitment advertisements', 'https://upsc.gov.in/recruitment/recruitment-advertisement'),
    ('ESIC: recruitments', 'https://esic.gov.in/recruitments'),
    ('A coaching site', 'https://www.example.com/jobs'),
    ('ESIC again', 'https://esic.gov.in/recruitments'),
]


class BundledListTests(SimpleTestCase):
    def test_every_bundled_page_is_an_official_recruitment_site_listed_once(self):
        urls = [url for _, url in OFFICIAL_RECRUITMENT_PAGES]
        self.assertEqual(len(urls), len(set(urls)), 'a page is listed twice')
        for name, url in OFFICIAL_RECRUITMENT_PAGES:
            with self.subTest(name):
                self.assertTrue(official_url(url), url)
                self.assertTrue(url.startswith('https://'), url)
                self.assertTrue(0 < len(name) <= 200)


class AddOfficialSourcesTests(TestCase):
    def run_command(self, *args):
        out = io.StringIO()
        with mock.patch('jobs.management.commands.add_official_job_sources.OFFICIAL_RECRUITMENT_PAGES', PAGES):
            call_command('add_official_job_sources', *args, stdout=out)
        return out.getvalue()

    def test_dry_run_adds_nothing(self):
        out = self.run_command()
        self.assertIn('2 would add', out)
        self.assertIn('1 refused', out)
        self.assertFalse(OfficialSource.objects.exists())

    def test_apply_adds_the_missing_official_pages_once_and_keeps_admin_rows(self):
        OfficialSource.objects.create(name='Watched by an admin', url='https://esic.gov.in/recruitments', is_active=False)
        out = self.run_command('--apply')
        self.assertIn('1 added, 1 already watched, 1 refused', out)
        self.assertEqual(OfficialSource.objects.count(), 2)
        kept = OfficialSource.objects.get(url='https://esic.gov.in/recruitments')
        self.assertEqual((kept.name, kept.is_active), ('Watched by an admin', False), 'an admin row is never changed')
        self.assertFalse(OfficialSource.objects.filter(url__contains='example.com').exists())
        self.assertIn('0 added, 2 already watched', self.run_command('--apply'))
        self.assertFalse(Job.objects.exists(), 'no listing is ever created')
