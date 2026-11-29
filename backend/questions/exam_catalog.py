"""The exams the platform serves: one table for the backend (AI prompts, mock tests, the free showcase, profiles).

A student picks a target exam (``User.target_exam``, a free-text label such as "NEET PG"); ``exam_key`` turns any
label or alias into one of ``EXAM_KEYS``. Each exam says which question bank it practises from: FMGE and MBBS have no
bank of their own, and practise from the NEET PG bank, which covers the same 19 MBBS subjects. The frontend mirrors
this table in ``frontend/src/lib/examCatalog.ts``.

Patterns are the official ones, as checked:
- UPSC CMS: two papers of 120 questions in 120 minutes, one third of the marks off for a wrong answer (UPSC notice;
  the site's verified CMS pattern, frontend/src/lib/examPatterns.ts).
- NEET PG: 180 questions in 210 minutes (PIB release 2293072, 1 August 2026: "rationalised to 180 questions to be
  answered in 210 minutes"); +4 / -1 marking.
- INI-CET: 200 questions in 180 minutes, one third of a mark off for a wrong answer (frontend INI_CET_PATTERN).
- FMGE: 300 questions in two parts of 150, 150 minutes each, no negative marking (frontend FMGE_PATTERN).

State medical-officer exams, nursing-officer exams (AIIMS NORCET, state staff-nurse, CHO) and BCBR have no mock
pattern here: their official patterns were not verified (docs/strategy/crack-cms-8/expansion_exams_and_fields.md),
so they get practice tests, never an "official pattern" mock. The nursing and BCBR banks are original questions
written for the platform (backend/fixtures/original/).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

EXAM_KEYS = ('cms', 'neet_pg', 'ini_cet', 'fmge', 'mbbs', 'state_mo', 'nursing', 'bcbr', 'usmle')
DEFAULT_EXAM = 'cms'


@dataclass(frozen=True)
class MockPattern:
    """A full-length mock in the exam's pattern (one paper or part when the exam has several)."""
    questions: int
    minutes: int
    # Fraction of a question's marks lost for a wrong answer (0 = no negative marking).
    negative_fraction: float
    # How many papers or parts the real exam has (each mock is one of them).
    parts: int = 1
    label: str = ''


@dataclass(frozen=True)
class Exam:
    key: str
    name: str
    # The target_exam label stored on the profile.
    profile_label: str
    # Question.exam_type the exam practises from; None = no bank yet.
    bank: Optional[str]
    # One line for AI prompts: who the student is and what the exam is.
    prompt_context: str
    mock: Optional[MockPattern] = None


EXAMS: dict[str, Exam] = {
    'cms': Exam(
        key='cms', name='UPSC CMS', profile_label='UPSC CMS', bank='cms',
        prompt_context='a UPSC Combined Medical Services (CMS) aspirant: the exam for medical officer posts in central '
                       'government services, two objective papers covering general medicine, paediatrics, surgery, '
                       'obstetrics and gynaecology, and preventive and social medicine',
        mock=MockPattern(questions=120, minutes=120, negative_fraction=1 / 3, parts=2,
                         label='UPSC CMS paper (120 questions, 120 minutes)'),
    ),
    'neet_pg': Exam(
        key='neet_pg', name='NEET PG', profile_label='NEET PG', bank='neet_pg',
        prompt_context='a NEET PG aspirant: the national entrance exam for MD, MS and DNB seats in India, covering all 19 '
                       'MBBS subjects with clinically oriented single-best-answer questions',
        mock=MockPattern(questions=180, minutes=210, negative_fraction=0.25,
                         label='NEET PG full mock (180 questions, 210 minutes)'),
    ),
    'ini_cet': Exam(
        key='ini_cet', name='INI-CET', profile_label='INI-CET', bank='ini_cet',
        prompt_context='an INI-CET aspirant: the entrance exam for postgraduate seats at AIIMS, PGIMER, JIPMER and '
                       'NIMHANS, covering all MBBS subjects with an emphasis on concepts and recent advances',
        mock=MockPattern(questions=200, minutes=180, negative_fraction=1 / 3,
                         label='INI-CET full mock (200 questions, 180 minutes)'),
    ),
    'fmge': Exam(
        key='fmge', name='FMGE', profile_label='FMGE', bank='neet_pg',
        prompt_context='an FMGE candidate: a foreign medical graduate preparing for the screening test for registration '
                       'in India, which covers all 19 MBBS subjects',
        mock=MockPattern(questions=150, minutes=150, negative_fraction=0.0, parts=2,
                         label='FMGE-pattern part (150 questions, 150 minutes)'),
    ),
    'mbbs': Exam(
        key='mbbs', name='MBBS', profile_label='MBBS', bank='neet_pg',
        prompt_context='an MBBS student in India preparing for university (professional) examinations, who needs clear '
                       'concepts, standard textbook facts and answers that also help later with NEET PG',
    ),
    'state_mo': Exam(
        key='state_mo', name='State Medical Officer', profile_label='State Medical Officer', bank='neet_pg',
        prompt_context='a candidate for a state government medical officer recruitment exam in India (for example the '
                       'Rajasthan, Tamil Nadu or Kerala medical officer exams), which test MBBS-level knowledge across '
                       'the clinical and pre-clinical subjects',
    ),
    'nursing': Exam(
        key='nursing', name='Nursing Officer', profile_label='Nursing Officer', bank='nursing',
        prompt_context='a nursing officer aspirant in India (AIIMS NORCET, state staff-nurse and Community Health Officer '
                       'exams, M.Sc Nursing entrances), who needs nursing-focused answers: assessment, nursing care, '
                       'patient safety, Indian national health programmes and the Indian Nursing Council syllabus',
    ),
    'bcbr': Exam(
        key='bcbr', name='BCBR', profile_label='BCBR', bank='bcbr',
        prompt_context='a medical postgraduate in India preparing for the ICMR-NIE Basic Course in Biomedical Research '
                       '(BCBR): research questions, study designs, bias, sampling and sample size, biostatistics, '
                       'research ethics (ICMR guidelines 2017) and scientific writing',
    ),
    'usmle': Exam(
        key='usmle', name='USMLE', profile_label='USMLE', bank=None,
        prompt_context='a USMLE Step 1 or Step 2 CK candidate preparing for the United States licensing exams',
    ),
}

# Lower-case labels and aliases → key (profile labels, URL slugs, exam_source strings).
_ALIASES = {
    'cms': 'cms', 'upsc cms': 'cms', 'upsc-cms': 'cms', 'combined medical services': 'cms', 'medical officer': 'cms',
    'neet_pg': 'neet_pg', 'neet pg': 'neet_pg', 'neet-pg': 'neet_pg', 'neetpg': 'neet_pg',
    'ini_cet': 'ini_cet', 'ini-cet': 'ini_cet', 'inicet': 'ini_cet', 'ini cet': 'ini_cet',
    'fmge': 'fmge', 'mbbs': 'mbbs', 'usmle': 'usmle',
    'state_mo': 'state_mo', 'state medical officer': 'state_mo', 'state mo': 'state_mo', 'state-mo': 'state_mo',
    'nursing': 'nursing', 'nursing officer': 'nursing', 'norcet': 'nursing', 'aiims norcet': 'nursing',
    'staff nurse': 'nursing', 'cho': 'nursing',
    'bcbr': 'bcbr', 'basic course in biomedical research': 'bcbr',
}


def exam_key(value: object, default: Optional[str] = DEFAULT_EXAM) -> Optional[str]:
    """The exam key for a label, slug or key ("NEET PG", "neet-pg", "neet_pg" → "neet_pg"); ``default`` otherwise
    (pass ``default=None`` or ``''`` to detect an unknown value)."""
    if not isinstance(value, str):
        return default
    return _ALIASES.get(value.strip().lower(), default)


def exam_for(value: object, default: str = DEFAULT_EXAM) -> Exam:
    return EXAMS[exam_key(value, default)]


def exam_for_user(user) -> Exam:
    """The exam a signed-in student prepares for (their profile's target_exam); UPSC CMS when unknown."""
    return exam_for(getattr(user, 'target_exam', None))


def bank_for(value: object) -> Optional[str]:
    """The Question.exam_type an exam practises from (FMGE and MBBS use the NEET PG bank; USMLE has none)."""
    return exam_for(value).bank
