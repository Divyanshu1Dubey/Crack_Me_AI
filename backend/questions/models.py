import hashlib
import re
import uuid
from django.db import models
from django.db.models import Q
from django.conf import settings


# ---------------------------------------------------------------------------
# Canonical stem normalization for the RemovedQuestion tombstone hashtable.
#
# This is the *same* lowercase + noise-strip + whitespace-collapse pipeline
# that recall importers use (`importers/neetpg/deduplicator.normalise` and
# `importers/inicet/deduplicator.normalise`). It MUST stay in sync — if the
# admin endpoint computes a hash with a different normalization, then
# `import_neet_pg` / `importers/*/db_writer.py` will hash the same stem
# differently and the tombstone won't match, silently re-creating an
# admin-removed question on the next deploy.
#
# Implemented locally (not imported from importers/*) to avoid a circular
# import: `importers/neetpg/deduplicator.py` instantiates the ParsedQuestion
# dataclass that lives inside the importers package, so importing it from
# models.py would create a dependency cycle the other way around. The
# two regex objects must remain byte-identical.
# ---------------------------------------------------------------------------
from django.urls import reverse
from django.utils import timezone
from django.conf import settings

_STEM_NORMALISE_RE = re.compile(r"\s+")
_STEM_NOISE_RE = re.compile(
    r"\[(?:image|fig|figure)[^\]]*\]|\b(?:q|question|ans|answer|exp|explanation)\s*[:\-\.]?\s*",
    re.IGNORECASE,
)


def normalise_stem(text: str) -> str:
    """Canonical stem normalization for tombstone hashing."""
    text = (text or "").lower()
    text = _STEM_NOISE_RE.sub(" ", text)
    text = _STEM_NORMALISE_RE.sub(" ", text)
    return text.strip()


def compute_stem_hash(text: str) -> str:
    """SHA-256 of the canonical-normalized stem."""
    import hashlib
    text = normalise_stem(text)
    return hashlib.sha256(text.encode()).hexdigest()
    return hashlib.sha256(normalise_stem(text).encode("utf-8")).hexdigest()


class ExamTrack(models.Model):
    """
    Core Exam Track model (e.g. UPSC CMS, NEET PG, USMLE, FMGE).
    Drives theme context, eligibility, and job filtering across the platform.
    """
    name = models.CharField(max_length=100, unique=True, help_text="e.g. UPSC CMS")
    code = models.CharField(max_length=20, unique=True, help_text="e.g. cms, neet_pg")
    conducting_body = models.CharField(max_length=100, blank=True)
    notification_date = models.DateField(null=True, blank=True)
    application_start = models.DateField(null=True, blank=True)
    application_end = models.DateField(null=True, blank=True)
    exam_date = models.DateField(null=True, blank=True)
    admit_card_date = models.DateField(null=True, blank=True)
    result_date = models.DateField(null=True, blank=True)
    vacancies = models.CharField(max_length=100, blank=True)
    exam_pattern_summary = models.TextField(blank=True)
    eligibility_summary = models.TextField(blank=True)
    source_url = models.URLField(max_length=500, blank=True)
    last_verified_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        ordering = ['id']

    def __str__(self):
        return self.name


class Subject(models.Model):
    """Medical subjects like Medicine, Surgery, PSM, OBG, Pediatrics."""
    EXAM_CHOICES = [
        ('cms', 'UPSC CMS'),
        ('neet_pg', 'NEET PG'),
        ('ini_cet', 'INI-CET'),
        ('usmle', 'USMLE'),
        ('fmge', 'FMGE'),
        # Original banks written for the platform (backend/fixtures/original/).
        ('nursing', 'Nursing'),
        ('bcbr', 'BCBR'),
    ]

    name = models.CharField(max_length=100, unique=True)
    code = models.CharField(max_length=10, unique=True)
    exam_type = models.CharField(max_length=20, choices=EXAM_CHOICES, default='cms', help_text='Target exam for this subject')
    exam_track = models.ForeignKey(ExamTrack, on_delete=models.SET_NULL, null=True, blank=True, related_name='subjects')
    paper = models.IntegerField(
        choices=[(1, 'Paper 1'), (2, 'Paper 2')],
        default=1,
        help_text='CMS Paper number'
    )
    description = models.TextField(blank=True)
    icon = models.CharField(max_length=50, blank=True, help_text='Icon name for UI')
    color = models.CharField(max_length=7, blank=True, help_text='Hex color code')

    class Meta:
        ordering = ['paper', 'name']

    def __str__(self):
        return f"{self.name} (Paper {self.paper})"


class Topic(models.Model):
    """Topics within a subject, e.g., Nephrology under Medicine."""
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='topics')
    exam_track = models.ForeignKey(ExamTrack, on_delete=models.SET_NULL, null=True, blank=True, related_name='topics')
    name = models.CharField(max_length=200)
    parent = models.ForeignKey('self', null=True, blank=True, on_delete=models.CASCADE, related_name='subtopics')
    importance = models.IntegerField(
        default=5,
        help_text='1-10 importance for CMS exam'
    )
    description = models.TextField(blank=True)

    class Meta:
        ordering = ['subject', 'name']
        unique_together = ['subject', 'name']

    def __str__(self):
        return f"{self.subject.code} → {self.name}"


class Question(models.Model):
    """Previous year question with full metadata."""
    DIFFICULTY_CHOICES = [
        ('easy', 'Easy'),
        ('medium', 'Medium'),
        ('hard', 'Hard'),
    ]
    EXAM_CHOICES = [
        ('cms', 'UPSC CMS'),
        ('neet_pg', 'NEET PG'),
        ('ini_cet', 'INI-CET'),
        ('usmle', 'USMLE'),
        ('fmge', 'FMGE'),
        # Original banks written for the platform (backend/fixtures/original/).
        ('nursing', 'Nursing'),
        ('bcbr', 'BCBR'),
    ]

    # Core fields
    exam_type = models.CharField(max_length=20, choices=EXAM_CHOICES, default='cms')
    exam_track = models.ForeignKey(ExamTrack, on_delete=models.SET_NULL, null=True, blank=True, related_name='questions')
    question_text = models.TextField()
    option_a = models.TextField()
    option_b = models.TextField()
    option_c = models.TextField()
    option_d = models.TextField()
    correct_answer = models.CharField(
        max_length=1,
        choices=[('A', 'A'), ('B', 'B'), ('C', 'C'), ('D', 'D')]
    )

    # Classification
    year = models.IntegerField(db_index=True)
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='questions')
    topic = models.ForeignKey(Topic, on_delete=models.SET_NULL, null=True, related_name='questions')
    difficulty = models.CharField(max_length=10, choices=DIFFICULTY_CHOICES, default='medium')
    concept_tags = models.JSONField(default=list, blank=True, help_text='List of concept tags')
    concept_id = models.CharField(max_length=120, blank=True, db_index=True, help_text='Stable concept identifier for linking related PYQs')

    # Explanation
    explanation = models.TextField(blank=True, help_text='Detailed answer explanation')
    concept_explanation = models.TextField(blank=True, help_text='From-basics concept explanation')
    mnemonic = models.TextField(blank=True, help_text='Memory trick for this concept')

    # Textbook reference
    book_name = models.CharField(max_length=200, blank=True)
    chapter = models.CharField(max_length=200, blank=True)
    page_number = models.CharField(max_length=50, blank=True)
    reference_text = models.TextField(blank=True, help_text='Relevant text from textbook')

    # Metadata
    paper = models.IntegerField(default=0, help_text='Paper 1 or Paper 2')
    source = models.CharField(max_length=200, blank=True, help_text='Source file (PYQ_2019_Paper1.pdf)')
    exam_source = models.CharField(max_length=50, default='UPSC CMS')
    times_asked = models.IntegerField(default=0, help_text='How many times this concept appeared')
    is_active = models.BooleanField(default=True)
    
    # 6-Task Architecture Upgrade Fields
    uuid = models.UUIDField(default=uuid.uuid4, editable=False, null=True, unique=True)
    display_number = models.IntegerField(null=True, blank=True, help_text='Number shown to students (scoped by year/paper)')
    is_dropped = models.BooleanField(default=False, help_text='Dropped/disputed question excluded from scoring')
    admin_edited = models.BooleanField(default=False, help_text='Flag to protect from seed script overwrites')
    needs_review = models.BooleanField(default=False, help_text='Flag for partially digitized or disputed PYQs')
    
    # Scholarship/Review Flags
    is_scholarship_eligible = models.BooleanField(default=False, help_text='Eligible for scholarship test (balanced, verified)')
    is_controversial = models.BooleanField(default=False, help_text='Flag for questions with ambiguous/controversial answers')
    is_disputed = models.BooleanField(default=False, help_text='Answer key disputed by students or flagged for review')
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Enhanced fields
    textbook_references = models.JSONField(
        default=list, blank=True,
        help_text='List of {book, chapter, page, excerpt} dicts'
    )
    learning_technique = models.TextField(blank=True, help_text='How to study/approach this concept')
    shortcut_tip = models.TextField(blank=True, help_text='Quick solving trick or shortcut')

    # AI explanation fields — per-option rationale (AdSense-complete admin workflow)
    why_correct = models.TextField(blank=True, help_text='Why the selected correct answer is right')
    why_wrong_a = models.TextField(blank=True, help_text='Why option A is wrong')
    why_wrong_b = models.TextField(blank=True, help_text='Why option B is wrong')
    why_wrong_c = models.TextField(blank=True, help_text='Why option C is wrong')
    why_wrong_d = models.TextField(blank=True, help_text='Why option D is wrong')

    page_screenshot = models.ImageField(
        upload_to='question_screenshots/', blank=True, null=True,
        help_text='Screenshot of textbook page where answer is discussed'
    )
    concept_keywords = models.JSONField(
        default=list, blank=True,
        help_text='Keywords for vector similarity matching'
    )
    ai_explanation = models.TextField(blank=True, help_text='AI-generated detailed explanation')
    ai_answer = models.TextField(blank=True, help_text='AI-generated answer rationale')
    ai_mnemonic = models.TextField(blank=True, help_text='AI-generated mnemonic')
    ai_references = models.JSONField(default=list, blank=True, help_text='AI-generated references')
    ai_clinical_pearl = models.TextField(blank=True, help_text='AI-generated clinical pearl')
    ai_generated_at = models.DateTimeField(null=True, blank=True)
    ai_model = models.CharField(max_length=100, blank=True, help_text='Model used for generation')
    ai_version = models.CharField(max_length=50, blank=True, help_text='Prompt/system version')

    # Video generation fields
    video_url = models.URLField(max_length=500, blank=True, help_text='Supabase storage URL for MP4')
    video_thumbnail = models.URLField(max_length=500, blank=True, help_text='Thumbnail URL')
    video_status = models.CharField(max_length=20, choices=[
        ('pending', 'Pending'),
        ('processing', 'Processing'),
        ('completed', 'Completed'),
        ('failed', 'Failed')
    ], default='pending', db_index=True)
    video_duration = models.IntegerField(null=True, blank=True, help_text='Duration in seconds')
    video_generated_at = models.DateTimeField(null=True, blank=True)
    video_version = models.CharField(max_length=50, blank=True)
    video_error = models.TextField(blank=True)

    # Admin override + lock controls
    admin_answer_override = models.TextField(blank=True)
    admin_explanation_override = models.TextField(blank=True)
    admin_mnemonic_override = models.TextField(blank=True)
    admin_references_override = models.JSONField(default=list, blank=True)
    lock_answer = models.BooleanField(default=False)
    lock_explanation = models.BooleanField(default=False)

    # Trust and verification
    is_verified_by_admin = models.BooleanField(default=False, db_index=True)
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='verified_questions',
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_note = models.TextField(blank=True)

    # Similar questions
    similar_questions = models.ManyToManyField(
        'self',
        blank=True,
        symmetrical=True,
        help_text='Questions testing the same concept'
    )

    # ── Phase 2: NEET PG / recall-bank fields (additive) ────────────────
    # These power the recall importer and recall-aware search. Existing
    # rows are unaffected — every field has a sensible default.
    RECALL_STATUS_CHOICES = [
        ('recall', 'Recall'),
        ('coaching_compiled', 'Coaching Compiled'),
        ('official_compiled', 'Official / Compiled'),
        # Written for the platform, not from any exam (backend/fixtures/original/, load_original_bank).
        ('original', 'Original practice question'),
    ]
    QUESTION_TYPE_CHOICES = [
        ('single_best', 'Single Best Answer'),
        ('multiple_correct', 'Multiple Correct'),
        ('assertion_reason', 'Assertion-Reason'),
        ('match', 'Match the Following'),
        ('image_based', 'Image-Based'),
        ('numerical', 'Numerical'),
    ]
    CLINICAL_CATEGORY_CHOICES = [
        ('clinical', 'Clinical'),
        ('preclinical', 'Preclinical'),
        ('paraclinical', 'Paraclinical'),
    ]
    SESSION_CHOICES = [
        ('jan', 'January'),
        ('jul', 'July'),
        ('may', 'May'),
        ('nov', 'November'),
        ('none', 'None'),
    ]

    recall_status = models.CharField(
        max_length=32, choices=RECALL_STATUS_CHOICES,
        default='official_compiled', db_index=True,
        help_text='Recall / coaching-compiled / official-compiled provenance.',
    )
    question_type = models.CharField(
        max_length=32, choices=QUESTION_TYPE_CHOICES,
        default='single_best', db_index=True,
        help_text='Question format (single best, multiple correct, A/R, image-based, etc.)',
    )
    clinical_category = models.CharField(
        max_length=32, choices=CLINICAL_CATEGORY_CHOICES,
        default='clinical', db_index=True,
        help_text='Preclinical / Paraclinical / Clinical classification.',
    )
    session = models.CharField(
        max_length=16, choices=SESSION_CHOICES, default='',
        blank=True, help_text='Exam session for the year (jan/jul/may/nov/none).',
    )
    confidence_score = models.DecimalField(
        max_digits=4, decimal_places=3, default=1.000,
        help_text='Weighted OCR + parse + completeness score (0..1).',
    )
    ocr_confidence = models.DecimalField(
        max_digits=5, decimal_places=2, null=True, blank=True,
        help_text='Tesseract avg confidence (0..100).',
    )
    extraction_confidence = models.DecimalField(
        max_digits=4, decimal_places=3, default=1.000,
        help_text='Parser confidence (0..1).',
    )
    is_image_based = models.BooleanField(
        default=False, help_text='Image is required to answer this question.',
    )
    recall_text_hash = models.CharField(
        max_length=64, default='', blank=True, db_index=True,
        help_text='sha256 of normalised question text — used for cross-PDF dedup.',
    )

    # ── Medical-accuracy provenance (2026-11, docs/audit/MEDICAL_ACCURACY_DESIGN.md) ──
    # Computed only by questions.editorial.compute_explanation_status(); the answer-key
    # status is written only by key_audit (and reset by editorial.change_answer_key).
    EXPLANATION_STATUS_CHOICES = [
        ('none', 'No explanation'),
        ('pending_review', 'Pending review'),
        ('ai_generated', 'AI-generated'),
        ('human_edited', 'Human-edited'),
        ('source_verified', 'Source-verified'),
        ('reviewed', 'Fully reviewed'),
    ]
    EXPLANATION_ORIGIN_CHOICES = [
        ('ai', 'AI'), ('human', 'Human'), ('mixed', 'Mixed'), ('import', 'Import'), ('legacy', 'Legacy / unknown'),
    ]
    ANSWER_KEY_STATUS_CHOICES = [
        ('unaudited', 'Not audited'),
        ('verified', 'Verified'),
        ('likely_correct', 'Likely correct'),
        ('needs_review', 'Needs review'),
        ('contradictory_sources', 'Contradictory sources'),
        ('insufficient_evidence', 'Insufficient evidence'),
        ('image_context_missing', 'Image context missing'),
    ]
    explanation_status = models.CharField(max_length=20, choices=EXPLANATION_STATUS_CHOICES, default='none', db_index=True)
    explanation_status_reason = models.CharField(max_length=40, blank=True, default='')
    explanation_for_key = models.CharField(max_length=1, blank=True, default='',
                                           help_text='The key the explanation fields were written for.')
    explanation_stem_hash = models.CharField(max_length=64, blank=True, default='',
                                             help_text='questions.content_hashes.stem_hash() when the explanation was saved.')
    explanation_hash = models.CharField(max_length=64, blank=True, default='')
    explanation_origin = models.CharField(max_length=12, choices=EXPLANATION_ORIGIN_CHOICES, blank=True, default='')
    explanation_suggestion = models.ForeignKey(
        'questions.ExplanationSuggestion', on_delete=models.SET_NULL, null=True, blank=True, related_name='+',
    )
    explanation_reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='reviewed_explanations',
    )
    explanation_reviewed_at = models.DateTimeField(null=True, blank=True)
    explanation_reviewed_hash = models.CharField(max_length=64, blank=True, default='')
    verified_hash = models.CharField(max_length=64, blank=True, default='',
                                     help_text='Key + explanation hash the "Verified by Admin" badge was given for.')
    answer_key_status = models.CharField(max_length=32, choices=ANSWER_KEY_STATUS_CHOICES, default='unaudited', db_index=True)

    class Meta:
        ordering = ['-year', 'subject']
        indexes = [
            models.Index(fields=['year', 'subject']),
            models.Index(fields=['difficulty']),
            models.Index(fields=['exam_source']),
            models.Index(fields=['paper']),
            models.Index(fields=['is_active', 'is_verified_by_admin']),
            models.Index(fields=['subject', 'topic', 'year', 'difficulty']),
            models.Index(fields=['question_type']),
            models.Index(fields=['clinical_category']),
            models.Index(fields=['is_active', 'exam_type']),
            models.Index(fields=['exam_type', 'year']),
            models.Index(fields=['exam_track', 'is_active', 'year']),
            models.Index(fields=['created_at']),
            models.Index(fields=['subject', 'is_active', 'difficulty']),
            models.Index(fields=['topic', 'is_active']),
            models.Index(fields=['explanation_status', 'is_active'], name='q_expl_status_active'),
            models.Index(fields=['answer_key_status', 'is_active'], name='q_key_status_active'),
        ]

    def _normalize_text_value(self, value):
        text = (value or '').replace('\r\n', '\n').replace('\r', '\n')
        while '\n\n\n' in text:
            text = text.replace('\n\n\n', '\n\n')
        text = text.replace(' ,', ',').replace(' .', '.').replace(' ;', ';').replace(' :', ':')
        return text.strip()

    def _normalize_statement_text(self, value):
        text = self._normalize_text_value(value)
        text = re.sub(r';\s*(?=((?:[IVXLCDM]{1,8}|\d{1,2})\.\s))', ';\n', text)
        markers = list(re.finditer(r'(?:[IVXLCDM]{1,8}|\d{1,2})\.\s', text))
        if len(markers) >= 2:
            first_marker_index = markers[0].start()
            if first_marker_index > 0 and text[first_marker_index - 1] != '\n':
                text = f"{text[:first_marker_index].rstrip()}\n{text[first_marker_index:]}"
        while '\n\n\n' in text:
            text = text.replace('\n\n\n', '\n\n')
        return text

    def save(self, *args, **kwargs):
        # Root-cause fix for the ΓÇÿ / Ã© mojibake seen on the live site:
        # normalize_text() repairs UTF-8-as-Latin-1 doubles and NFC-normalizes
        # so "é" and "é" compare equal. Cheap, idempotent, safe to run on
        # every save.
        from questions.text_encoding import normalize_text

        self.question_text = normalize_text(self._normalize_statement_text(self.question_text))
        self.option_a = normalize_text(self._normalize_text_value(self.option_a))
        self.option_b = normalize_text(self._normalize_text_value(self.option_b))
        self.option_c = normalize_text(self._normalize_text_value(self.option_c))
        self.option_d = normalize_text(self._normalize_text_value(self.option_d))
        self.explanation = normalize_text(self._normalize_text_value(self.explanation))
        self.concept_explanation = normalize_text(self._normalize_text_value(self.concept_explanation))
        self.mnemonic = normalize_text(self._normalize_text_value(self.mnemonic))
        self.reference_text = normalize_text(self._normalize_text_value(self.reference_text))
        # AI-generated fields can also carry mojibake from provider responses
        # that came back through a non-UTF-8 system pipe — sanitize them too.
        self.ai_explanation = normalize_text(self.ai_explanation or "")
        self.ai_mnemonic = normalize_text(self.ai_mnemonic or "")
        self.ai_clinical_pearl = normalize_text(self.ai_clinical_pearl or "")

        # A partial save (``update_fields=[...]``) writes ONLY the listed
        # fields. It used to add all twelve text fields above, so a long task
        # (video render, AI call) that saved e.g. ``video_url`` also wrote
        # back its stale copy of the stem / options / explanation and
        # silently reverted admin edits made in the meantime. The listed
        # fields are still normalised (normalisation runs on the instance
        # above); unlisted fields are not written, so they need none.
        return super().save(*args, **kwargs)


    def __str__(self):
        return f"[{self.year}] {self.subject.code}: {self.question_text[:80]}..."

    @property
    def dropped_by_upsc(self):
        """UPSC dropped the question from evaluation: active, shown, never scored (tests_engine.scoring).
        ``is_dropped`` on a hidden question means "removed from the bank" instead."""
        return bool(self.is_dropped and self.is_active)

    def get_correct_option_text(self):
        mapping = {'A': self.option_a, 'B': self.option_b, 'C': self.option_c, 'D': self.option_d}
        return mapping.get(self.correct_answer, '')


class QuestionImportJob(models.Model):
    """Track import/extraction jobs for admin observability and retry."""

    STATUS_CHOICES = [
        ('queued', 'Queued'),
        ('processing', 'Processing'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
    ]

    JOB_TYPE_CHOICES = [
        ('csv', 'CSV Import'),
        ('json', 'JSON Import'),
        ('word', 'Word Extraction'),
        ('pdf', 'PDF Extraction'),
    ]

    job_type = models.CharField(max_length=20, choices=JOB_TYPE_CHOICES)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='queued')
    source_filename = models.CharField(max_length=255, blank=True)
    stored_file_path = models.CharField(max_length=500, blank=True)
    summary = models.JSONField(default=dict, blank=True)
    error_report = models.JSONField(default=list, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='question_import_jobs')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.job_type}::{self.status}::{self.source_filename or self.id}"


class QuestionExtractionItem(models.Model):
    """Staged extracted item before it is approved/published as a question."""

    STATUS_CHOICES = [
        ('pending', 'Pending Review'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('published', 'Published'),
    ]

    job = models.ForeignKey(QuestionImportJob, on_delete=models.CASCADE, related_name='items')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    raw_text = models.TextField(blank=True)
    question_text = models.TextField(blank=True)
    option_a = models.TextField(blank=True)
    option_b = models.TextField(blank=True)
    option_c = models.TextField(blank=True)
    option_d = models.TextField(blank=True)
    correct_answer = models.CharField(max_length=1, choices=[('A', 'A'), ('B', 'B'), ('C', 'C'), ('D', 'D')], blank=True)
    explanation = models.TextField(blank=True)
    year = models.IntegerField(null=True, blank=True)
    paper = models.IntegerField(default=0)
    subject = models.ForeignKey(Subject, null=True, blank=True, on_delete=models.SET_NULL, related_name='extraction_items')
    topic = models.ForeignKey(Topic, null=True, blank=True, on_delete=models.SET_NULL, related_name='extraction_items')
    tags = models.JSONField(default=list, blank=True)
    published_question = models.ForeignKey('Question', null=True, blank=True, on_delete=models.SET_NULL, related_name='source_extraction_items')
    review_note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Item#{self.id} ({self.status}) job={self.job_id}"


class AdminAIPromptVersion(models.Model):
    """Versioned admin prompt definitions for AI explanation behavior."""

    name = models.CharField(max_length=120)
    prompt_text = models.TextField()
    is_active = models.BooleanField(default=False)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='ai_prompt_versions')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        state = 'active' if self.is_active else 'inactive'
        return f"PromptVersion#{self.id} {self.name} ({state})"


class QuestionAIOperationLog(models.Model):
    """Audit timeline of AI operations for admin visibility."""

    OPERATION_CHOICES = [
        ('regenerate', 'Force Regenerate'),
        ('override', 'Admin Override'),
        ('explain_suggestion', 'Explanation suggestion'),
        ('key_change', 'Answer key change'),
        ('verify', 'Verify'),
        ('unverify', 'Unverify'),
        ('explanation_review', 'Explanation review'),
    ]

    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='ai_operation_logs')
    operation_type = models.CharField(max_length=30, choices=OPERATION_CHOICES)
    meta = models.JSONField(default=dict, blank=True, help_text='for_key, suggestion_id, status, citation_count, ...')
    provider = models.CharField(max_length=80, blank=True)
    prompt_version = models.ForeignKey(AdminAIPromptVersion, on_delete=models.SET_NULL, null=True, blank=True, related_name='operation_logs')
    tokens_used = models.IntegerField(default=0)
    response_excerpt = models.TextField(blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='ai_operation_logs')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Q{self.question_id}::{self.operation_type}::{self.tokens_used}t"


class QuestionBookmark(models.Model):
    """User bookmarks on questions."""
    user = models.ForeignKey('accounts.CustomUser', on_delete=models.CASCADE, related_name='bookmarks')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='bookmarks')
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        unique_together = ['user', 'question']


class QuestionFeedback(models.Model):
    """Feedback from students about questions (wrong answers, typos, etc)."""
    CATEGORY_CHOICES = [
        ('wrong_answer', 'Wrong Answer'),
        ('discrepancy', 'Discrepancy in Options'),
        ('out_of_syllabus', 'Out of Syllabus'),
        ('typo', 'Typo/Formatting Issue'),
        ('explanation_needed', 'Better Explanation Needed'),
        ('other', 'Other'),
    ]

    STATUS_CHOICES = [
        ('new', 'New'),
        ('in_progress', 'In Progress'),
        ('resolved', 'Resolved'),
    ]

    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='feedbacks')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    comment = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='new', db_index=True)
    is_resolved = models.BooleanField(default=False)
    resolution_note = models.TextField(blank=True)
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='resolved_question_feedbacks',
    )
    resolved_at = models.DateTimeField(null=True, blank=True)
    notified_user = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', 'is_resolved', 'created_at']),
            models.Index(fields=['question', 'status']),
            models.Index(fields=['category', 'status']),
        ]

    def __str__(self):
        return f"Feedback on Q{self.question.id}: {self.get_category_display()}"


class QuestionRevisionSnapshot(models.Model):
    """Immutable snapshot of editable question fields for diff/undo workflows."""

    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='revision_snapshots')
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='question_revision_snapshots',
    )
    reason = models.CharField(max_length=200, blank=True)
    snapshot = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['question', 'created_at']),
        ]

    def __str__(self):
        return f"Q{self.question_id} revision @ {self.created_at:%Y-%m-%d %H:%M:%S}"


class Discussion(models.Model):
    """Per-question discussion threads for doubt clearing."""
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='discussions')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='discussions')
    parent = models.ForeignKey('self', null=True, blank=True, on_delete=models.CASCADE, related_name='replies')
    text = models.TextField()
    upvotes = models.IntegerField(default=0)
    downvotes = models.IntegerField(default=0)
    is_pinned = models.BooleanField(default=False)
    # Hidden from everyone but its author and staff: reported by enough learners (views.DISCUSSION_REPORT_HIDE_AT)
    # or hidden by a moderator (Django admin > Discussion reports). Google Play's user-generated content policy.
    is_hidden = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-is_pinned', '-upvotes', '-created_at']
        indexes = [
            models.Index(fields=['question', 'parent', 'is_pinned']),
        ]

    def __str__(self):
        return f"{self.user.username} on Q{self.question.id}: {self.text[:60]}"


class DiscussionVote(models.Model):
    """Track individual votes on discussions to prevent duplicate voting."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    discussion = models.ForeignKey(Discussion, on_delete=models.CASCADE, related_name='votes')
    vote_type = models.CharField(max_length=4, choices=[('up', 'Upvote'), ('down', 'Downvote')])
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['user', 'discussion']


class DiscussionReport(models.Model):
    """A learner's report of a discussion post (Google Play's user-generated content policy). One per learner and
    post; enough open reports (views.DISCUSSION_REPORT_HIDE_AT) hide the post until a moderator hides or keeps it
    in Django admin (Discussion reports)."""
    REASON_CHOICES = [
        ('spam', 'Spam or advertising'),
        ('abuse', 'Harassment, hate or abuse'),
        ('sexual_violent', 'Sexual or violent content'),
        ('harmful_medical', 'Harmful or dangerous medical advice'),
        ('other', 'Something else'),
    ]
    STATUS_CHOICES = [('open', 'Open'), ('removed', 'Post hidden'), ('kept', 'Post kept')]

    discussion = models.ForeignKey(Discussion, on_delete=models.CASCADE, related_name='reports')
    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='discussion_reports')
    reason = models.CharField(max_length=20, choices=REASON_CHOICES)
    details = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='open')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(fields=['discussion', 'reporter'], name='discussion_report_once_per_reporter'),
        ]
        indexes = [models.Index(fields=['status', 'created_at'])]

    def __str__(self):
        return f"Report #{self.pk} ({self.reason}) on discussion {self.discussion_id}"


class UserBlock(models.Model):
    """A learner who no longer sees another learner's discussion posts (Google Play's user-generated content
    policy). Settings lists and lifts blocks."""
    blocker = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='blocks_made')
    blocked = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='blocked_by')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [models.UniqueConstraint(fields=['blocker', 'blocked'], name='user_block_once_per_pair')]

    def __str__(self):
        return f"{self.blocker_id} blocks {self.blocked_id}"


class Note(models.Model):
    """Personal notes per question or topic."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notes')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, null=True, blank=True, related_name='notes')
    topic = models.ForeignKey('questions.Topic', on_delete=models.CASCADE, null=True, blank=True, related_name='notes')
    title = models.CharField(max_length=200, blank=True)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f"{self.user.username}: {self.title or self.content[:40]}"


class Flashcard(models.Model):
    """Flashcards for spaced repetition review with personal notes."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='flashcards')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, null=True, blank=True, related_name='flashcards')
    subject = models.ForeignKey('questions.Subject', on_delete=models.CASCADE, null=True, blank=True)
    front = models.TextField(help_text="Question or prompt side")
    back = models.TextField(help_text="Answer or explanation side")
    personal_note = models.TextField(blank=True, help_text="User's personal study notes for this card")
    difficulty = models.CharField(max_length=10, choices=[
        ('easy', 'Easy'), ('medium', 'Medium'), ('hard', 'Hard')
    ], default='medium')
    next_review = models.DateTimeField(null=True, blank=True)
    review_count = models.IntegerField(default=0)
    ease_factor = models.FloatField(default=2.5, help_text="SM-2 algorithm ease factor")
    interval_days = models.IntegerField(default=1)
    # Lifetime counters for the analytics endpoint. ``review_count`` is the
    # SM-2 repetition number and resets on every lapse, so it cannot give a
    # retention rate.
    total_reviews = models.PositiveIntegerField(default=0, help_text="Reviews submitted for this card (all time)")
    lapses = models.PositiveIntegerField(default=0, help_text="Reviews graded below 3 (forgotten)")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['next_review', '-created_at']
        indexes = [
            models.Index(fields=['user', 'next_review']),
            models.Index(fields=['user', 'subject']),
        ]

    def schedule_next_review(self, quality):
        """SM-2 spaced repetition algorithm. quality: 0-5"""
        from django.utils import timezone
        import datetime
        try:
            quality = max(0, min(5, int(quality)))
        except (TypeError, ValueError):
            quality = 0
        # `review_count` is the SM-2 repetition number n (consecutive
        # successful reviews). A lapse restarts the sequence at n=0 so the
        # next success is scheduled 1 day out (previously the lapse left
        # n=1 and the next success jumped straight to 6 days).
        self.total_reviews = (self.total_reviews or 0) + 1
        if quality < 3:
            self.interval_days = 1
            self.review_count = 0
            self.lapses = (self.lapses or 0) + 1
        else:
            if self.review_count == 0:
                self.interval_days = 1
            elif self.review_count == 1:
                self.interval_days = 6
            else:
                self.interval_days = max(1, round(self.interval_days * self.ease_factor))
            self.review_count += 1
        # SM-2 updates the ease factor on every review (lapses lower it).
        self.ease_factor = max(1.3, self.ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)))
        self.next_review = timezone.now() + datetime.timedelta(days=self.interval_days)
        self.save()

    def __str__(self):
        return f"{self.user.username}: {self.front[:50]}"


class QuestionAttempt(models.Model):
    """Tracks a user's practice attempt at a specific Question Bank question."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='question_attempts')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='qbank_attempts')
    selected_answer = models.CharField(max_length=1)
    is_correct = models.BooleanField()
    attempted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['user', 'question']

    def __str__(self):
        return f"{self.user.username} | Q{self.question.id} | {'Correct' if self.is_correct else 'Incorrect'}"


class QuestionPracticeState(models.Model):
    """Per-user, per-question practice-mode state (flag, confidence, time
    spent, eliminated options). Kept separate from ``QuestionBookmark`` so
    flagging a question never shows up in the user's bookmark list."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='practice_states')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='practice_states')
    flagged = models.BooleanField(default=False)
    confidence = models.PositiveSmallIntegerField(default=0, help_text='0 = not rated, otherwise 1..5')
    time_spent_seconds = models.PositiveIntegerField(default=0)
    eliminated_options = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ['user', 'question']

    def __str__(self):
        return f"{self.user_id} | Q{self.question_id} | flag={self.flagged}"


class Announcement(models.Model):
    """Admin Notes / Announcements targeted at specific exam tracks."""
    VISIBILITY_CHOICES = [
        ('all', 'All Students'),
        ('cms', 'UPSC CMS Only'),
        ('neet_pg', 'NEET PG Only'),
        ('usmle', 'USMLE Only'),
        ('fmge', 'FMGE Only'),
    ]

    title = models.CharField(max_length=200)
    body = models.TextField(help_text="Rich text content of the announcement")
    target_exam_track = models.CharField(max_length=20, choices=VISIBILITY_CHOICES, default='all')
    exam_tracks = models.ManyToManyField(ExamTrack, blank=True, related_name='announcements', help_text="Target exam tracks")
    target_users = models.ManyToManyField(settings.AUTH_USER_MODEL, blank=True, help_text="Specific users to see this (overrides exam track)")
    expires_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title


# ════════════════════════════════════════════════════════════════════════
# Phase 2 — NEET PG / INI-CET / AIIMS PG recall-bank models
# ════════════════════════════════════════════════════════════════════════
# These models extend (do not replace) the existing schema. They are the
# integration surface for `backend/importers/neetpg/`. Existing rows are
# unaffected — every model below is new and every field has a default.


class RecallSource(models.Model):
    """One row per source PDF ingested by the recall importer.

    A source is uniquely identified by (pdf_sha256, page_start, page_end)
    — re-importing the same file with a different page range creates a new
    row. The same file ingested twice with the same range is rejected by
    the unique constraint.
    """

    SCAN_TYPE_CHOICES = [
        ('digital', 'Digital'),
        ('scanned', 'Scanned'),
        ('hybrid', 'Hybrid'),
    ]

    pdf_filename = models.CharField(max_length=255)
    pdf_path = models.CharField(max_length=512)
    pdf_sha256 = models.CharField(max_length=64)
    pdf_sha256_short = models.CharField(max_length=16, db_index=True)
    pdf_size_bytes = models.BigIntegerField(default=0)
    page_count = models.IntegerField(default=0)
    page_start = models.IntegerField(null=True, blank=True)
    page_end = models.IntegerField(null=True, blank=True)
    question_count = models.IntegerField(default=0)
    scan_type = models.CharField(max_length=16, choices=SCAN_TYPE_CHOICES, default='hybrid')
    recall_status = models.CharField(max_length=32, default='recall')
    publisher = models.CharField(max_length=160, blank=True)
    pdf_metadata = models.JSONField(default=dict, blank=True)
    import_job = models.ForeignKey(
        'QuestionImportJob',
        on_delete=models.SET_NULL, null=True, blank=True,
        related_name='recall_sources',
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['pdf_sha256', 'page_start', 'page_end'],
                name='uniq_recall_source_sha_pagerange',
            ),
        ]
        indexes = [
            models.Index(fields=['scan_type']),
            models.Index(fields=['recall_status']),
            models.Index(fields=['is_active']),
        ]

    def __str__(self):
        return f"{self.pdf_filename} ({self.pdf_sha256_short})"


class QuestionSource(models.Model):
    """Provenance bridge — every Question may appear in multiple PDFs.

    Records per-PDF original text, OCR confidence, extraction confidence,
    and the import job that produced the row. Append-only — never updated
    or deleted by the importer (rollback soft-deletes the Question, not
    this row).
    """

    question = models.ForeignKey(
        Question, on_delete=models.PROTECT, related_name='recall_sources',
    )
    recall_source = models.ForeignKey(
        RecallSource, on_delete=models.PROTECT, related_name='question_sources',
    )
    page_number = models.IntegerField()
    question_number_in_pdf = models.IntegerField(null=True, blank=True)
    original_text = models.TextField(blank=True)
    extracted_text = models.TextField(blank=True)
    ocr_confidence = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    extraction_confidence = models.DecimalField(max_digits=4, decimal_places=3, default=1.000)
    import_job_id = models.CharField(max_length=64, blank=True)
    imported_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['recall_source', 'page_number']
        constraints = [
            models.UniqueConstraint(
                fields=['recall_source', 'page_number', 'question_number_in_pdf'],
                name='uniq_question_source_page_qno',
            ),
        ]
        indexes = [
            models.Index(fields=['question']),
            models.Index(fields=['recall_source', 'page_number']),
            models.Index(fields=['import_job_id']),
        ]

    def __str__(self):
        return f"Q{self.question_id} <- {self.recall_source_id}/p{self.page_number}"


class QuestionImage(models.Model):
    """Multi-image slot for a Question.

    The existing `Question.page_screenshot` (ImageField) is kept as the
    primary image. This model holds every other extracted figure plus
    optional OCR / caption / modality metadata.
    """

    MODALITY_CHOICES = [
        ('radiology', 'Radiology'),
        ('histopathology', 'Histopathology'),
        ('gross_pathology', 'Gross Pathology'),
        ('ecg', 'ECG'),
        ('ct', 'CT'),
        ('mri', 'MRI'),
        ('x_ray', 'X-Ray'),
        ('ultrasound', 'Ultrasound'),
        ('clinical_photo', 'Clinical Photograph'),
        ('instrument', 'Instrument'),
        ('chart', 'Chart'),
        ('flowchart', 'Flowchart'),
        ('microbiology', 'Microbiology Slide'),
        ('slide', 'Slide'),
        ('embryology', 'Embryology'),
        ('anatomy', 'Anatomy Diagram'),
        ('biochem_pathway', 'Biochemistry Pathway'),
        ('dermatology', 'Dermatology'),
        ('ophthalmology_fundus', 'Ophthalmology Fundus'),
        ('other', 'Other'),
    ]
    ROLE_CHOICES = [
        ('primary', 'Primary'),
        ('option', 'Option'),
        ('illustration', 'Illustration'),
        ('explanation', 'Explanation'),
    ]

    question = models.ForeignKey(
        Question, on_delete=models.PROTECT, related_name='images',
    )
    recall_source = models.ForeignKey(
        RecallSource, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='images',
    )
    page_number = models.IntegerField()
    image_index_in_page = models.IntegerField(default=0)
    file = models.ImageField(upload_to='recall_images/%Y/%m/', blank=True, null=True)
    mime = models.CharField(max_length=32, default='image/png')
    width = models.IntegerField(default=0)
    height = models.IntegerField(default=0)
    bytes = models.BigIntegerField(default=0)
    sha256 = models.CharField(max_length=64, blank=True)
    sha256_short = models.CharField(max_length=16, blank=True, db_index=True)
    phash = models.CharField(max_length=16, blank=True)
    dhash = models.CharField(max_length=16, blank=True)
    modality = models.CharField(max_length=32, choices=MODALITY_CHOICES, default='other')
    modality_subtype = models.CharField(max_length=64, blank=True)
    body_region = models.CharField(max_length=64, blank=True)
    ocr_text = models.TextField(blank=True)
    caption = models.TextField(blank=True)
    caption_source = models.CharField(max_length=32, default='none')
    ocr_confidence = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    extraction_confidence = models.DecimalField(max_digits=4, decimal_places=3, default=1.000)
    has_diagram = models.BooleanField(default=False)
    has_table = models.BooleanField(default=False)
    is_watermarked = models.BooleanField(default=False)
    role = models.CharField(max_length=16, choices=ROLE_CHOICES, default='illustration')
    is_active = models.BooleanField(default=True)
    uploaded_by_admin = models.BooleanField(
        default=False,
        db_index=True,
        help_text='True if uploaded via the admin manual-fix editor (vs recall importer)',
    )
    url = models.URLField(
        max_length=500,
        blank=True,
        default='',
        help_text='Supabase public URL for admin-uploaded images (empty for recall imports)',
    )
    # Phase 8 (2026-11): student-safe description and role provenance.
    ROLE_SOURCE_CHOICES = [
        ('importer_default', 'Importer default'), ('admin', 'Admin'), ('token', 'Image token'),
        ('position_heuristic', 'Position heuristic'),
    ]
    alt_text = models.CharField(max_length=200, blank=True, default='',
                                help_text="Neutral pre-answer description, e.g. 'Chest radiograph, PA view'.")
    caption_reveals_answer = models.BooleanField(default=True, help_text='Show the caption only after the answer is revealed.')
    option_label = models.CharField(max_length=1, blank=True, default='', help_text="A-D for role='option'.")
    role_source = models.CharField(max_length=20, choices=ROLE_SOURCE_CHOICES, default='importer_default')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['question', 'page_number', 'image_index_in_page']
        indexes = [
            models.Index(fields=['question']),
            models.Index(fields=['modality']),
            models.Index(fields=['phash']),
            models.Index(fields=['is_active']),
        ]

    def __str__(self):
        return f"Image#{self.id} Q{self.question_id} ({self.modality})"


class DuplicateCluster(models.Model):
    """Canonical-question pointer for a set of duplicate Question rows.

    The canonical question is the highest-confidence member; ties broken
    by earliest `created_at`. Member rows are NEVER deleted — they stay
    in `Question` (soft-deleted) and remain queryable.
    """

    canonical_question = models.ForeignKey(
        Question, on_delete=models.PROTECT, related_name='canonical_for',
    )
    similarity_threshold = models.DecimalField(max_digits=4, decimal_places=3, default=0.920)
    detection_method = models.CharField(max_length=32, default='rapidfuzz')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['detection_method']),
        ]

    def __str__(self):
        return f"Cluster#{self.id} -> Q{self.canonical_question_id}"


class DuplicateMember(models.Model):
    cluster = models.ForeignKey(
        DuplicateCluster, on_delete=models.CASCADE, related_name='members',
    )
    question = models.ForeignKey(
        Question, on_delete=models.PROTECT, related_name='cluster_memberships',
    )
    similarity_score = models.DecimalField(max_digits=4, decimal_places=3, default=1.000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['cluster', '-similarity_score']
        constraints = [
            models.UniqueConstraint(
                fields=['cluster', 'question'],
                name='uniq_duplicate_member',
            ),
        ]
        indexes = [
            models.Index(fields=['question']),
        ]

    def __str__(self):
        return f"Cluster{self.cluster_id} <- Q{self.question_id} ({self.similarity_score})"


class TopicNote(models.Model):
    """Admin-curated topic-wise notes for exam revision.

    One note per (topic, exam_type, is_combined) combination.  When
    `is_combined` is True the note synthesises content across multiple
    exams on the same topic; individual exam notes use `is_combined=False`.

    The long-term pipeline (not yet automated) is:
      PYQ explanations (same topic) → AI synthesis → populate this model.
    """

    EXAM_TYPE_CHOICES = [
        ('cms', 'UPSC CMS'),
        ('neet_pg', 'NEET PG'),
        ('ini_cet', 'INICET'),
        ('usmle', 'USMLE'),
        ('fmge', 'FMGE'),
        ('nursing', 'Nursing officer exams'),
        ('bcbr', 'ICMR BCBR'),
        ('other', 'Other'),
        ('all', 'All exams (combined)'),
    ]
    GENERATION_METHOD_CHOICES = [('manual', 'Manual'), ('extractive', 'Extractive (PYQ builder)'), ('llm', 'LLM')]

    title = models.CharField(max_length=300)
    content = models.TextField(help_text='Markdown-formatted note content.')
    # PYQ-first builder (questions/notes_builder.py, 2026-11).
    structured = models.JSONField(default=dict, blank=True, help_text='Canonical note; content is its rendering.')
    generation_method = models.CharField(max_length=16, choices=GENERATION_METHOD_CHOICES, default='manual')
    builder_version = models.CharField(max_length=32, blank=True, default='')
    built_at = models.DateTimeField(null=True, blank=True)
    source_fingerprint = models.CharField(max_length=64, blank=True, default='')
    verified_source_count = models.PositiveIntegerField(default=0)
    provisional_source_count = models.PositiveIntegerField(default=0)
    excluded_source_count = models.PositiveIntegerField(default=0)
    is_stale = models.BooleanField(default=False, db_index=True)
    topic = models.ForeignKey(
        'questions.Topic', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='topic_notes',
    )
    subject = models.ForeignKey(
        'questions.Subject', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='topic_notes',
    )
    exam_type = models.CharField(
        max_length=20, choices=EXAM_TYPE_CHOICES, default='cms',
        db_index=True,
    )
    is_combined = models.BooleanField(
        default=False,
        help_text='True when this note covers the same topic across multiple exams.',
    )
    is_active = models.BooleanField(default=True, db_index=True)
    # Fields used by the admin notes pipeline (serializers, views and the
    # admin/topic-notes pages all read/write these).
    content_preview = models.CharField(max_length=320, blank=True, default='')
    source_question_ids = models.JSONField(default=list, blank=True)
    source_question_count = models.PositiveIntegerField(default=0)
    ai_generated = models.BooleanField(default=False)
    is_published = models.BooleanField(default=False, db_index=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_topic_notes',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        constraints = [
            models.UniqueConstraint(
                fields=['topic', 'exam_type', 'is_combined'],
                name='uniq_topic_note',
                condition=Q(topic__isnull=False),
            ),
        ]
        indexes = [
            models.Index(fields=['subject', 'exam_type', 'is_active']),
            models.Index(fields=['topic', 'is_active']),
        ]

    def __str__(self):
        exam_label = dict(self.EXAM_TYPE_CHOICES).get(self.exam_type, self.exam_type)
        topic_part = self.topic.name if self.topic else 'No topic'
        return f"[{exam_label}] {self.title} ({topic_part})"


class RemovedQuestion(models.Model):
    """Durable soft-delete tombstone.

    When an admin removes a question via the admin "Remove from bank"
    action, we record its identity here so the import pipelines
    (`import_neet_pg`, `load_exam_fixture`) skip re-creating it on
    subsequent deploys. The Question row itself stays in the DB (with
    `is_active=False, is_dropped=True, admin_edited=True`) so user
    history (bookmarks, attempts, notes, flashcards, discussions) keeps a
    stable reference and the FK cascade behaviour does not fire.

    Identity is captured two ways so each import path can match cheaply:
      - `question_text_hash` (sha256 of normalized stem) — the actual
        primary lookup key. Both import pipelines match by this.
      - `(exam_source, year, source_number)` — kept for future use; the
        admin endpoint always writes `source_number=None` because
        `Question` does not store a PDF question number (it's a parse
        artifact inside `import_neet_pg._save_questions`).
    """
    exam_source = models.CharField(max_length=80, db_index=True)
    year = models.IntegerField(null=True, blank=True, db_index=True)
    source_number = models.IntegerField(null=True, blank=True)
    question_text_hash = models.CharField(max_length=64, db_index=True)
    original_question_id = models.IntegerField(null=True, blank=True)
    reason = models.TextField(blank=True)
    removed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL, null=True, blank=True,
        related_name='removed_questions',
    )
    removed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=['exam_source', 'year', 'source_number']),
            models.Index(fields=['question_text_hash']),
        ]
        ordering = ['-removed_at']

    def __str__(self):
        return f"RemovedQ#{self.id} ({self.exam_source}, year={self.year})"


# ════════════════════════════════════════════════════════════════════════════
# Student Experience — Study Analytics & Gamification Models
# ════════════════════════════════════════════════════════════════════════════

class StudyTimeBreakdown(models.Model):
    """Per-subject study time tracking for pie chart visualization."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='study_time_breakdowns')
    subject = models.ForeignKey('Subject', on_delete=models.CASCADE, related_name='study_time_entries')
    date = models.DateField()
    seconds = models.IntegerField(default=0, help_text='Seconds spent studying this subject')
    question_count = models.IntegerField(default=0)

    class Meta:
        unique_together = ['user', 'subject', 'date']
        ordering = ['-date', '-seconds']
        indexes = [
            models.Index(fields=['user', 'date']),
        ]

    def __str__(self):
        return f"{self.user.username}: {self.subject.name} @ {self.date} ({self.seconds}s)"


class UserQuest(models.Model):
    """Daily quest system — gamified study targets with XP rewards."""
    QUEST_TYPE_CHOICES = [
        ('solve_questions', 'Solve Questions'),
        ('complete_tests', 'Complete Tests'),
        ('study_subject', 'Study Specific Subject'),
        ('review_mistakes', 'Review Mistakes'),
        ('streak_maintain', 'Maintain Streak'),
        ('speed_round', 'Speed Round'),
    ]
    DIFFICULTY_CHOICES = [
        ('easy', 'Easy'),
        ('medium', 'Medium'),
        ('hard', 'Hard'),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='quests')
    quest_type = models.CharField(max_length=30, choices=QUEST_TYPE_CHOICES)
    difficulty = models.CharField(max_length=10, choices=DIFFICULTY_CHOICES, default='medium')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    target_value = models.IntegerField(help_text='e.g., 20 questions')
    current_value = models.IntegerField(default=0)
    xp_reward = models.IntegerField(default=10)
    is_completed = models.BooleanField(default=False)
    is_claimed = models.BooleanField(default=False)
    quest_date = models.DateField()
    expires_at = models.DateTimeField()
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['user', 'quest_type', 'quest_date']
        ordering = ['-quest_date', 'quest_type']
        indexes = [
            models.Index(fields=['user', 'quest_date']),
        ]

    @property
    def progress_percent(self):
        return min(100, round((self.current_value / self.target_value) * 100)) if self.target_value > 0 else 0

    def __str__(self):
        return f"{self.user.username}: {self.title} ({self.progress_percent}%)"


class QuestStreak(models.Model):
    """Track daily quest completion streaks for gamification."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='quest_streak')
    current_streak = models.IntegerField(default=0)
    longest_streak = models.IntegerField(default=0)
    total_quests_completed = models.IntegerField(default=0)
    total_xp_earned = models.IntegerField(default=0)
    last_quest_date = models.DateField(null=True, blank=True)
    streak_frozen = models.BooleanField(default=False, help_text='Streak freeze to prevent loss')
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.username}: {self.current_streak} day streak"


class MistakeNotebook(models.Model):
    """Student mistake tracking — wrong answers with review scheduling."""
    REVIEW_STATUS_CHOICES = [
        ('new', 'New'),
        ('learning', 'Learning'),
        ('reviewing', 'Reviewing'),
        ('mastered', 'Mastered'),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='mistake_notebook')
    question = models.ForeignKey('Question', on_delete=models.CASCADE, related_name='mistake_entries')
    selected_answer = models.CharField(max_length=1)
    correct_answer = models.CharField(max_length=1)
    is_correct = models.BooleanField()
    attempt = models.ForeignKey('QuestionAttempt', on_delete=models.SET_NULL, null=True, blank=True)
    review_status = models.CharField(max_length=20, choices=REVIEW_STATUS_CHOICES, default='new')
    review_count = models.IntegerField(default=0)
    last_reviewed_at = models.DateTimeField(null=True, blank=True)
    next_review_at = models.DateTimeField(null=True, blank=True)
    is_flagged = models.BooleanField(default=False)
    user_note = models.TextField(blank=True, help_text='Student personal note about this mistake')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['user', 'question']
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'review_status']),
            models.Index(fields=['user', 'next_review_at']),
            models.Index(fields=['user', 'is_flagged']),
        ]

    def __str__(self):
        return f"{self.user.username} mistake: Q{self.question_id} ({self.review_status})"


# ─────────────────────────────────────────────────────────────────────────────
# Medical-accuracy mission (2026-11). Contracts: docs/audit/MEDICAL_ACCURACY_DESIGN.md
# ─────────────────────────────────────────────────────────────────────────────


class AnswerKeyChange(models.Model):
    """Immutable record of one change of ``Question.correct_answer``.

    Written only by ``questions.editorial.change_answer_key()`` (and, for history
    recovered from revision snapshots, by its backfill with ``source='legacy_snapshot'``).
    The original key is never lost: ``old_key`` plus the linked revision snapshot.
    """

    SOURCE_CHOICES = [
        ('editor', 'Question editor'),
        ('generate_explanation', 'Generate explanation'),
        ('resolve_dispute', 'Resolve dispute'),
        ('review_queue', 'Answer-key review queue'),
        ('undo_revision', 'Undo to revision'),
        ('management_command', 'Management command'),
        ('legacy_snapshot', 'Recovered from revision history'),
        ('official_key', 'Official answer key (UPSC)'),
    ]
    EXPLANATION_ACTION_CHOICES = [('kept_stale', 'Kept (marked stale)'), ('replaced', 'Replaced'), ('cleared', 'Cleared')]
    RESCORE_CHOICES = [('pending', 'Pending'), ('done', 'Done'), ('skipped', 'Skipped')]
    # written by tests_engine.scoring.rescore_pending_key_changes (``affected``: {test_attempts, qbank_attempts}
    # the re-scoring changed)
    RESCORE_FIELDS = ('rescore_status', 'rescored_at', 'rescored_by', 'affected')

    question = models.ForeignKey(Question, on_delete=models.PROTECT, related_name='key_changes')
    old_key = models.CharField(max_length=1, blank=True, default='')
    new_key = models.CharField(max_length=1)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                   related_name='answer_key_changes')
    changed_at = models.DateTimeField(auto_now_add=True, db_index=True)
    source = models.CharField(max_length=24, choices=SOURCE_CHOICES)
    reason = models.TextField()
    # [{kind: passage|official_key|errata|guideline_url|note, source_sha256, source_title, edition, year, tier,
    #   page_start, page_end, page_label, chunk_key, quote, quote_sha256, supports_option}]
    evidence = models.JSONField(default=list, blank=True)
    audit_status_before = models.CharField(max_length=32, blank=True, default='')
    audit_id = models.IntegerField(null=True, blank=True, help_text='key_audit.QuestionAudit id at the time')
    suggestion = models.ForeignKey('questions.ExplanationSuggestion', on_delete=models.SET_NULL, null=True, blank=True,
                                   related_name='+')
    revision_snapshot = models.ForeignKey(QuestionRevisionSnapshot, on_delete=models.SET_NULL, null=True, blank=True,
                                          related_name='+')
    explanation_action = models.CharField(max_length=12, choices=EXPLANATION_ACTION_CHOICES, blank=True, default='')
    affected = models.JSONField(default=dict, blank=True,
                                help_text='{qbank_attempts, test_responses, mistake_entries, flashcards}')
    rescore_status = models.CharField(max_length=8, choices=RESCORE_CHOICES, default='pending')
    rescored_at = models.DateTimeField(null=True, blank=True)
    rescored_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                    related_name='+')

    class Meta:
        ordering = ['-changed_at']
        indexes = [models.Index(fields=['question', '-changed_at'], name='q_keychange_question')]

    def save(self, *args, **kwargs):
        if self.pk is not None and not self._state.adding:
            update_fields = kwargs.get('update_fields')
            if not update_fields or not set(update_fields) <= set(self.RESCORE_FIELDS):
                raise ValueError('AnswerKeyChange is immutable; only the rescore_* fields may be updated.')
        return super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValueError('AnswerKeyChange rows are never deleted.')

    def __str__(self):
        return f'Q{self.question_id} key {self.old_key or "-"} -> {self.new_key} ({self.source})'


class ExplanationSuggestion(models.Model):
    """AI / extractive explanation suggestion for one selected option. A suggestion, never a source:
    nothing is written to the question until an admin saves it through ``questions.editorial``."""

    MODE_CHOICES = [('llm', 'LLM'), ('extractive', 'Extractive (offline)')]
    STATUS_CHOICES = [
        ('ok', 'Supported by evidence'),
        ('conflict', 'Evidence supports another option'),
        ('insufficient_evidence', 'Insufficient evidence'),
        ('image_context_missing', 'Image context missing'),
        ('failed', 'Failed'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='explanation_suggestions')
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                     related_name='+')
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    for_key = models.CharField(max_length=1)
    stored_key = models.CharField(max_length=1, blank=True, default='')
    draft_stem_hash = models.CharField(max_length=64, blank=True, default='')
    used_draft = models.BooleanField(default=False)
    mode = models.CharField(max_length=12, choices=MODE_CHOICES)
    provider = models.CharField(max_length=80, blank=True, default='')
    model = models.CharField(max_length=120, blank=True, default='')
    prompt_version = models.ForeignKey('questions.AdminAIPromptVersion', on_delete=models.SET_NULL, null=True, blank=True,
                                       related_name='+')
    status = models.CharField(max_length=24, choices=STATUS_CHOICES)
    fields = models.JSONField(default=dict, blank=True)            # explanation, why_correct, why_wrong_x, ...
    field_citations = models.JSONField(default=dict, blank=True)   # {why_correct: ['P1', 'P2']}
    citations = models.JSONField(default=list, blank=True)         # resolved passages only
    dropped_claims = models.JSONField(default=list, blank=True)    # unresolved citations / invented references
    option_evidence = models.JSONField(default=dict, blank=True)   # {A: {score, passage_ids}}
    conflict = models.JSONField(null=True, blank=True)             # {evidence_supports, selected, stored, margin, summary}
    image_context = models.JSONField(default=dict, blank=True)     # {required, available, missing_reason}
    evidence_run_id = models.IntegerField(null=True, blank=True, help_text='reference_corpus.EvidenceRun id')
    accepted_at = models.DateTimeField(null=True, blank=True)
    accepted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                    related_name='+')

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['question', '-created_at'], name='q_suggestion_question')]

    def __str__(self):
        return f'Suggestion {self.id} Q{self.question_id} for {self.for_key}: {self.status}'


class TopicNoteSource(models.Model):
    """A PYQ cited by a built topic note, with the key status it had at build time."""

    note = models.ForeignKey(TopicNote, on_delete=models.CASCADE, related_name='sources')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='topic_note_sources')
    key_status = models.CharField(max_length=12)       # verified | provisional | excluded
    reason = models.CharField(max_length=48, blank=True, default='')
    answer_at_build = models.CharField(max_length=1, blank=True, default='')
    cited = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['note', 'question'], name='uniq_topic_note_source')]
        indexes = [models.Index(fields=['question'], name='q_notesource_question')]


class QuestionAttemptLog(models.Model):
    """Append-only log of question-bank / practice answers (QuestionAttempt keeps only the latest pick).
    Powers per-option answer distribution and per-question attempt history."""

    SOURCE_CHOICES = [('bank', 'Question bank'), ('practice', 'Practice'), ('backfill', 'Backfill')]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='attempt_log')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='attempt_log')
    selected_answer = models.CharField(max_length=1)
    is_correct = models.BooleanField(null=True, blank=True, help_text='None = the question had no valid key')
    source = models.CharField(max_length=12, choices=SOURCE_CHOICES)
    time_spent_seconds = models.PositiveIntegerField(default=0)
    is_first = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'question', 'created_at'], name='q_attemptlog_user_q'),
            models.Index(fields=['question', 'is_first'], name='q_attemptlog_first'),
        ]



class ExplanationBatchRun(models.Model):
    """One batch of AI explanations (questions.explanation_batch): which questions, who started it, when.
    Progress is the status of its items; a run can be continued any time (no question is processed twice)."""

    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                   related_name='+')
    scope = models.JSONField(default=dict, blank=True, help_text='{exam_type, years, include_stale, limit}')
    note = models.CharField(max_length=200, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'Explanation batch {self.pk} ({self.created_at:%Y-%m-%d})'


class ExplanationBatchItem(models.Model):
    """One question of a run: its checkpoint (status) and its claim (claimed_until), so an interrupted run resumes
    where it stopped and two workers never process the same question."""

    STATUS_CHOICES = [
        ('queued', 'Queued'),
        ('claimed', 'Being generated'),
        ('done', 'Explanation saved (AI-generated, to review)'),
        ('disagrees', 'AI chose another answer than the key (not saved)'),
        ('invalid', 'AI output unusable (not saved)'),
        ('failed', 'No AI provider answered (gave up)'),
        ('skipped', 'Skipped (changed since queued / figure / has an explanation now)'),
    ]

    run = models.ForeignKey(ExplanationBatchRun, on_delete=models.CASCADE, related_name='items')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='explanation_batch_items')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='queued', db_index=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    claimed_until = models.DateTimeField(null=True, blank=True)
    key = models.CharField(max_length=1, blank=True, help_text='The answer key when queued')
    stem_hash = models.CharField(max_length=64, blank=True, help_text='content_hashes.stem_hash when queued')
    detail = models.CharField(max_length=300, blank=True)
    provider = models.CharField(max_length=60, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['pk']
        constraints = [models.UniqueConstraint(fields=['run', 'question'], name='uniq_expl_batch_item')]
        indexes = [models.Index(fields=['run', 'status'], name='q_explbatch_run_status')]

    def __str__(self):
        return f'Batch {self.run_id} Q{self.question_id}: {self.status}'
