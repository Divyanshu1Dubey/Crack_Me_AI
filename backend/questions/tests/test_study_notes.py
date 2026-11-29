"""load_study_notes: the bundled AI-written notes become unpublished drafts, never published or overwritten after an
editor touches them, and the PYQ note builder never rebuilds over one."""
import json
import tempfile
from pathlib import Path
from unittest import mock

from django.core.management import call_command
from django.test import TestCase

from questions import notes_builder
from questions.management.commands import load_study_notes as cmd
from questions.models import Subject, TopicNote

WORDS = ' '.join(['word'] * 400)


def bundle(**note):
    base = {'key': 'anatomy-brachial-plexus', 'title': 'Brachial plexus', 'topic': 'Brachial plexus',
            'exams': ['neet_pg', 'fmge'], 'summary': 'Roots, trunks and nerve injuries.',
            'content': f'## Core concepts\n{WORDS}', 'further_reading': [{'title': 'A standard textbook', 'url': ''}]}
    base.update(note)
    return {'subject_slug': 'anatomy', 'subject_name': 'Anatomy', 'exam_type': 'all', 'notes': [base]}


class StudyNotesTests(TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        patcher = mock.patch.object(cmd, 'SEED_DIR', Path(self.tmp.name))
        patcher.start()
        self.addCleanup(patcher.stop)
        self.subject = Subject.objects.create(name='Anatomy', code='ANAT')

    def write(self, data, name='anatomy.json'):
        Path(self.tmp.name, name).write_text(json.dumps(data), encoding='utf-8')

    def test_drafts_are_created_unpublished_and_labelled_ai(self):
        self.write(bundle())
        call_command('load_study_notes')  # dry run
        self.assertFalse(TopicNote.objects.exists())
        call_command('load_study_notes', '--apply')
        note = TopicNote.objects.get()
        self.assertEqual((note.is_published, note.ai_generated, note.generation_method), (False, True, 'llm'))
        self.assertEqual((note.subject, note.exam_type, note.is_combined), (self.subject, 'all', True))
        self.assertTrue(note.source_fingerprint.startswith('study:'))
        self.assertFalse(notes_builder.is_built(note))  # rendered as plain markdown, not as a PYQ-built note
        call_command('load_study_notes', '--apply')
        self.assertEqual(TopicNote.objects.count(), 1)

    def test_an_untouched_draft_is_refreshed_but_an_edited_or_published_one_is_kept(self):
        self.write(bundle())
        call_command('load_study_notes', '--apply')
        self.write(bundle(content=f'## Core concepts (revised)\n{WORDS}'))
        call_command('load_study_notes', '--apply')
        note = TopicNote.objects.get()
        self.assertIn('(revised)', note.content)
        note.content = 'An editor rewrote this. ' + WORDS
        note.save()
        self.write(bundle(content=f'## Third version\n{WORDS}'))
        call_command('load_study_notes', '--apply')
        note.refresh_from_db()
        self.assertTrue(note.content.startswith('An editor rewrote this.'))
        TopicNote.objects.update(is_published=True)
        call_command('load_study_notes', '--apply')
        self.assertTrue(TopicNote.objects.get().is_published)

    def test_invalid_notes_are_reported_and_skipped(self):
        self.write(bundle(content='too short', key='anatomy-short'))
        call_command('load_study_notes', '--apply')
        self.assertFalse(TopicNote.objects.exists())

    def test_the_pyq_builder_never_picks_a_study_draft_as_its_note(self):
        self.write(bundle())
        call_command('load_study_notes', '--apply')
        self.assertIsNone(notes_builder._existing_note('all', True, self.subject.pk, None))
        built = TopicNote.objects.create(title='Built', content='x', subject=self.subject, exam_type='all',
                                         is_combined=True, source_fingerprint='abc123')
        self.assertEqual(notes_builder._existing_note('all', True, self.subject.pk, None), built)
