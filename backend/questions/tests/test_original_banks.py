"""The original nursing and BCBR banks and the new tracks' practice sets (2026-11-29).

* load_original_bank loads only questions an independent checker marked verified, labels them honestly (recall_status
  'original', no exam year, AI-origin explanation), never changes a question already loaded (an editor may have
  edited it) and writes nothing without --apply.
* create_practice_sets builds each published practice set once, spread over the bank's subjects, never repeating a
  question between two sets of one exam, and skips a set its bank is too small for.
"""
import io
import json
import tempfile
from pathlib import Path
from unittest import mock

from django.core.management import call_command
from django.test import TestCase

from questions.management.commands import load_original_bank as loader
from questions.models import Question, Subject
from tests_engine.models import Test


def _item(code, n, *, verified=True, answer='B', **extra):
    item = {
        'id': f'{code}-{n:03d}', 'topic': 'Vital signs', 'difficulty': 'medium',
        'question': f'Original stem {code} {n}?', 'options': {'A': 'one', 'B': 'two', 'C': 'three', 'D': 'four'},
        'answer': answer, 'explanation': 'Why B is right and the others are not.',
        'reference': 'Open RN Nursing Fundamentals 2e, Vital Signs', 'verified': verified, 'verification_note': 'ok',
    }
    item.update(extra)
    return item


class LoadOriginalBankTests(TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        (root / 'nursing').mkdir()
        self.file = root / 'nursing' / 'NUR-FON.json'
        self.write([_item('NUR-FON', 1), _item('NUR-FON', 2), _item('NUR-FON', 3, verified=False),
                    _item('NUR-FON', 4, answer='E')])
        patcher = mock.patch.object(loader, 'ORIGINAL_DIR', root)
        patcher.start()
        self.addCleanup(patcher.stop)

    def write(self, questions):
        self.file.write_text(json.dumps({
            'bank': 'nursing', 'subject': {'code': 'NUR-FON', 'name': 'Fundamentals of Nursing (Nursing)'},
            'questions': questions}), encoding='utf-8')

    def run_loader(self, *args):
        out, err = io.StringIO(), io.StringIO()
        call_command('load_original_bank', *args, stdout=out, stderr=err)
        return out.getvalue()

    def test_dry_run_writes_nothing(self):
        output = self.run_loader()
        self.assertIn('would load', output)
        self.assertFalse(Question.objects.filter(exam_type='nursing').exists())
        self.assertFalse(Subject.objects.filter(code='NUR-FON').exists())

    def test_only_verified_valid_questions_load_labelled_as_original(self):
        output = self.run_loader('--apply')
        self.assertIn('2 new questions', output)
        rows = Question.objects.filter(exam_type='nursing').order_by('source')
        self.assertEqual([q.source for q in rows], ['original:nursing:NUR-FON-001', 'original:nursing:NUR-FON-002'])
        q = rows[0]
        self.assertEqual((q.exam_source, q.year, q.recall_status, q.correct_answer), ('Nursing', 0, 'original', 'B'))
        self.assertEqual((q.explanation_origin, q.explanation_status), ('ai', 'ai_generated'))
        self.assertEqual(q.subject.exam_type, 'nursing')
        self.assertEqual(q.topic.name, 'Vital signs')
        self.assertTrue(q.book_name.startswith('Open RN'))

    def test_a_marked_duplicate_is_skipped_so_tests_never_serve_both_twins(self):
        self.write([_item('NUR-FON', 1), _item('NUR-FON', 2, duplicate_of='NUR-MSN-004')])
        output = self.run_loader('--apply')
        self.assertIn('1 duplicates', output)
        self.assertEqual(list(Question.objects.filter(exam_type='nursing').values_list('source', flat=True)),
                         ['original:nursing:NUR-FON-001'])

    def test_long_references_show_whole_sources_and_keep_every_source(self):
        sources = [f'Source {n}: ' + 'word ' * 16 for n in range(1, 4)]  # about 90 characters each
        self.write([_item('NUR-FON', 1, reference='; '.join(s.strip() for s in sources))])
        self.run_loader('--apply')
        q = Question.objects.get(source='original:nursing:NUR-FON-001')
        self.assertEqual(q.book_name, '; '.join(s.strip() for s in sources[:2]))  # never cut mid-citation
        self.assertEqual([r['book'] for r in q.textbook_references], [s.strip() for s in sources])
        book, refs = loader.reference_fields('One very long source ' + 'x' * 300)
        self.assertTrue(book.endswith('…') and len(book) <= 200)
        self.assertEqual(len(refs), 1)

    def test_a_loaded_question_is_never_changed_and_reruns_add_only_new_ones(self):
        self.run_loader('--apply')
        q = Question.objects.get(source='original:nursing:NUR-FON-001')
        Question.objects.filter(pk=q.pk).update(question_text='Edited by an editor')
        self.write([_item('NUR-FON', 1, question='A different stem from the file'), _item('NUR-FON', 2),
                    _item('NUR-FON', 5)])
        output = self.run_loader('--apply')
        self.assertIn('1 new questions', output)
        q.refresh_from_db()
        self.assertEqual(q.question_text, 'Edited by an editor')
        self.assertEqual(Question.objects.filter(exam_type='nursing').count(), 3)


def _bulk(bank, subjects, per_subject):
    created = []
    for s_index in range(subjects):
        subject = Subject.objects.create(name=f'{bank} subject {s_index}', code=f'{bank[:3].upper()}{s_index}',
                                         exam_type=bank)
        Question.objects.bulk_create([Question(
            exam_type=bank, exam_source={'nursing': 'Nursing', 'bcbr': 'BCBR', 'cms': 'UPSC CMS',
                                         'neet_pg': 'NEET PG'}[bank],
            question_text=f'{bank} {s_index} {i}', option_a='a', option_b='b', option_c='c', option_d='d',
            correct_answer='A', year=0 if bank in ('nursing', 'bcbr') else 2024, subject=subject,
        ) for i in range(per_subject)])
        created.append(subject)
    return created


class CreatePracticeSetsTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        _bulk('neet_pg', 4, 20)   # 80 >= 60
        _bulk('cms', 2, 25)       # 50 >= 40
        _bulk('nursing', 4, 60)   # 240 >= 200 (two sets of 100)
        _bulk('bcbr', 2, 10)      # 20 < 50: the BCBR set is skipped

    def run_command(self, *args):
        out = io.StringIO()
        call_command('create_practice_sets', *args, stdout=out)
        return out.getvalue()

    def test_sets_are_created_once_spread_over_subjects_without_repeats(self):
        self.assertIn('would create', self.run_command())
        self.assertFalse(Test.objects.exists())
        output = self.run_command('--apply')
        self.assertIn('skipped (bank too small: bcbr has 20 of 50)', output)
        rajasthan = Test.objects.get(exam_type='state_mo')
        self.assertEqual((rajasthan.num_questions, rajasthan.time_limit_minutes, rajasthan.negative_marking,
                          rajasthan.is_published, rajasthan.created_by), (100, 120, False, True, None))
        self.assertIn('not the official pattern', rajasthan.description)
        self.assertEqual(rajasthan.questions.filter(exam_type='neet_pg').count(), 60)
        self.assertEqual(rajasthan.questions.filter(exam_type='cms').count(), 40)
        # Round-robin: the 60 NEET PG questions come 15 from each of the 4 subjects.
        per_subject = {}
        for subject_id in rajasthan.questions.filter(exam_type='neet_pg').values_list('subject_id', flat=True):
            per_subject[subject_id] = per_subject.get(subject_id, 0) + 1
        self.assertEqual(sorted(per_subject.values()), [15, 15, 15, 15])
        first, second = Test.objects.filter(exam_type='nursing').order_by('title')
        self.assertEqual((first.num_questions, second.num_questions), (100, 100))
        overlap = set(first.questions.values_list('id', flat=True)) & set(second.questions.values_list('id', flat=True))
        self.assertEqual(overlap, set())
        self.assertFalse(Test.objects.filter(exam_type='bcbr').exists())
        # Created once: a second run changes nothing.
        self.assertNotIn('created (', self.run_command('--apply'))
        self.assertEqual(Test.objects.count(), 3)
