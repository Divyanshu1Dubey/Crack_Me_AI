"""Load the original question banks (backend/fixtures/original/<bank>/*.json) into the database.

Each file is one subject of one bank (``nursing``, ``bcbr``): questions written for the platform and checked one by
one by an independent checker (backend/fixtures/original/README.md). Only questions marked ``"verified": true`` are
loaded, as ``recall_status='original'`` with no exam year (``year=0``) and an AI-origin explanation
(``questions.editorial.save_explanation``), so the site never presents them as past papers or as human-reviewed.

A verified question that repeats another one (``"duplicate_of": "<id>"``, set when the banks are compared) is
skipped, so a practice test never serves both twins.

Idempotent and non-destructive: a question is identified by its stable id (``Question.source =
"original:<bank>:<id>"``). An existing one is never changed (an editor may have edited it in the admin), and nothing
is deleted. Dry run by default; ``--apply`` writes (release.sh runs it with --apply).

    python manage.py load_original_bank                 # what would be loaded
    python manage.py load_original_bank --apply         # load every bank
    python manage.py load_original_bank --bank nursing --apply
"""
from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from questions.editorial import save_explanation
from questions.models import Question, Subject, Topic

ORIGINAL_DIR = Path(settings.BASE_DIR) / 'fixtures' / 'original'
# Question.exam_source of each bank (frontend lib/examCatalog.ts BANK_SOURCE).
BANK_SOURCE = {'nursing': 'Nursing', 'bcbr': 'BCBR'}
ID_RE = re.compile(r'^[A-Z]{2,4}-[A-Z]{2,4}-\d{3}$')
LETTERS = ('A', 'B', 'C', 'D')
DIFFICULTIES = {'easy', 'medium', 'hard'}


def source_id(bank: str, qid: str) -> str:
    return f'original:{bank}:{qid}'


def text_hash(text: str) -> str:
    """sha256 of the normalised stem (Question.recall_text_hash)."""
    return hashlib.sha256(' '.join((text or '').lower().split()).encode('utf-8')).hexdigest()


def problems(item: dict, subject_code: str) -> list[str]:
    """Why a question cannot be loaded (empty when it can)."""
    found = []
    qid = item.get('id', '')
    if not isinstance(qid, str) or not ID_RE.match(qid) or not qid.startswith(subject_code + '-'):
        found.append(f'bad id {qid!r}')
    if not str(item.get('question', '')).strip():
        found.append('empty question')
    options = item.get('options') or {}
    if not isinstance(options, dict) or any(not str(options.get(k, '')).strip() for k in LETTERS):
        found.append('options A-D missing')
    elif len({' '.join(str(options[k]).lower().split()) for k in LETTERS}) < 4:
        found.append('duplicate options')
    if item.get('answer') not in LETTERS:
        found.append(f'answer {item.get("answer")!r} not in A-D')
    if not str(item.get('explanation', '')).strip():
        found.append('empty explanation')
    if item.get('difficulty') not in DIFFICULTIES:
        found.append(f'difficulty {item.get("difficulty")!r}')
    return found


def read_bank_files(bank: str) -> list[tuple[Path, dict]]:
    folder = ORIGINAL_DIR / bank
    if not folder.is_dir():
        return []
    files = []
    for path in sorted(folder.glob('*.json')):
        with path.open(encoding='utf-8') as fh:
            data = json.load(fh)
        if data.get('bank') != bank:
            raise CommandError(f'{path.name}: "bank" is {data.get("bank")!r}, expected {bank!r}')
        files.append((path, data))
    return files

def reference_fields(reference):
    """The reference as students see it and in full. ``book_name`` (a 200-character column, shown on the question)
    takes as many whole sources as fit (sources are separated by "; "); only a single source longer than that is cut
    at a word, with an ellipsis. ``textbook_references`` keeps every source, ``[{"book": ...}]``."""
    parts = [part.strip() for part in reference.split('; ') if part.strip()]
    book = ''
    for part in parts:
        candidate = f'{book}; {part}' if book else part
        if len(candidate) > 200:
            break
        book = candidate
    if parts and not book:
        cut = parts[0][:199]
        book = (cut.rsplit(' ', 1)[0] if ' ' in cut else cut).rstrip(' ,;:') + '\u2026'
    return book, [{'book': part} for part in parts]


class Command(BaseCommand):
    help = 'Load the original nursing and BCBR question banks (verified questions only; never changes existing rows).'

    def add_arguments(self, parser):
        parser.add_argument('--bank', choices=sorted(BANK_SOURCE), help='Only this bank (default: every bank).')
        parser.add_argument('--apply', action='store_true', help='Write to the database (default: dry run).')

    def handle(self, *args, **options):
        banks = [options['bank']] if options['bank'] else sorted(BANK_SOURCE)
        apply = options['apply']
        totals = {'created': 0, 'existing': 0, 'unverified': 0, 'duplicate': 0, 'invalid': 0}
        for bank in banks:
            for path, data in read_bank_files(bank):
                counts = self.load_file(bank, path, data, apply=apply)
                for key in totals:
                    totals[key] += counts[key]
                self.stdout.write(f'{bank} {path.name}: ' + ', '.join(f'{k} {v}' for k, v in counts.items()))
        mode = 'loaded' if apply else 'would load (dry run; --apply writes)'
        self.stdout.write(self.style.SUCCESS(
            f'Original banks {mode}: {totals["created"]} new questions; {totals["existing"]} already present, '
            f'{totals["unverified"]} not verified, {totals["duplicate"]} duplicates, {totals["invalid"]} invalid '
            '(skipped).'))

    def load_file(self, bank: str, path: Path, data: dict, *, apply: bool) -> dict:
        counts = {'created': 0, 'existing': 0, 'unverified': 0, 'duplicate': 0, 'invalid': 0}
        spec = data.get('subject') or {}
        code, name = str(spec.get('code', '')).strip(), str(spec.get('name', '')).strip()
        if not code or not name or len(code) > 10:
            raise CommandError(f'{path.name}: subject needs a code (max 10 characters) and a name')
        items = data.get('questions') or []
        ready = []
        for item in items:
            if item.get('verified') is not True:
                counts['unverified'] += 1
                continue
            if item.get('duplicate_of'):
                counts['duplicate'] += 1
                continue
            if problems(item, code):
                counts['invalid'] += 1
                self.stderr.write(f'  {path.name} {item.get("id")}: ' + '; '.join(problems(item, code)))
                continue
            ready.append(item)
        existing = set(Question.objects.filter(source__in=[source_id(bank, i['id']) for i in ready])
                       .values_list('source', flat=True))
        new = [i for i in ready if source_id(bank, i['id']) not in existing]
        counts['existing'] = len(ready) - len(new)
        counts['created'] = len(new)
        if not apply or not new:
            return counts
        with transaction.atomic():
            subject = Subject.objects.filter(code=code).first()
            if subject is None:
                if Subject.objects.filter(name=name).exists():
                    raise CommandError(f'{path.name}: a subject named {name!r} already exists with another code')
                subject = Subject.objects.create(
                    name=name, code=code, exam_type=bank, paper=1,
                    description=f'Original {BANK_SOURCE[bank]} practice questions written for CrackCMS.')
            elif subject.exam_type != bank:
                raise CommandError(f'{path.name}: subject {code} belongs to the {subject.exam_type!r} bank')
            topics: dict[str, Topic] = {}
            for item in new:
                topic_name = str(item.get('topic') or '').strip()[:200]
                topic = None
                if topic_name:
                    topic = topics.get(topic_name)
                    if topic is None:
                        topic, _ = Topic.objects.get_or_create(subject=subject, name=topic_name)
                        topics[topic_name] = topic
                options_ = item['options']
                book_name, references = reference_fields(str(item.get('reference') or ''))
                question = Question.objects.create(
                    exam_type=bank,
                    exam_source=BANK_SOURCE[bank],
                    question_text=item['question'].strip(),
                    option_a=str(options_['A']).strip(),
                    option_b=str(options_['B']).strip(),
                    option_c=str(options_['C']).strip(),
                    option_d=str(options_['D']).strip(),
                    correct_answer=item['answer'],
                    year=0,
                    paper=0,
                    subject=subject,
                    topic=topic,
                    difficulty=item['difficulty'],
                    concept_tags=[topic_name] if topic_name else [],
                    book_name=book_name,
                    textbook_references=references,
                    source=source_id(bank, item['id']),
                    recall_status='original',
                    recall_text_hash=text_hash(item['question']),
                    is_active=True,
                )
                # AI-drafted, independently AI-checked: labelled as AI-origin, never as human-reviewed.
                save_explanation(question, {'explanation': item['explanation'].strip()})
        return counts
