"""The DOAB adapter (library/ingest/doab_oai.py): the xoai parser, the Medicine-and-Nursing / English filter, the
page walk with its cache, and normalize(). The sample page (tests_data/doab_oai_page.xml) holds real DOAB records;
nothing here touches the network."""
import importlib.util
import os
import tempfile
import time
from pathlib import Path
from unittest import mock, skipUnless
from urllib.parse import quote_plus

from django.test import TestCase

from library import records
from library.ingest import adapter, doab_oai, http

PAGE = (Path(__file__).resolve().parent / 'tests_data' / 'doab_oai_page.xml').read_bytes()
CC_BY = '20.500.12854/129910'        # IntechOpen, CC BY 3.0, editor only, PDF link, MJG Endocrinology
NURSING_NC = '20.500.12854/116121'   # Berghahn, CC BY-NC-ND 4.0, authors, MQCL4 Geriatric nursing
MDPI_NC = '20.500.12854/139242'      # MDPI, CC BY-NC-ND 4.0, "M" alone plus MKGT Medical toxicology
ANCILLARY = '20.500.12854/66255'     # IntechOpen, CC BY 3.0, MQW Biomedical engineering (not nursing)
HISTORY = '20.500.12854/89171'       # Cornell, CC BY 4.0, a history of nursing classified NHQ: not medicine
PORTUGUESE = '20.500.12854/55026'    # SciELO, CC BY 4.0, "M" but in Portuguese
MEDICAL_ENGLISH = [CC_BY, NURSING_NC, MDPI_NC, ANCILLARY]
END_TOKEN = b'<resumptionToken completeListSize="7" cursor="0"/>'
TOKEN = 'xoai///com_20.500.12854_5/100'
OAI_ERROR = ('<?xml version="1.0" encoding="UTF-8"?><OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/">'
             '<error code="{code}">{text}</error></OAI-PMH>')


def page_bytes(size: int, token: str = '') -> bytes:
    """The sample page as a server whose list has `size` records answers it, with a next-page token or none."""
    end = (f'<resumptionToken completeListSize="{size}" cursor="0">{token}</resumptionToken>' if token
           else f'<resumptionToken completeListSize="{size}" cursor="0"/>')
    return PAGE.replace(END_TOKEN, end.encode())


def page_records() -> dict:
    found, _, _ = doab_oai.parse_page(PAGE)
    return {raw['handle']: raw for raw in found}


def classified(*values: str, language: str = 'eng') -> dict:
    return {'handle': '20.500.12854/1', 'fields': {'dc.subject.classification': list(values),
                                                   'dc.language': [language], 'dc.title': ['A book']}}


class DoabParserTests(TestCase):
    def test_page_records_in_order_without_the_deleted_one(self):
        found, token, size = doab_oai.parse_page(PAGE)
        self.assertEqual([raw['handle'] for raw in found], MEDICAL_ENGLISH + [HISTORY, PORTUGUESE])
        self.assertEqual((token, size), ('', 7))  # an empty token ends the list; 20.500.12854/79864 is deleted

    def test_xoai_fields_bitstreams_and_linked_publisher(self):
        raw = page_records()[CC_BY]
        fields = raw['fields']
        self.assertEqual(fields['dc.title'], ['Sex Hormones in Neurodegenerative Processes and Diseases'])
        self.assertEqual(fields['dc.contributor.editor'], ['Drevenšek, Gorazd'])
        self.assertNotIn('dc.contributor.author', fields)
        self.assertEqual(fields['dc.language'], ['eng'])
        self.assertEqual(fields['oapen.relation.isbn'], ['9781789230154', '9781789230147', '9781838812652'])
        self.assertEqual(fields['dc.subject.classification'], [
            'thema EDItEUR::M Medicine and Nursing::MJ Clinical and internal medicine::MJG Endocrinology'])
        self.assertEqual([b['bundle'] for b in raw['bitstreams']], ['THUMBNAIL'])  # not the MARC/ONIX exports
        self.assertEqual(doab_oai._bitstream_field(raw, 'rights'), 'CC-BY')
        self.assertEqual(doab_oai._bitstream_field(raw, 'rightsuri'), 'https://creativecommons.org/licenses/by/3.0/')
        self.assertEqual(raw['linked']['oapen.relation.isPublishedBy'][0]['publisher.name'], ['IntechOpen'])
        self.assertEqual(raw['identifier'], 'oai:directory.doabooks.org:20.500.12854/129910')

    def test_a_refusal_or_an_oai_error_raises(self):
        for body in (b'You address is not allowed to access this API.', b'<html><body>Forbidden</body></html>',
                     OAI_ERROR.format(code='badResumptionToken', text='expired').encode()):
            with self.subTest(body=body[:40]), self.assertRaises(http.FetchError):
                doab_oai.parse_page(body)

    def test_no_records_match_is_an_empty_list(self):
        self.assertEqual(doab_oai.parse_page(OAI_ERROR.format(code='noRecordsMatch', text='').encode()), ([], '', 0))

    @skipUnless(importlib.util.find_spec('defusedxml'), 'defusedxml is not installed')
    def test_entities_are_refused(self):
        bomb = (b'<?xml version="1.0"?><!DOCTYPE OAI-PMH [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;">]>'
                b'<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/">&b;</OAI-PMH>')
        with self.assertRaises(http.FetchError):
            doab_oai.parse_page(bomb)


class DoabFilterTests(TestCase):
    def test_only_english_medicine_and_nursing_books_pass(self):
        recs = page_records()
        passed = [h for h, raw in recs.items() if doab_oai.is_medical(raw) and doab_oai.is_english(raw)]
        self.assertEqual(passed, MEDICAL_ENGLISH)
        self.assertFalse(doab_oai.is_medical(recs[HISTORY]))  # about nursing, classified as history
        self.assertTrue(doab_oai.is_medical(recs[PORTUGUESE]))
        self.assertFalse(doab_oai.is_english(recs[PORTUGUESE]))

    def test_bic_thema_bare_veterinary_and_qualifier_codes(self):
        medical = ('bic Book Industry Communication::M Medicine::MJ Clinical & internal medicine',
                   'thema EDItEUR::M Medicine and Nursing', 'MJCL')
        for value in medical:
            with self.subTest(value=value):
                self.assertTrue(doab_oai.is_medical(classified(value)))
        for value in ('thema EDItEUR::M Medicine and Nursing::MZ Veterinary medicine', 'MUS000000', 'xxxx',
                      'thema EDItEUR::1 Place qualifiers::1F Asia', 'thema EDItEUR::J Society and Social Sciences'):
            with self.subTest(value=value):
                self.assertFalse(doab_oai.is_medical(classified(value)))

    def test_english_spellings(self):
        for language, english in (('eng', True), ('English', True), ('English[eng]', True), ('por', False),
                                  ('Greek with english summary', False)):
            with self.subTest(language=language):
                self.assertIs(doab_oai.is_english(classified('MJCL', language=language)), english)


class DoabFetchTests(TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.cache = Path(tmp.name)
        self.query = {**doab_oai.default_query(), 'cache_dir': str(self.cache)}

    def cached_size(self, page: int):
        return doab_oai._read_cache(self.cache / f'xoai_com_20.500.12854_5_page{page:04d}.xml.gz')[2]

    def test_pages_are_walked_by_offset_token_and_cached(self):
        first, last = page_bytes(14, TOKEN), page_bytes(14)
        with mock.patch.object(doab_oai.http, 'get', side_effect=lambda url, **kw: last if 'Token=' in url else first) \
                as get:
            got = [raw['handle'] for raw in doab_oai.fetch(self.query, limit=100)]
        self.assertEqual(got, MEDICAL_ENGLISH * 2)
        first_url, second_url = (c.args[0] for c in get.call_args_list)
        self.assertIn('metadataPrefix=xoai', first_url)
        self.assertIn('set=com_20.500.12854_5', first_url)
        self.assertTrue(second_url.endswith('resumptionToken=' + quote_plus(TOKEN)))
        self.assertTrue(all(c.kwargs['min_interval'] >= 1.0 for c in get.call_args_list))
        self.assertEqual(sorted(p.name for p in self.cache.iterdir()),
                         ['xoai_com_20.500.12854_5_page0000.xml.gz', 'xoai_com_20.500.12854_5_page0001.xml.gz'])
        with mock.patch.object(doab_oai.http, 'get', side_effect=AssertionError('fetched again')):
            self.assertEqual(len(list(doab_oai.fetch(self.query, limit=100))), 8)  # a rerun reads the cache

    def test_a_page_from_a_list_of_another_size_is_asked_again(self):
        # DOAB answers from servers whose lists differ: an offset into another list skips or repeats records.
        answers = iter([page_bytes(14, TOKEN), page_bytes(13), page_bytes(14)])
        with mock.patch.object(doab_oai.http, 'get', side_effect=lambda url, **kw: next(answers)) as get:
            got = [raw['handle'] for raw in doab_oai.fetch(self.query, limit=100)]
        self.assertEqual(got, MEDICAL_ENGLISH * 2)
        self.assertEqual(get.call_count, 3)
        self.assertEqual((self.cached_size(0), self.cached_size(1)), (14, 14))  # the other answer is not kept

    def test_a_walk_on_a_minority_list_starts_again_on_the_majority_list(self):
        calls = []

        def answer(url, **kwargs):
            calls.append(url)
            if len(calls) == 1:
                return page_bytes(13, TOKEN)  # the first page came from the server with the shorter list
            return page_bytes(14) if 'Token=' in url else page_bytes(14, TOKEN)

        with mock.patch.object(doab_oai.http, 'get', side_effect=answer):
            got = [raw['handle'] for raw in doab_oai.fetch(self.query, limit=100)]
        self.assertEqual(got, MEDICAL_ENGLISH * 2)  # nothing from the abandoned walk
        self.assertEqual(len(calls), 8)  # page 0; five answers for page 1 from the 14-record list; pages 0 and 1 again
        self.assertEqual((self.cached_size(0), self.cached_size(1)), (14, 14))

    def test_cached_pages_from_another_list_are_fetched_again(self):
        doab_oai._write_cache(self.cache / 'xoai_com_20.500.12854_5_page0000.xml.gz', page_bytes(14, TOKEN))
        doab_oai._write_cache(self.cache / 'xoai_com_20.500.12854_5_page0001.xml.gz', page_bytes(13))
        with mock.patch.object(doab_oai.http, 'get', return_value=page_bytes(14)) as get:
            got = [raw['handle'] for raw in doab_oai.fetch(self.query, limit=100)]
        self.assertEqual(got, MEDICAL_ENGLISH * 2)
        self.assertEqual(get.call_count, 1)
        self.assertEqual(self.cached_size(1), 14)

    def test_limit_counts_medical_books(self):
        with mock.patch.object(doab_oai.http, 'get', return_value=PAGE):
            self.assertEqual([raw['handle'] for raw in doab_oai.fetch(self.query, limit=2)], [CC_BY, NURSING_NC])

    def test_an_old_cached_page_is_fetched_again(self):
        with mock.patch.object(doab_oai.http, 'get', return_value=PAGE):
            list(doab_oai.fetch(self.query, limit=100))
        cached = next(self.cache.iterdir())
        old = time.time() - doab_oai.CACHE_MAX_AGE - 60
        os.utime(cached, (old, old))
        with mock.patch.object(doab_oai.http, 'get', return_value=PAGE) as get:
            list(doab_oai.fetch(self.query, limit=100))
        self.assertEqual(get.call_count, 1)

    def test_a_refusal_stops_the_harvest_and_is_not_cached(self):
        with mock.patch.object(doab_oai.http, 'get', return_value=b'You address is not allowed to access this API.'):
            with self.assertRaises(http.FetchError):
                list(doab_oai.fetch(self.query, limit=10))
        self.assertEqual(list(self.cache.iterdir()), [])


class DoabNormalizeTests(TestCase):
    def setUp(self):
        self.recs = page_records()

    def test_cc_by_book(self):
        rec = doab_oai.normalize(self.recs[CC_BY])
        self.assertEqual(rec['title'], 'Sex Hormones in Neurodegenerative Processes and Diseases')
        self.assertEqual(rec['authors'], ['Drevenšek, Gorazd'])  # the editor: the book has no authors
        self.assertEqual((rec['publisher'], rec['publication_year'], rec['language']), ('IntechOpen', 2018, 'en'))
        self.assertEqual((rec['licence'], rec['licence_url'], rec['access_status']),
                         ('CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/', 'download'))
        self.assertTrue(rec['description'].startswith('The book provides chapters on sex hormones'))
        self.assertEqual((rec['category'], rec['resource_format'], rec['academic_level']), ('book', 'pdf', 'pg'))
        self.assertEqual(rec['download_url'],
                         'https://mts.intechopen.com/storage/books/5994/authors_book/authors_book.pdf')
        self.assertEqual(rec['source_record_id'], CC_BY)
        self.assertEqual(rec['source_url'], 'https://directory.doabooks.org/handle/20.500.12854/129910')
        self.assertEqual((rec['doi'], rec['isbn']), ('10.5772/66585', '9781789230154'))
        self.assertEqual(rec['keywords'], ['alzheimer’s disease', 'neuroprotection', 'estrogens', 'testosterone',
                                           'androgens', 'progesterone'])
        self.assertEqual(rec['subjects'], ['general-medicine'])  # from "Endocrinology"
        self.assertEqual(rec['exams'][0], 'cms')
        self.assertEqual(rec['attribution'], 'Drevenšek, Gorazd (ed.) (2018). Sex Hormones in Neurodegenerative '
                                             'Processes and Diseases. IntechOpen. CC BY 3.0 via DOAB.')
        self.assertEqual(records.problems(rec), [])

    def test_non_commercial_book_has_no_abstract(self):
        rec = doab_oai.normalize(self.recs[MDPI_NC])
        self.assertEqual((rec['licence'], rec['access_status']), ('CC BY-NC-ND 4.0', 'open_access'))
        self.assertEqual(rec['description'], '')
        self.assertEqual(rec['authors'], ['Berrada, Houda', 'Ruiz Leal, María José'])
        self.assertEqual(rec['publisher'], 'MDPI - Multidisciplinary Digital Publishing Institute')
        self.assertEqual(rec['download_url'], 'https://mdpi.com/books/pdfview/book/9237')
        self.assertEqual(rec['resource_format'], 'pdf')
        self.assertEqual(len(rec['keywords']), 15)
        # The deepest label ("Medical toxicology"); the top-level "Medicine and Nursing" is never used.
        self.assertEqual(doab_oai._deepest_labels(self.recs[MDPI_NC]), ['Medical toxicology'])
        self.assertEqual(rec['subjects'], ['forensic-medicine'])
        self.assertEqual(records.problems(rec), [])

    def test_nursing_book(self):
        rec = doab_oai.normalize(self.recs[NURSING_NC])
        self.assertIn('nursing', rec['subjects'])  # MQCL4 Geriatric nursing
        self.assertIn('nursing', rec['exams'])
        self.assertEqual(rec['academic_level'], 'pg')
        self.assertEqual(rec['authors'], ['Leibing, Annette', 'Schicktanz, Silke'])
        self.assertEqual(rec['subtitle'], 'Critical Perspectives on a New Paradigm of Preparing for Old Age')
        # Its full-text link is a JSTOR page, not a PDF: reached from the DOAB record page.
        self.assertEqual((rec['download_url'], rec['resource_format'], rec['access_status'], rec['description']),
                         ('', 'link', 'open_access', ''))
        self.assertEqual(rec['attribution'], 'Leibing, Annette; Schicktanz, Silke (2021). Preventing Dementia? '
                                             'Berghahn Books. CC BY-NC-ND 4.0 via DOAB.')
        self.assertEqual(records.problems(rec), [])

    def test_ancillary_mq_code_is_not_nursing(self):
        rec = doab_oai.normalize(self.recs[ANCILLARY])  # MQW Biomedical engineering
        self.assertNotIn('nursing', rec['subjects'])
        self.assertEqual(rec['academic_level'], 'pg')

    def test_top_level_medicine_label_alone_does_not_tag_nursing(self):
        raw = classified('thema EDItEUR::M Medicine and Nursing')
        raw['fields']['dc.title'] = ['Advances in Hepatology']
        rec = doab_oai.normalize(raw)
        self.assertEqual(rec['subjects'], ['general-medicine'])
        self.assertEqual((rec['access_status'], rec['licence'], rec['resource_format']), ('external', '', 'link'))
        self.assertEqual(doab_oai.normalize(classified('thema EDItEUR::M Medicine and Nursing'))['subjects'], [])

    def test_nursing_comes_from_nursing_and_midwifery_labels_only(self):
        cases = {
            'thema EDItEUR::M Medicine and Nursing::MQ Nursing and ancillary services::MQC Nursing': ['nursing'],
            'bic Book Industry Communication::M Medicine::MQ Nursing & ancillary services::MQD Midwifery': ['nursing'],
            'thema EDItEUR::M Medicine and Nursing::MQ Nursing and ancillary services::MQS Physiotherapy': [],
            'MQC': [],  # a bare code has no label
        }
        for value, subjects in cases.items():
            with self.subTest(value=value):
                self.assertEqual(doab_oai.normalize(classified(value))['subjects'], subjects)

    def test_publisher_is_doab_publisher_record_before_the_imprint(self):
        raw = classified('MJCL')
        raw['fields']['oapen.imprint'] = ['Medicine']  # a Cambridge Elements subject, not an imprint
        self.assertEqual(doab_oai.normalize(raw)['publisher'], 'Medicine')
        raw['linked'] = {'oapen.relation.isPublishedBy': [{'handle': '20.500.12854/25314',
                                                            'publisher.name': ['Cambridge University Press']}]}
        rec = doab_oai.normalize(raw)
        self.assertEqual(rec['publisher'], 'Cambridge University Press')
        self.assertEqual(rec['attribution'], '(n.d.). A book. Cambridge University Press. Open access via DOAB.')

    def test_pdf_links(self):
        self.assertEqual(doab_oai._http_url('www.example.org/book.pdf'), 'https://www.example.org/book.pdf')
        self.assertEqual(doab_oai._http_url('ftp://example.org/book.pdf'), '')
        for url, pdf in (('https://mts.intechopen.com/storage/books/5994/authors_book/authors_book.pdf', True),
                         ('https://mdpi.com/books/pdfview/book/9237', True),
                         ('https://www.frontiersin.org/research-topics/6086/consciousness-disorders', False),
                         ('https://www.jstor.org/stable/10.2307/jj.7079965', False), ('', False)):
            with self.subTest(url=url):
                self.assertIs(doab_oai._is_pdf(url), pdf)

    def test_records_fetch_rejects_are_not_normalised(self):
        self.assertIsNone(doab_oai.normalize(self.recs[HISTORY]))
        self.assertIsNone(doab_oai.normalize(self.recs[PORTUGUESE]))

    def test_adapter_registration_and_source(self):
        self.assertIs(adapter('doab_oai'), doab_oai)
        self.assertEqual(doab_oai.SOURCE['key'], 'doab')
        # The query is written into seed files and import runs: no local cache path in it.
        with mock.patch.dict('os.environ', {'DOAB_OAI_CACHE_DIR': '/tmp/doab'}):
            self.assertEqual(doab_oai.default_query(), {'set': 'com_20.500.12854_5', 'prefix': 'xoai'})
