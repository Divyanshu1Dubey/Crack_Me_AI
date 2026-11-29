"""Load the bundled study notes (fixtures/study_notes/*.json) as UNPUBLISHED topic-note drafts.

The notes are original revision notes written by AI (each writer re-read its notes as an examiner); a doctor must
review each one in /admin/notes and publish it there. This command never publishes a note, never touches a published note or one an
editor has changed, and only refreshes an untouched draft when its bundled text changed. Idempotent; dry run unless
--apply.

    python manage.py load_study_notes            # what would change
    python manage.py load_study_notes --apply
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from questions.models import Subject, TopicNote

SEED_DIR = Path(settings.BASE_DIR) / 'fixtures' / 'study_notes'
BUILDER_VERSION = 'study-notes-v1'
EXAM_TYPES = {'all', 'nursing', 'bcbr'}
ALLOWED_EXAMS = {'cms', 'neet_pg', 'ini_cet', 'fmge', 'mbbs', 'state_mo', 'usmle', 'nursing', 'bcbr'}

# Question-bank subject names that a library subject slug may be stored under (Subject.name is unique).
SUBJECT_NAMES = {
    'general-medicine': ['General Medicine', 'Medicine'],
    'general-surgery': ['General Surgery', 'Surgery'],
    'obstetrics-gynaecology': ['Obstetrics & Gynaecology', 'Obstetrics and Gynaecology', 'Obstetrics & Gynecology',
                               'Obstetrics and Gynecology', 'OBG', 'Gynaecology & Obstetrics'],
    'paediatrics': ['Paediatrics', 'Pediatrics'],
    'community-medicine': ['Community Medicine', 'Preventive & Social Medicine', 'Preventive and Social Medicine',
                           'Community Medicine (PSM)', 'PSM', 'Social and Preventive Medicine'],
    'forensic-medicine': ['Forensic Medicine', 'Forensic Medicine & Toxicology', 'Forensic Medicine and Toxicology'],
    'ent': ['ENT', 'Otorhinolaryngology', 'ENT (Otorhinolaryngology)'],
    'anaesthesia': ['Anaesthesia', 'Anaesthesiology', 'Anesthesia', 'Anesthesiology'],
    'radiodiagnosis': ['Radiodiagnosis', 'Radiology'],
    'research-methods': ['Research Methods & Biostatistics', 'Research Methodology', 'Biostatistics'],
}


def fingerprint(key: str) -> str:
    return 'study:' + hashlib.sha256(key.encode('utf-8')).hexdigest()[:40]


def content_sha(text: str) -> str:
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def find_subject(slug: str, name: str):
    names = [name] + SUBJECT_NAMES.get(slug, [])
    for candidate in names:
        found = Subject.objects.filter(name__iexact=candidate).first()
        if found:
            return found
    return None


def problems(note: dict) -> list[str]:
    issues = []
    for field in ('key', 'title', 'content', 'summary'):
        if not str(note.get(field) or '').strip():
            issues.append(f'no {field}')
    words = len(str(note.get('content') or '').split())
    if words < 300:
        issues.append(f'content too short ({words} words)')
    bad = [e for e in note.get('exams') or [] if e not in ALLOWED_EXAMS]
    if bad:
        issues.append(f'unknown exams {bad}')
    return issues


class Command(BaseCommand):
    help = 'Load the bundled AI-written study notes as unpublished drafts for review (dry run unless --apply).'

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true', help='Write the drafts (default: report only).')

    def handle(self, *args, **options):
        apply = options['apply']
        if not SEED_DIR.is_dir():
            self.stdout.write('No study notes bundled.')
            return
        totals = {'created': 0, 'refreshed': 0, 'unchanged': 0, 'kept_editor': 0, 'invalid': 0}
        seen_keys: set[str] = set()
        for path in sorted(SEED_DIR.glob('*.json')):
            try:
                data = json.loads(path.read_text(encoding='utf-8'))
            except (OSError, ValueError) as exc:
                raise CommandError(f'{path.name}: not valid JSON ({exc})') from exc
            exam_type = data.get('exam_type') or 'all'
            if exam_type not in EXAM_TYPES:
                raise CommandError(f'{path.name}: exam_type {exam_type!r} is not one of {sorted(EXAM_TYPES)}')
            subject = find_subject(str(data.get('subject_slug') or ''), str(data.get('subject_name') or ''))
            for note in data.get('notes') or []:
                key = str(note.get('key') or '').strip()
                issues = problems(note)
                if key in seen_keys:
                    issues.append('duplicate key')
                if issues:
                    totals['invalid'] += 1
                    self.stdout.write(self.style.WARNING(f'{path.name}: {key or "?"}: {", ".join(issues)}'))
                    continue
                seen_keys.add(key)
                outcome = self._load(note, key, exam_type, subject, data, apply)
                totals[outcome] += 1
        verb = 'Loaded' if apply else 'Would load'
        self.stdout.write(self.style.SUCCESS(
            f"{verb} study notes: {totals['created']} new drafts, {totals['refreshed']} refreshed drafts, "
            f"{totals['unchanged']} unchanged, {totals['kept_editor']} kept as the editor left them, "
            f"{totals['invalid']} invalid. Nothing is published: review and publish in /admin/notes."))

    def _load(self, note, key, exam_type, subject, data, apply) -> str:
        content = str(note['content']).strip()
        title = str(note['title']).strip()[:300]
        structured = {
            'loaded_title': title,
            'source': 'study_notes',
            'key': key,
            'topic': str(note.get('topic') or '')[:200],
            'summary': str(note['summary'])[:300],
            'exams': [e for e in note.get('exams') or [] if e in ALLOWED_EXAMS],
            'further_reading': [
                {'title': str(r.get('title') or '')[:300], 'url': str(r.get('url') or '')[:500]}
                for r in (note.get('further_reading') or [])[:5] if isinstance(r, dict) and r.get('title')
            ],
            'written_by': 'AI draft, self-checked by the AI writer; needs review by a doctor before publishing',
            'subject_slug': str(data.get('subject_slug') or ''),
            'content_sha': content_sha(content),
        }
        fields = {
            'title': title,
            'content': content,
            'content_preview': structured['summary'][:320],
            'structured': structured,
            'generation_method': 'llm',
            'builder_version': BUILDER_VERSION,
            'ai_generated': True,
            'subject': subject,
            'exam_type': exam_type,
            'is_combined': exam_type == 'all',
        }
        existing = TopicNote.objects.filter(source_fingerprint=fingerprint(key)).first()
        if existing is None:
            if apply:
                TopicNote.objects.create(source_fingerprint=fingerprint(key), built_at=timezone.now(),
                                         is_published=False, is_active=True, **fields)
            return 'created'
        loaded = existing.structured or {}
        loaded_sha = loaded.get('content_sha')
        # An editor's change (text or title) or a publication ends the bundle's say over the note.
        untouched = (not existing.is_published and loaded_sha == content_sha(existing.content or '')
                     and existing.title == loaded.get('loaded_title'))
        if not untouched:
            return 'kept_editor'
        if loaded_sha == structured['content_sha'] and existing.title == fields['title']:
            return 'unchanged'
        if apply:
            with transaction.atomic():
                for name, value in fields.items():
                    setattr(existing, name, value)
                existing.built_at = timezone.now()
                existing.save()
        return 'refreshed'
