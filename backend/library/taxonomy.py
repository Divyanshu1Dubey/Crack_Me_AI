"""The library's subjects (the 19 MBBS subjects of the /mbbs hubs, frontend lib/audienceHubs.ts, plus nursing and
research methods) and which exams each one serves (questions/exam_catalog.py keys).

classify() reads a record's title, keywords and source subject terms and returns at most three subjects, the
strongest first; a subject the import asked for (the query's subject) always comes first. Relevance beats quantity:
words that mean too many things ("children", "drug", "eye") are only used inside phrases.
"""
from __future__ import annotations

import re

_MBBS_EXAMS = ('neet_pg', 'ini_cet', 'fmge', 'mbbs', 'state_mo', 'usmle')
_CMS = ('cms',)

# slug: (name, exams, keyword stems: a trailing * matches any ending)
SUBJECTS: dict[str, tuple[str, tuple[str, ...], tuple[str, ...]]] = {
    'anatomy': ('Anatomy', _MBBS_EXAMS, ('anatom*', 'embryolog*', 'histolog*', 'neuroanatom*', 'osteolog*')),
    'physiology': ('Physiology', _MBBS_EXAMS, ('physiolog*',)),
    'biochemistry': ('Biochemistry', _MBBS_EXAMS, (
        'biochem*', 'metabolic pathway*', 'enzymolog*', 'molecular biology', 'clinical chemistry', 'medical genetics')),
    'pathology': ('Pathology', _MBBS_EXAMS, (
        'patholog*', 'histopatholog*', 'haematolog*', 'hematolog*', 'cytolog*', 'neoplas*', 'oncolog*',
        'carcinogenesis', 'tumour biology', 'tumor biology')),
    'microbiology': ('Microbiology', _MBBS_EXAMS, (
        'microbiolog*', 'bacteriolog*', 'virolog*', 'mycolog*', 'parasitolog*', 'immunolog*',
        'antimicrobial resistance', 'infection control')),
    'pharmacology': ('Pharmacology', _MBBS_EXAMS, (
        'pharmacolog*', 'pharmacokinetic*', 'pharmacodynamic*', 'pharmacotherap*', 'adverse drug reaction*',
        'rational use of medicines', 'essential medicines', 'antibiotic stewardship')),
    'forensic-medicine': ('Forensic Medicine & Toxicology', _MBBS_EXAMS, (
        'forensic*', 'toxicolog*', 'poisoning*', 'medico-legal', 'medicolegal', 'autops*', 'medical jurisprudence')),
    'general-medicine': ('General Medicine', _MBBS_EXAMS + _CMS, (
        'internal medicine', 'cardiolog*', 'diabet*', 'hypertension', 'nephrolog*', 'chronic kidney disease',
        'gastroenterolog*', 'hepatolog*', 'endocrinolog*', 'neurolog*', 'pulmonolog*', 'asthma', 'tuberculosis',
        'malaria', 'heart failure', 'stroke', 'anaemia', 'anemia', 'sepsis', 'rheumatolog*', 'geriatric*',
        'infectious disease*', 'contagious disease*', 'clinical medicine', 'cardiovascular',
        'hypertensive', 'coronary', 'arrhythmia*', 'internal diseases')),
    'general-surgery': ('General Surgery', _MBBS_EXAMS + _CMS, (
        'surgery', 'surgical', 'trauma care', 'traumatic injur*', 'laparoscop*', 'wound healing', 'wound care',
        'burn injur*', 'hernia*', 'appendicitis', 'urolog*', 'surgical oncology', 'transplant surgery',
        'colorectal surgery')),
    'obstetrics-gynaecology': ('Obstetrics & Gynaecology', _MBBS_EXAMS + _CMS, (
        'obstetric*', 'gynaecolog*', 'gynecolog*', 'pregnan*', 'maternal health', 'antenatal', 'prenatal care',
        'postpartum', 'contracepti*', 'family planning', 'reproductive health', 'menstrua*', 'infertilit*',
        'pre-eclampsia', 'preeclampsia', 'caesarean', 'cesarean')),
    'paediatrics': ('Paediatrics', _MBBS_EXAMS + _CMS, (
        'paediatric*', 'pediatric*', 'child health', 'neonat*', 'newborn*', 'infant*', 'childhood',
        'adolescent health')),
    'community-medicine': ('Community Medicine (PSM)', _MBBS_EXAMS + _CMS, (
        'public health', 'epidemiolog*', 'community health', 'community medicine', 'preventive medicine',
        'social medicine', 'vaccin*', 'immunization', 'immunisation', 'health policy', 'health system*',
        'global health', 'primary health care', 'sanitation', 'nutrition', 'occupational health',
        'environmental health', 'health promotion', 'disease surveillance', 'tobacco control', 'disease control')),
    'ent': ('ENT (otorhinolaryngology)', _MBBS_EXAMS + _CMS, (
        'otolaryngolog*', 'otorhinolaryngolog*', 'ear, nose and throat', 'head and neck', 'audiolog*',
        'hearing loss', 'rhinolog*', 'laryngolog*', 'otitis', 'sinusitis')),
    'ophthalmology': ('Ophthalmology', _MBBS_EXAMS + _CMS, (
        'ophthalmolog*', 'ocular', 'eye disease*', 'eye care', 'retina*', 'glaucoma', 'cataract*',
        'visual impairment', 'blindness', 'myopia', 'uveitis')),
    'orthopaedics': ('Orthopaedics', _MBBS_EXAMS + _CMS, (
        'orthopaedic*', 'orthopedic*', 'fracture*', 'musculoskeletal', 'osteoporosis', 'osteoarthritis',
        'spinal injur*', 'bone health')),
    'dermatology': ('Dermatology', _MBBS_EXAMS + _CMS, (
        'dermatolog*', 'skin disease*', 'dermatitis', 'psoriasis', 'eczema', 'acne', 'leprosy', 'cutaneous')),
    'psychiatry': ('Psychiatry', _MBBS_EXAMS + _CMS, (
        'psychiatr*', 'mental health', 'mental disorder*', 'mental illness*', 'depressi*', 'anxiety',
        'schizophreni*', 'bipolar', 'substance use', 'addiction', 'suicid*', 'dementia')),
    'anaesthesia': ('Anaesthesiology', _MBBS_EXAMS, (
        'anaesthes*', 'anesthes*', 'analgesi*', 'pain management', 'airway management', 'sedation',
        'perioperative', 'intensive care')),
    'radiodiagnosis': ('Radiodiagnosis', _MBBS_EXAMS, (
        'radiolog*', 'diagnostic imaging', 'medical imaging', 'ultrasound', 'ultrasonograph*',
        'computed tomography', 'magnetic resonance', 'radiograph*')),
    'nursing': ('Nursing', ('nursing',), ('nursing', 'nurse', 'nurses', 'midwife', 'midwives', 'midwifery')),
    'research-methods': ('Research Methods & Biostatistics', ('bcbr',), (
        # Papers ABOUT method, not papers that use one ("a systematic review of X" is about X).
        'research method*', 'research methodology', 'biostatistic*', 'medical statistics', 'statistical method*',
        'trial design*', 'clinical trial design', 'good clinical practice', 'critical appraisal',
        'evidence-based medicine', 'reporting guideline*', 'research ethics', 'bioethic*', 'informed consent',
        'study design*', 'sample size', 'scientific writing', 'systematic review method*', 'meta-analysis method*')),
}

SUBJECT_SLUGS = tuple(SUBJECTS)
# Ties go to the specialty ("neonatal sepsis" is paediatrics before medicine): the broad subjects come last.
_BROAD = ('general-surgery', 'general-medicine', 'community-medicine')
_TIE_ORDER = tuple(s for s in SUBJECT_SLUGS if s not in _BROAD) + _BROAD


def _pattern(stems: tuple[str, ...]) -> re.Pattern:
    parts = []
    for stem in stems:
        if stem.endswith('*'):
            parts.append(re.escape(stem[:-1]) + r'\w*')
        else:
            parts.append(re.escape(stem))
    return re.compile(r'(?<!\w)(?:' + '|'.join(parts) + r')(?!\w)', re.I)


_PATTERNS = {slug: _pattern(stems) for slug, (_, _, stems) in SUBJECTS.items()}


def classify(*texts: str, hint: str | None = None, limit: int = 3) -> list[str]:
    """Up to `limit` subject slugs, strongest first; `hint` (the subject an import asked for) leads."""
    blob = ' \n '.join(t for t in texts if t)
    scores = {slug: len(pattern.findall(blob)) for slug, pattern in _PATTERNS.items()}
    ranked = [slug for slug, n in sorted(scores.items(), key=lambda kv: (-kv[1], _TIE_ORDER.index(kv[0]))) if n]
    # The subject an import asked for leads only when the record really is about it (or nothing else matched):
    # a query word can match an unrelated title.
    if hint in SUBJECTS and (hint in ranked or not ranked):
        ranked = [hint] + [s for s in ranked if s != hint]
    return ranked[:limit]


def exams_for(subjects: list[str]) -> list[str]:
    """Exam keys the subjects serve, in a stable order."""
    order = ('cms', 'neet_pg', 'ini_cet', 'fmge', 'mbbs', 'state_mo', 'nursing', 'bcbr', 'usmle')
    found = {exam for slug in subjects for exam in SUBJECTS.get(slug, ('', ()))[1]}
    return [e for e in order if e in found]


def to_tags(values) -> str:
    """',a,b,' for an exact-match contains filter that works on SQLite and PostgreSQL."""
    values = [v for v in dict.fromkeys(values or []) if v]
    return f",{','.join(values)}," if values else ''


def from_tags(tags: str) -> list[str]:
    return [v for v in (tags or '').split(',') if v]
