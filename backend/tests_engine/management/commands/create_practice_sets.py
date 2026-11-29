"""Published practice sets for the new exam tracks (questions/exam_catalog.py: state_mo, nursing, bcbr).

None of these exams has an official pattern the platform has verified, so each set is a timed practice test,
labelled as such: never "the official pattern". Questions are spread evenly over the subjects of their bank
(round-robin, lowest id first, so the same database gives the same set), scorable only (a valid key, not dropped,
active). A set is created once (by title) and never changed afterwards; a bank too small for a set is skipped and
reported. Dry run by default; --apply writes (release.sh runs it after load_original_bank).

    python manage.py create_practice_sets           # what would be created
    python manage.py create_practice_sets --apply
"""
from __future__ import annotations

from collections import OrderedDict

from django.core.management.base import BaseCommand
from django.db import transaction

from questions.models import Question
from tests_engine.models import Test
from tests_engine.views import SCORABLE_Q, exam_scope_q

# Minutes per question for a practice set without an official pattern.
PACE_MINUTES = 1.2

PRACTICE_SETS = [
    {
        'title': 'Rajasthan Medical Officer 2026: practice set (100 MBBS questions)',
        'exam_type': 'state_mo',
        'sources': [('neet_pg', 60), ('cms', 40)],
        'description': (
            'A practice set for the Rajasthan medical officer exam (reported for 13 December 2026): 100 single-best-'
            'answer questions across the MBBS subjects, from the NEET PG and UPSC CMS banks, timed at 1.2 minutes a '
            'question, with no negative marking. It is not the official pattern: check the official notice for the '
            'number of questions, the time and the marking.'),
    },
    {
        'title': 'Nursing officer practice test 1 (100 questions)',
        'exam_type': 'nursing',
        'sources': [('nursing', 100)],
        'description': (
            'Original practice questions across the 12 nursing subjects, timed at 1.2 minutes a question, with no '
            'negative marking. For NORCET, state staff-nurse, CHO and M.Sc Nursing practice; not the official '
            'pattern of any exam.'),
    },
    {
        'title': 'Nursing officer practice test 2 (100 questions)',
        'exam_type': 'nursing',
        'sources': [('nursing', 100)],
        'description': (
            'A second set of original practice questions (none repeated from test 1), timed at 1.2 minutes a question, '
            'with no negative marking. Not the official pattern of any exam.'),
    },
    {
        'title': 'BCBR practice final (50 questions)',
        'exam_type': 'bcbr',
        'sources': [('bcbr', 50)],
        'description': (
            'Original practice questions across the BCBR modules, timed at 1.2 minutes a question. The official final '
            'exam is proctored by ICMR-NIE on NPTEL; its number of questions and duration are on the course page. '
            'This is practice, not the official format.'),
    },
]


def pick_round_robin(bank: str, count: int, exclude: set[int]) -> list[int]:
    """``count`` scorable question ids of ``bank``, one subject at a time in turn, lowest id first."""
    rows = (Question.objects.filter(exam_scope_q(bank), SCORABLE_Q, is_active=True)
            .exclude(id__in=exclude).order_by('subject_id', 'id').values_list('subject_id', 'id'))
    by_subject: OrderedDict[int, list[int]] = OrderedDict()
    for subject_id, qid in rows:
        by_subject.setdefault(subject_id, []).append(qid)
    queues = list(by_subject.values())
    picked: list[int] = []
    while len(picked) < count and any(queues):
        for queue in queues:
            if queue and len(picked) < count:
                picked.append(queue.pop(0))
    return picked


class Command(BaseCommand):
    help = 'Create the published practice sets of the state MO, nursing and BCBR tracks (each once).'

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true', help='Write to the database (default: dry run).')

    def handle(self, *args, **options):
        apply = options['apply']
        used: dict[str, set[int]] = {}
        for spec in PRACTICE_SETS:
            existing = Test.objects.filter(title=spec['title'], created_by__isnull=True).first()
            exam_used = used.setdefault(spec['exam_type'], set())
            if existing is not None:
                exam_used.update(existing.questions.values_list('id', flat=True))
                self.stdout.write(f'exists: {spec["title"]}')
                continue
            ids: list[int] = []
            short = []
            for bank, count in spec['sources']:
                got = pick_round_robin(bank, count, exam_used | set(ids))
                if len(got) < count:
                    short.append(f'{bank} has {len(got)} of {count}')
                ids.extend(got)
            if short:
                self.stdout.write(f'skipped (bank too small: {"; ".join(short)}): {spec["title"]}')
                continue
            exam_used.update(ids)
            if not apply:
                self.stdout.write(f'would create ({len(ids)} questions): {spec["title"]}')
                continue
            with transaction.atomic():
                test = Test.objects.create(
                    title=spec['title'], exam_type=spec['exam_type'], test_type='mixed',
                    description=spec['description'], num_questions=len(ids),
                    time_limit_minutes=max(10, round(len(ids) * PACE_MINUTES)),
                    negative_marking=False, negative_mark_value=0.0, is_published=True,
                )
                test.questions.set(ids)
            self.stdout.write(self.style.SUCCESS(f'created ({len(ids)} questions): {spec["title"]}'))
