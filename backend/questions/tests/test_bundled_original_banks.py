"""The original nursing and BCBR banks shipped in backend/fixtures/original, which every deploy loads
(release.sh: load_original_bank --apply, then create_practice_sets --apply): every verified question is loadable
and has its checker's note, ids are unique across files, a duplicate points at a verified twin, and the nursing
and BCBR practice sets fill from the banks without repeats."""
import io

from django.core.management import call_command
from django.test import TestCase

from questions.management.commands import load_original_bank as loader
from questions.models import Question
from tests_engine.management.commands.create_practice_sets import PRACTICE_SETS
from tests_engine.models import Test


def _bundled():
    for bank in sorted(loader.BANK_SOURCE):
        for path, data in loader.read_bank_files(bank):
            yield bank, path, data


class BundledOriginalBankTests(TestCase):
    def test_every_verified_question_is_loadable_and_ids_are_unique(self):
        seen, verified = {}, {}
        for bank, path, data in _bundled():
            code = data['subject']['code']
            self.assertEqual(data['bank'], bank, path.name)
            for item in data['questions']:
                self.assertNotIn(item['id'], seen, f'{path.name}: id also in {seen.get(item["id"])}')
                seen[item['id']] = path.name
                self.assertIsInstance(item.get('verified'), bool, item['id'])
                if item['verified']:
                    self.assertEqual(loader.problems(item, code), [], item['id'])
                    self.assertTrue(str(item.get('verification_note') or '').strip(), f'{item["id"]}: no checker note')
                    verified[item['id']] = item
        self.assertTrue(verified, 'no verified question in the bundled banks')
        for qid, item in verified.items():
            twin = item.get('duplicate_of')
            if twin:
                self.assertIn(twin, verified, f'{qid}: duplicate_of {twin} is not a verified question')
                self.assertFalse(verified[twin].get('duplicate_of'), f'{qid}: its twin {twin} is a duplicate too')

    def test_a_deploy_loads_them_and_builds_the_nursing_and_bcbr_practice_sets(self):
        call_command('load_original_bank', '--apply', stdout=io.StringIO(), stderr=io.StringIO())
        loaded = {bank: Question.objects.filter(exam_type=bank).count() for bank in loader.BANK_SOURCE}
        self.assertGreaterEqual(loaded['nursing'], 200, loaded)  # two 100-question practice tests
        self.assertGreaterEqual(loaded['bcbr'], 50, loaded)      # the 50-question practice final
        # Every reference students see is made of whole sources and fits its column.
        self.assertFalse(Question.objects.filter(exam_type__in=list(loader.BANK_SOURCE), book_name='').exists())

        call_command('create_practice_sets', '--apply', stdout=io.StringIO())
        for spec in PRACTICE_SETS:
            if spec['exam_type'] not in ('nursing', 'bcbr'):
                continue  # the Rajasthan set draws on the NEET PG and CMS banks, empty in a test database
            test = Test.objects.get(title=spec['title'], created_by__isnull=True)
            wanted = sum(count for _, count in spec['sources'])
            self.assertEqual(test.questions.count(), wanted, spec['title'])
        nursing_sets = Test.objects.filter(exam_type='nursing', created_by__isnull=True)
        ids = [qid for t in nursing_sets for qid in t.questions.values_list('id', flat=True)]
        self.assertEqual(len(ids), len(set(ids)), 'a question repeats between the two nursing tests')

        # A second deploy changes nothing.
        call_command('load_original_bank', '--apply', stdout=io.StringIO(), stderr=io.StringIO())
        self.assertEqual({b: Question.objects.filter(exam_type=b).count() for b in loader.BANK_SOURCE}, loaded)
