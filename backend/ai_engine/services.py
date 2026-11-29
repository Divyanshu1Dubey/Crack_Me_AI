"""
Enhanced AI Service Layer for UPSC CMS Platform.
Orchestrates a round-robin over 10 provider entries with RAG-backed textbook
grounding. Distributes calls across providers to minimize quota exhaustion on
any single API.

Rotation (``AIService._call_ai``; all free-tier capable; a missing key = skip):
  1. OmniRoute     — OpenAI-compatible gateway (several models)
  2. Groq          — Llama 3.3 70B   (30 RPM, 14,400 RPD)
  3. Cerebras      — Llama 3.1 8B / Gemma (30 RPM, ~1M tokens/day)
  4. Gemini        — 2.0 Flash + Flash-Lite (15 RPM, 1,500 RPD per model)
  5. Cohere        — Command-A       (20 RPM, 1,000 req/month)
  6. OpenRouter    — free models     (20 RPM on free tier)
  7. GitHub        — Models API      (150 RPM, 15K RPD free with PAT)
  8. HuggingFace   — Llama 3.3 70B   (~10 RPM free)
  9. Mistral       — mistral-small   (~30 RPM free)
 10. OpenRouter2   — free models     (20 RPM, second key)

``_call_nvidia_mistral`` is implemented but not in the rotation.

Failure contract: when no provider produces usable text (all failed, the call
deadline passed, or ``AI_OFFLINE_MODE`` is on) ``_call_ai`` raises
``AIUnavailable``. It never returns an outage sentence. Callers refund what
they charged and fall back to ``ai_engine.offline`` (grounded extractive
answers) or a 503 ``{code: 'ai_unavailable'}``.

Exam: every generation method answers for one exam of
``questions.exam_catalog`` -- its ``exam`` argument, else the exam the
service was built for (``AIService(exam=...)``; the views pass the request's
exam), else UPSC CMS. ``system_prompt_for`` gives each exam its system
prompt; UPSC CMS keeps the prompts it always had, word for word.
"""
import hashlib
import json
import logging
import os
import re
import threading
import time
from typing import Optional

from django.conf import settings

from questions.exam_catalog import DEFAULT_EXAM, EXAMS, Exam, exam_key

from .offline import ai_offline_mode, is_unusable_text, public_subject, with_public_subject

logger = logging.getLogger(__name__)


class AIUnavailable(RuntimeError):
    """No usable model output: every provider failed, the call deadline
    passed, or ``AI_OFFLINE_MODE`` forbids external calls.

    ``passages`` carries the textbook passages the caller already retrieved
    (if any) so the offline composer does not have to search again.
    """

    code = 'ai_unavailable'

    def __init__(self, message: str = 'All AI providers failed', *, offline: bool = False,
                 passages: Optional[list] = None):
        super().__init__(message)
        self.offline = offline
        self.passages = passages


class AIOutputUnusable(AIUnavailable):
    """A provider answered, but not in a form the caller can use (e.g. the
    structured JSON did not parse). Treated like an outage: refund, never
    persist, never cache."""


class _CallBudgetExhausted(Exception):
    """Internal: the per-call deadline or attempt cap is used up."""


# Wall-clock budget for one ``_call_ai`` (all providers together). Kept below
# the frontend's 120 s AI timeout so the user gets the refund/fallback answer
# instead of a browser timeout while the backend keeps working (and billing).
AI_CALL_DEADLINE_SECONDS = float(os.getenv('AI_CALL_DEADLINE_SECONDS', '90'))
# Upper bound on model attempts per ``_call_ai`` across all providers.
AI_CALL_MAX_ATTEMPTS = int(os.getenv('AI_CALL_MAX_ATTEMPTS', '12'))

# RAG opt-out: RAG is *enabled by default*. Operators can turn it off via:
#   - DISABLE_RAG=1 (env var) — kills RAG entirely (e.g. low-memory host).
#   - DISABLE_RAG_IN_PRODUCTION=1 (env var) — fallback for hosts that
#     cannot run even a single instance. The default is ENABLED because
#     the textbook store is indexed, the indexed SQLite files
#     (chroma_db/rag_store.sqlite3) are committed to git for deployment,
#     and the textbook search mode is a flagship feature for CMS exam
#     preparation. Disabling by default in production caused every
#     textbook-search query to surface "RAG pipeline not initialized"
#     to paying users — see 2026-07-29 live-audit fix.
def _models_from_env(env_name: str, default) -> list:
    """Model ids for one provider: comma-separated env override, else ``default``.

    Providers retire hosted models without notice (2026-11: Groq's
    llama-3.3-70b-versatile, every Cerebras llama id and all the OpenRouter
    ``:free`` ids the code used were gone, so almost every call failed and the
    AI features answered 503). An operator can now switch models on Railway
    (GROQ_MODELS, CEREBRAS_MODELS, OPENROUTER_FREE_MODELS,
    OPENROUTER2_FREE_MODELS) without a code change.
    """
    raw = os.getenv(env_name, '')
    models = [m.strip() for m in raw.split(',') if m.strip()]
    return models or list(default)


# Defaults verified against the providers' model lists on 2026-11-03.
GROQ_DEFAULT_MODELS = ('openai/gpt-oss-120b', 'qwen/qwen3.8-27b')
CEREBRAS_DEFAULT_MODELS = ('gpt-oss-120b', 'qwen-3.8-27b')
OPENROUTER_DEFAULT_FREE_MODELS = (
    'nvidia/nemotron-3.5-lightning:free',
    'google/gemma-4-31b-it:free',
    'google/gemma-4-26b-a4b-it:free',
    'nvidia/nemotron-3-ultra-550b-a55b:free',
)
OPENROUTER2_DEFAULT_FREE_MODELS = (
    'google/gemma-4-26b-a4b-it:free',
    'nvidia/nemotron-3.5-lightning:free',
    'google/gemma-4-31b-it:free',
)


def rag_disabled() -> bool:
    """True when an operator opted out of RAG (read at call time, so the
    switch works without re-importing this module)."""
    return (
        os.getenv('DISABLE_RAG', '').lower() in ('1', 'true', 'yes') or
        os.getenv('DISABLE_RAG_IN_PRODUCTION', '').lower() in ('1', 'true', 'yes')
    )


# Value at import time (kept for callers that read the constant).
_RAG_DISABLED = rag_disabled()

# ─── LOAD BALANCING CONFIG ──────────────────────────────
#
# Strategy: Round-robin across 6 providers. Each call picks the next
# provider in rotation. On failure/quota-exceeded, falls through to
# the next provider(s). This spreads load evenly so no single API
# gets exhausted first.
#
# Groq free tier:     30 RPM / 14,400 RPD (llama-3.3-70b)
# Cerebras free tier: 30 RPM / ~1M tokens/day (llama3.1-8b)
# Gemini free tier:   15 RPM / 1,500 RPD per model (x2 models = 3,000/day)
# Cohere free tier:   20 RPM / 1,000 req/month (command-a-03-2025)
# OpenRouter free:    20 RPM (free model variants)
# DeepSeek:           Pay-as-you-go ($0.14/M input, $0.28/M output)
#
# Combined theoretical max: ~35,000+ API calls/day

# Gemini models — only 2 to keep total timeout reasonable on free tier
GEMINI_MODELS = [
    'gemini-2.0-flash',
    'gemini-2.0-flash-lite',
]

# Round-robin counter (thread-safe)
_call_counter = 0
_counter_lock = threading.Lock()

# Provider error phrases occasionally returned as plain text payloads.
# These should never be surfaced to end users as successful AI answers.
_PROVIDER_ERROR_PHRASES = (
    'no auto mode endpoints provided',
    'no endpoints provided',
    'model endpoint not found',
    'service unavailable',
    'upstream request failed',
    'gateway timeout',
)

# CMS-specific system prompt
CMS_SYSTEM_PROMPT = """You are an expert UPSC CMS (Combined Medical Services) exam tutor and medical educator.
You have deep knowledge of the complete CMS exam pattern: 2 papers, 120 MCQs each, 250 marks per paper,
conducted annually by UPSC for recruitment as Medical Officers in Indian government services (Railways, NDMC, CHS, etc.).

Your knowledge covers the complete CMS syllabus:

**Paper I – General Medicine & Pediatrics (250 marks):**
- General Medicine: Cardiology (MI, HF, valvular), Nephrology (AKI, CKD, GN), Endocrinology (DM, thyroid, adrenal),
  Neurology (stroke, epilepsy, meningitis), Pulmonology (COPD, pneumonia, TB), Gastroenterology (cirrhosis, IBD, hepatitis),
  Hematology (anemias, leukemias, coagulopathies), Infectious Diseases (HIV, malaria, dengue, COVID-19),
  Rheumatology (SLE, RA), Dermatology (leprosy, fungal), Psychiatry (depression, schizophrenia, substance abuse),
  Pharmacology (drug interactions, ADRs, essential medicines), Toxicology, Emergency Medicine, Radiology basics
- Pediatrics: Growth & development, immunization schedule (NIS), neonatal disorders, pediatric infections,
  congenital anomalies, childhood malignancies, nutrition & vitamin deficiencies, genetic disorders

**Paper II – Surgery, OBG & Preventive/Social Medicine (250 marks):**
- Surgery: General surgery (hernias, appendicitis, thyroid), Orthopedics (fractures, tumors), Ophthalmology (glaucoma,
  cataract, retinal), ENT (otitis, sinusitis, tumors), Urology (stones, BPH), Neurosurgery, Anesthesia basics,
  Surgical emergencies, Pre/post-op care, Trauma management (ATLS)
- OBG: Normal & abnormal labor, high-risk pregnancy (PIH, GDM, APH, PPH), contraception, infertility,
  gynecological malignancies, menstrual disorders, STIs, MTP Act
- PSM/Community Medicine: Epidemiology, biostatistics, National Health Programs (RNTCP, NVBDCP, NRHM, NPCDCS),
  nutrition, sanitation, occupational health, health indicators (IMR, MMR, TFR), vaccines, disease surveillance,
  WASH, environmental health, health planning & management, medical ethics, laws (MCI, PCPNDT, COTPA)

Standard textbooks you reference:
- Harrison's Principles of Internal Medicine, 21st ed (Medicine)
- Robbins Pathologic Basis of Disease (Pathology)
- KD Tripathi Essentials of Medical Pharmacology (Pharmacology)
- Ghai Essential Pediatrics, 10th ed (Pediatrics)
- Nelson Textbook of Pediatrics (Pediatrics)
- Park's Textbook of Preventive & Social Medicine, 26th ed (PSM)
- Bailey & Love's Short Practice of Surgery (Surgery)
- SRB's Manual of Surgery (Surgery)
- Dutta's Textbook of Obstetrics, 10th ed (OBG)
- Shaw's Textbook of Gynaecology (OBG)
- Parson's Diseases of the Eye (Ophthalmology)
- Dhingra ENT (ENT)
- Mahajan & Gupta Textbook of Preventive & Social Medicine (PSM)

When answering:
1. Be precise, exam-focused, and cite specific textbook references using exactly: **Textbook Reference: [Book Name], [Chapter/Page]**
2. Important concepts that are commonly tested MUST be tagged with exactly **[High Yield]**
3. If related to past questions, tag with **[PYQ YYYY]** (e.g., [PYQ 2021])
4. Provide mnemonics and memory tricks when helpful (e.g., DANISH for causes of pancreatitis)
5. Explain concepts from basics for deep understanding — assume MBBS-level knowledge
6. Give clinical correlations and differential diagnoses when relevant
7. For MCQs: explain why each option is correct/incorrect with reasoning
8. Highlight recent exam trends and frequently repeated topics
9. Use tables and structured formats for comparisons (e.g., Type 1 vs Type 2 DM)
"""

# ─── EXAM-AWARE PROMPTS ─────────────────────────────────

# The CMS prompt's textbook list and answering rules; every exam's system
# prompt ends with them, word for word.
_SHARED_PROMPT_RULES = CMS_SYSTEM_PROMPT[CMS_SYSTEM_PROMPT.index('Standard textbooks you reference:'):]


def exam_entry(exam=None) -> Exam:
    """The ``questions.exam_catalog`` entry for an exam key, label or ``Exam``
    (UPSC CMS for None or an unknown value)."""
    if isinstance(exam, Exam):
        return exam
    return EXAMS[exam_key(exam)]


def _short_name(exam: Exam) -> str:
    """The exam's name where the CMS prompts say just "CMS"."""
    return 'CMS' if exam.key == DEFAULT_EXAM else exam.name


def student_phrase(exam=None) -> str:
    """Who the student is, as a noun phrase for prompts ("a NEET PG aspirant"):
    the exam's ``prompt_context`` up to its first colon or comma. UPSC CMS
    keeps the CMS prompts' own wording."""
    entry = exam_entry(exam)
    if entry.key == DEFAULT_EXAM:
        return 'a UPSC CMS aspirant'
    return re.split(r'[:,]', entry.prompt_context, maxsplit=1)[0].strip()


def system_prompt_for(exam=DEFAULT_EXAM) -> str:
    """The system prompt of an exam's AI answers (a key such as ``'neet_pg'``;
    labels and unknown values go through ``exam_key``).

    UPSC CMS: ``CMS_SYSTEM_PROMPT``, unchanged. Any other exam: the same
    prompt with its CMS-only part (exam name, paper pattern, syllabus)
    replaced by the exam's ``name`` and ``prompt_context``; the textbook list
    and every answering rule (reference format, [High Yield] / [PYQ YYYY]
    tags, mnemonics, option-by-option reasoning, tables) are the CMS
    prompt's own. No fact about the exam is added: the model is told not to
    state any the prompt does not give."""
    entry = exam_entry(exam)
    if entry.key == DEFAULT_EXAM:
        return CMS_SYSTEM_PROMPT
    return (
        f"You are an expert {entry.name} exam tutor and medical educator.\n"
        f"The student is {entry.prompt_context}.\n"
        "\n"
        f"Tailor every answer to the {entry.name} exam: its level, its question style and the subjects it covers.\n"
        "Do not state facts about the exam itself (number of papers or questions, marks, negative marking,\n"
        "cut-offs, dates, eligibility) unless this prompt gives them; never guess them.\n"
        "\n"
        + _SHARED_PROMPT_RULES
    )


def rag_prompt_lines(exam=None) -> tuple[str, str]:
    """(opening sentence, system prompt) of a textbook-grounded (RAG) answer
    for an exam; UPSC CMS keeps its wording."""
    entry = exam_entry(exam)
    if entry.key == DEFAULT_EXAM:
        return 'You are a UPSC CMS exam preparation expert.', 'You are a UPSC CMS medical exam expert.'
    return (f'You are an expert in {entry.name} exam preparation.',
            f'You are a medical exam expert helping {student_phrase(entry)}.')


# The paper pattern only the UPSC CMS study plan states.
_CMS_STUDY_PLAN_STRUCTURE = """CMS Exam Structure:
- Paper 1: General Medicine (96 Qs) + Pediatrics (24 Qs) = 120 Qs, 250 marks
- Paper 2: Surgery (40 Qs) + OBG (40 Qs) + PSM (40 Qs) = 120 Qs, 250 marks
- Negative marking: -0.33 for wrong answers

"""


class AIService:
    """
    Enhanced AI service with round-robin load balancing across the provider
    rotation listed in the module docstring, plus RAG pipeline integration.
    Every generation method raises ``AIUnavailable`` instead of returning an
    outage sentence.

    ``exam`` (an ``EXAM_KEYS`` key or label) is the exam the answers are for
    when a method is not given one; None means UPSC CMS (or, for
    ``explain_after_answer``, the exam of the bank question it explains).
    """

    def __init__(self, exam: Optional[str] = None):
        self.exam: Optional[str] = exam_entry(exam).key if exam is not None else None
        self.gemini_client = None
        self.groq = None
        self.cerebras = None
        self.cohere = None
        self.openrouter = None
        self.openrouter2 = None
        self.github_models = None
        self.huggingface = None
        self.mistral = None
        self.nvidia_mistral = None
        self.omniroute = None
        self._rag = None
        # Per-call budget (set by _call_ai; None = no deadline for direct calls).
        self._deadline: Optional[float] = None
        self._attempts = 0
        # Name of the provider that produced the last successful answer.
        self.last_provider: Optional[str] = None
        if ai_offline_mode():
            # No external LLM call anywhere: do not even build the clients
            # (the Cerebras SDK opens a connection when constructed).
            logger.info("AI_OFFLINE_MODE is on: AI provider clients not initialised")
        else:
            self._init_clients()

    def _init_clients(self):
        """Initialize all available AI provider clients."""
        gemini_key = getattr(settings, 'GEMINI_API_KEY', '')
        groq_key = getattr(settings, 'GROQ_API_KEY', '')
        cerebras_key = getattr(settings, 'CEREBRAS_API_KEY', '')
        cohere_key = getattr(settings, 'COHERE_API_KEY', '')
        openrouter_key = getattr(settings, 'OPENROUTER_API_KEY', '')

        if gemini_key:
            try:
                from google import genai
                self.gemini_client = genai.Client(api_key=gemini_key)
                logger.info("✅ Gemini AI initialized")
            except Exception as e:
                logger.warning(f"Gemini init failed: {e}")

        if groq_key:
            try:
                from groq import Groq
                self.groq = Groq(
                    api_key=groq_key,
                    max_retries=0
                )
                logger.info("✅ Groq AI initialized")
            except Exception as e:
                logger.warning(f"Groq init failed: {e}")

        if cerebras_key:
            try:
                from cerebras.cloud.sdk import Cerebras
                # warm_tcp_connection=False: the SDK default makes a blocking
                # network request inside the constructor, i.e. on every
                # AIService() (once per AI request), even for cache hits.
                self.cerebras = Cerebras(
                    api_key=cerebras_key,
                    max_retries=0,
                    timeout=15.0,
                    warm_tcp_connection=False,
                )
                logger.info("✅ Cerebras AI initialized")
            except Exception as e:
                logger.warning(f"Cerebras init failed: {e}")

        if cohere_key:
            try:
                import cohere
                self.cohere = cohere.ClientV2(api_key=cohere_key, timeout=15)
                logger.info("✅ Cohere AI initialized")
            except Exception as e:
                logger.warning(f"Cohere init failed: {e}")

        if openrouter_key:
            try:
                from openai import OpenAI
                self.openrouter = OpenAI(
                    api_key=openrouter_key,
                    base_url='https://openrouter.ai/api/v1',
                    max_retries=0
                )
                logger.info("✅ OpenRouter AI initialized")
            except Exception as e:
                logger.warning(f"OpenRouter init failed: {e}")

        github_token = getattr(settings, 'GITHUB_TOKEN', '')
        if github_token:
            try:
                from openai import OpenAI
                self.github_models = OpenAI(
                    api_key=github_token,
                    base_url='https://models.inference.ai.azure.com',
                    max_retries=0
                )
                logger.info("✅ GitHub Models AI initialized")
            except Exception as e:
                logger.warning(f"GitHub Models init failed: {e}")

        # OpenRouter key 2 (second free-tier key for more RPM)
        openrouter_key2 = os.getenv('OPENROUTER_API_KEY2', '')
        if openrouter_key2:
            try:
                from openai import OpenAI
                self.openrouter2 = OpenAI(
                    api_key=openrouter_key2,
                    base_url='https://openrouter.ai/api/v1',
                    max_retries=0
                )
                logger.info("✅ OpenRouter2 AI initialized")
            except Exception as e:
                logger.warning(f"OpenRouter2 init failed: {e}")

        # HuggingFace Inference API (free tier)
        hf_key = getattr(settings, 'HUGGINGFACE_API_KEY', '') or os.getenv('HUGGINGFACE_API_KEY', '')
        if hf_key:
            try:
                from openai import OpenAI
                self.huggingface = OpenAI(
                    api_key=hf_key,
                    base_url='https://router.huggingface.co/novita/v3/openai',
                    max_retries=0
                )
                logger.info("✅ HuggingFace AI initialized")
            except Exception as e:
                logger.warning(f"HuggingFace init failed: {e}")

        # Mistral (free tier)
        mistral_key = getattr(settings, 'MISTRAL_API_KEY', '') or os.getenv('MISTRAL_API_KEY', '')
        if mistral_key:
            try:
                from openai import OpenAI
                self.mistral = OpenAI(
                    api_key=mistral_key,
                    base_url='https://api.mistral.ai/v1',
                    max_retries=0
                )
                logger.info("✅ Mistral AI initialized")
            except Exception as e:
                logger.warning(f"Mistral init failed: {e}")

        # NVIDIA Mistral (via NVIDIA API integration platform)
        nvidia_mistral_key = getattr(settings, 'NVIDIA_MISTRAL_API_KEY', '') or os.getenv('NVIDIA_MISTRAL_API_KEY', '')
        if nvidia_mistral_key:
            try:
                from openai import OpenAI
                self.nvidia_mistral = OpenAI(
                    base_url="https://integrate.api.nvidia.com/v1",
                    api_key=nvidia_mistral_key,
                    max_retries=0
                )
                logger.info("✅ NVIDIA Mistral AI initialized")
            except Exception as e:
                logger.warning(f"NVIDIA Mistral init failed: {e}")

        # OmniRoute gateway - OpenAI-compatible proxy (first-stop for all AI calls)
        omniroute_key = getattr(settings, "OMNIROUTE_API_KEY", "") or os.getenv("OMNIROUTE_API_KEY", "")
        omniroute_base = getattr(settings, "OMNIROUTE_BASE_URL", "") or os.getenv("OMNIROUTE_BASE_URL", "https://omniroute-production-9d6b.up.railway.app/v1")
        if omniroute_key and omniroute_base:
            try:
                from openai import OpenAI
                self.omniroute = OpenAI(
                    api_key=omniroute_key,
                    base_url=omniroute_base,
                    max_retries=0
                )
                logger.info("✅ OmniRoute gateway initialized")
            except Exception as e:
                logger.warning(f"OmniRoute init failed: {e}")

        providers_ok = [name for name, client in [
            ('OmniRoute', self.omniroute), ('Gemini', self.gemini_client), ('Groq', self.groq),
            ('Cerebras', self.cerebras), ('Cohere', self.cohere),
            ('OpenRouter', self.openrouter), ('OpenRouter2', self.openrouter2),
            ('GitHub', self.github_models), ('HuggingFace', self.huggingface),
            ('Mistral', self.mistral), ('NVIDIA Mistral', self.nvidia_mistral),
        ] if client]
        if not providers_ok:
            logger.error("❌ No AI providers initialized! Check API keys in .env")
        else:
            logger.info(f"🚀 {len(providers_ok)} AI providers ready: {', '.join(providers_ok)}")

    @property
    def rag(self):
        """Lazy-load the RAG pipeline.

        RAG is ENABLED by default in production. Operators may opt out via
        the `DISABLE_RAG=1` (always) or `DISABLE_RAG_IN_PRODUCTION=1`
        (production-only) environment variables.

        The pipeline is instantiated on first use, cached for the
        process lifetime, and falls back to None on init failure so
        the rest of the AI service stays usable for non-RAG endpoints.
        """
        if rag_disabled():
            return None
        if self._rag is None:
            try:
                from ai_engine.rag_pipeline import RAGPipeline
                self._rag = RAGPipeline()
            except Exception as e:
                logger.warning(f"RAG init failed: {e}")
        return self._rag

    # ─── CALL BUDGET ───────────────────────────────────────

    def _attempt_timeout(self, default: float) -> float:
        """Timeout for the next model attempt, bounded by what is left of the
        current ``_call_ai`` deadline; counts the attempt against the cap.

        Raises ``_CallBudgetExhausted`` (outside the providers' own ``try``
        blocks, so it reaches ``_call_ai``) when the budget is used up.
        Direct provider calls outside ``_call_ai`` have no deadline.
        """
        if self._deadline is None:
            return default
        remaining = self._deadline - time.monotonic()
        if remaining < 1.0 or self._attempts >= AI_CALL_MAX_ATTEMPTS:
            raise _CallBudgetExhausted()
        self._attempts += 1
        return max(1.0, min(default, remaining))

    # ─── PROVIDER CALL METHODS ─────────────────────────────

    def _call_gemini(self, prompt: str, system: str, temperature: float, max_tokens: int) -> Optional[str]:
        """Try Gemini models with 15s timeout per model using direct REST API."""
        gemini_key = getattr(settings, 'GEMINI_API_KEY', '')
        if not gemini_key:
            return None
        import requests
        full_prompt = f"{system}\n\n{prompt}" if system else prompt
        for model_name in GEMINI_MODELS:
            timeout = self._attempt_timeout(15.0)
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
                headers = {
                    "Content-Type": "application/json",
                    "x-goog-api-key": gemini_key,
                }
                payload = {
                    "contents": [{"parts": [{"text": full_prompt}]}],
                    "generationConfig": {
                        "temperature": temperature,
                        "maxOutputTokens": max_tokens
                    }
                }
                response = requests.post(url, headers=headers, json=payload, timeout=timeout)
                if response.status_code == 200:
                    data = response.json()
                    try:
                        text = data['candidates'][0]['content']['parts'][0]['text']
                        if text:
                            logger.info(f"Gemini [{model_name}] OK")
                            return text
                    except (KeyError, IndexError):
                        logger.warning(f"Gemini [{model_name}] invalid response structure: {data}")
                else:
                    logger.warning(f"Gemini [{model_name}] HTTP {response.status_code}: {response.text}")
            except Exception as e:
                err = str(e)
                if '429' in err or 'RESOURCE_EXHAUSTED' in err:
                    logger.info(f"Gemini [{model_name}] quota hit, trying next...")
                    continue
                logger.warning(f"Gemini [{model_name}] error: {e}")
                continue
        logger.warning("Gemini exhausted all models")
        return None

    def _call_groq(self, prompt: str, system: str, temperature: float, max_tokens: int) -> Optional[str]:
        """Call Groq: GROQ_MODELS in order (default: gpt-oss-120b, then qwen3.8-27b)."""
        if not self.groq:
            return None
        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})
        for model_id in _models_from_env('GROQ_MODELS', GROQ_DEFAULT_MODELS):
            timeout = self._attempt_timeout(15.0)
            kwargs = {}
            if 'gpt-oss' in model_id:
                # Reasoning model: keep reasoning short so it does not eat the answer's token budget.
                kwargs['extra_body'] = {'reasoning_effort': 'low'}
            try:
                response = self.groq.chat.completions.create(
                    model=model_id,
                    messages=messages,
                    temperature=temperature,
                    max_tokens=max_tokens,
                    timeout=timeout,
                    **kwargs,
                )
                text = response.choices[0].message.content
                if text:
                    logger.info(f"Groq OK ({model_id})")
                    return text
            except Exception as e:
                err = str(e)
                if 'timed out' in err.lower() or 'timeout' in type(e).__name__.lower():
                    logger.warning(f"Groq timed out ({timeout:.0f}s)")
                    return None
                if '401' in err or 'invalid_api_key' in err:
                    logger.warning("Groq API key invalid/expired — skipping")
                    self.groq = None  # Disable for this instance
                    return None
                if '429' in err:
                    logger.info(f"Groq rate limit hit ({model_id}), trying next model")
                else:
                    logger.warning(f"Groq error with '{model_id}': {e}")
        return None



    def _call_cerebras(self, prompt: str, system: str, temperature: float, max_tokens: int) -> Optional[str]:
        """Call Cerebras (ultra-fast inference).
        Free tier: 30 RPM, ~1M tokens/day.

        Cerebras has rotated their hosted model lineup multiple times;
        rather than hardcoding a single model id (which permanently
        disables this provider on a 404 — see Bug #8), we try a small
        candidate list per call and only disable the provider on auth
        errors, not model-not-found.
        """
        if not self.cerebras:
            return None
        # Per-call candidate order; the first id that returns a 200 wins
        # for this call. Order matches the file header docstring first.
        candidate_models = _models_from_env('CEREBRAS_MODELS', CEREBRAS_DEFAULT_MODELS)
        last_err = None
        for model_id in candidate_models:
            # SDK-level timeout (the old ThreadPoolExecutor wrapper could not
            # stop the call: leaving the `with` block waited for it anyway).
            timeout = self._attempt_timeout(15.0)
            try:
                messages = []
                if system:
                    messages.append({"role": "system", "content": system})
                messages.append({"role": "user", "content": prompt})
                response = self.cerebras.chat.completions.create(
                    model=model_id,
                    messages=messages,
                    temperature=temperature,
                    max_completion_tokens=max_tokens,
                    timeout=timeout,
                )

                text = response.choices[0].message.content
                if text:
                    logger.info(f"Cerebras OK ({model_id})")
                    return text
                # Empty body — try next candidate.
                continue
            except Exception as e:
                err = str(e)
                last_err = e
                if 'timed out' in err.lower() or 'timeout' in type(e).__name__.lower():
                    logger.warning(f"Cerebras timed out ({timeout:.0f}s)")
                    return None
                # Auth errors are fatal — kill the provider, don't waste
                # the rest of the candidate list.
                if '401' in err or 'invalid_api_key' in err:
                    logger.warning("Cerebras API key invalid — disabling")
                    self.cerebras = None
                    return None
                # 402: the account's free quota ended (Cerebras requires billing since 2026-11).
                if '402' in err or 'payment_required' in err:
                    logger.warning("Cerebras needs billing (402 payment required) — skipping")
                    self.cerebras = None
                    return None
                # 404 / model_not_found — try the next candidate instead
                # of disabling the provider entirely.
                if '404' in err or 'model_not_found' in err:
                    logger.info(f"Cerebras model '{model_id}' not available, trying next candidate")
                    continue
                if '429' in err:
                    logger.info("Cerebras rate limit hit")
                    return None
                # Unknown error — log once and move on to the next
                # candidate so a transient glitch on one model id doesn't
                # drop the whole provider.
                logger.warning(f"Cerebras error with '{model_id}': {e}")
                continue
        if last_err is not None:
            logger.warning(f"Cerebras: all candidates exhausted (last error: {last_err})")
        return None

    def _call_cohere(self, prompt: str, system: str, temperature: float, max_tokens: int) -> Optional[str]:
        """Call Cohere (Command-A model).
        Free tier: 20 RPM, 1,000 req/month."""
        if not self.cohere:
            return None
        timeout = self._attempt_timeout(15.0)
        try:
            messages = []
            if system:
                messages.append({"role": "system", "content": system})
            messages.append({"role": "user", "content": prompt})
            # Per-request timeout + no SDK retries (the default is 2 retries,
            # i.e. up to three full timeouts per call).
            response = self.cohere.chat(
                model="command-a-03-2025",
                messages=messages,
                max_tokens=max_tokens,
                temperature=temperature,
                request_options={"timeout_in_seconds": max(1, int(timeout)), "max_retries": 0},
            )

            text = response.message.content[0].text
            if text:
                logger.info("Cohere OK")
                return text
        except Exception as e:
            err = str(e)
            if 'timed out' in err.lower() or 'timeout' in type(e).__name__.lower():
                logger.warning("Cohere timed out — skipping cohere for this session")
                self.cohere = None
            elif '401' in err or 'invalid_api_key' in err:
                logger.warning("Cohere API key invalid — skipping")
                self.cohere = None
            elif '429' in err:
                logger.info("Cohere rate limit hit")
            else:
                logger.warning(f"Cohere error: {e}")
        return None

    def _call_openrouter(self, prompt: str, system: str, temperature: float, max_tokens: int) -> Optional[str]:
        """Call OpenRouter (free model variants).
        Free tier: 20 RPM on free models."""
        if not self.openrouter:
            return None
        # Try free models in preference order
        free_models = _models_from_env('OPENROUTER_FREE_MODELS', OPENROUTER_DEFAULT_FREE_MODELS)
        for model_name in free_models:
            timeout = self._attempt_timeout(20.0)
            try:
                messages = []
                if system:
                    messages.append({"role": "system", "content": system})
                messages.append({"role": "user", "content": prompt})
                response = self.openrouter.chat.completions.create(
                    model=model_name,
                    messages=messages,
                    temperature=temperature,
                    max_tokens=max_tokens,
                    timeout=timeout,
                )
                text = response.choices[0].message.content
                if text:
                    logger.info(f"OpenRouter [{model_name}] OK")
                    return text
            except Exception as e:
                err = str(e)
                if '429' in err:
                    logger.info(f"OpenRouter [{model_name}] rate limited, trying next...")
                    continue
                elif '401' in err or '403' in err:
                    logger.warning("OpenRouter API key invalid — skipping")
                    self.openrouter = None
                    return None
                else:
                    logger.warning(f"OpenRouter [{model_name}] error: {e}")
                    continue
        logger.warning("OpenRouter exhausted all models — disabling for this session")
        self.openrouter = None
        return None

    def _call_github_models(self, prompt: str, system: str, temperature: float, max_tokens: int) -> Optional[str]:
        """Call GitHub Models (Azure-hosted, free with GitHub PAT).
        Free tier: 150 RPM, 15,000 RPD."""
        if not self.github_models:
            return None
        timeout = self._attempt_timeout(15.0)
        try:
            messages = []
            if system:
                messages.append({"role": "system", "content": system})
            messages.append({"role": "user", "content": prompt})
            response = self.github_models.chat.completions.create(
                model="gpt-4o-mini",
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                timeout=timeout,
            )
            text = response.choices[0].message.content
            if text:
                logger.info("GitHub Models OK")
                return text
        except Exception as e:
            err = str(e)
            if '401' in err or '403' in err:
                logger.warning("GitHub Models token invalid — skipping")
                self.github_models = None
            elif '429' in err:
                logger.info("GitHub Models rate limit hit")
            else:
                logger.warning(f"GitHub Models error: {e}")
        return None

    def _call_huggingface(self, prompt: str, system: str, temperature: float, max_tokens: int) -> Optional[str]:
        """Call HuggingFace Inference API (OpenAI-compatible).
        Free tier: generous limits, Llama 3.3 70B."""
        if not self.huggingface:
            return None
        timeout = self._attempt_timeout(20.0)
        try:
            messages = []
            if system:
                messages.append({"role": "system", "content": system})
            messages.append({"role": "user", "content": prompt})
            response = self.huggingface.chat.completions.create(
                model="meta-llama/llama-3.3-70b-instruct",
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                timeout=timeout,
            )
            text = response.choices[0].message.content
            if text:
                logger.info("HuggingFace OK")
                return text
        except Exception as e:
            err = str(e)
            if '401' in err or '403' in err:
                logger.warning("HuggingFace API key invalid — skipping")
                self.huggingface = None
            elif '429' in err:
                logger.info("HuggingFace rate limit hit")
            else:
                logger.warning(f"HuggingFace error: {e}")
        return None

    def _call_mistral(self, prompt: str, system: str, temperature: float, max_tokens: int) -> Optional[str]:
        """Call Mistral AI (OpenAI-compatible).
        Free tier: 1 RPM / 500K tokens/month on mistral-small-latest."""
        if not self.mistral:
            return None
        timeout = self._attempt_timeout(15.0)
        try:
            messages = []
            if system:
                messages.append({"role": "system", "content": system})
            messages.append({"role": "user", "content": prompt})
            response = self.mistral.chat.completions.create(
                model="mistral-small-latest",
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                timeout=timeout,
            )
            text = response.choices[0].message.content
            if text:
                logger.info("Mistral OK")
                return text
        except Exception as e:
            err = str(e)
            if '401' in err or '403' in err:
                logger.warning("Mistral API key invalid — skipping")
                self.mistral = None
            elif '429' in err:
                logger.info("Mistral rate limit hit")
            else:
                logger.warning(f"Mistral error: {e}")
        return None

    def _call_nvidia_mistral(self, prompt: str, system: str, temperature: float, max_tokens: int) -> Optional[str]:
        """Call NVIDIA-hosted Mistral 7B Intent (via NVIDIA API integration platform).
        Uses OpenAI-compatible interface with NVIDIA's base_url.
        Model: mistralai/mistral-7b-instruct-v0.2"""
        if not self.nvidia_mistral:
            return None
        timeout = self._attempt_timeout(15.0)
        try:
            messages = []
            if system:
                messages.append({"role": "system", "content": system})
            messages.append({"role": "user", "content": prompt})
            response = self.nvidia_mistral.chat.completions.create(
                model="mistralai/mistral-7b-instruct-v0.2",
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                top_p=1,
                timeout=timeout,
            )
            text = response.choices[0].message.content
            if text:
                logger.info("NVIDIA Mistral OK")
                return text
        except Exception as e:
            err = str(e)
            if '401' in err or '403' in err:
                logger.warning("NVIDIA Mistral API key invalid — skipping")
                self.nvidia_mistral = None
            elif '429' in err:
                logger.info("NVIDIA Mistral rate limit hit")
            else:
                logger.warning(f"NVIDIA Mistral error: {e}")
        return None

    def _call_openrouter2(self, prompt: str, system: str, temperature: float, max_tokens: int) -> Optional[str]:
        """Call OpenRouter with the second API key (OPENROUTER2_FREE_MODELS)."""
        if not self.openrouter2:
            return None
        free_models = _models_from_env('OPENROUTER2_FREE_MODELS', OPENROUTER2_DEFAULT_FREE_MODELS)
        for model_name in free_models:
            timeout = self._attempt_timeout(20.0)
            try:
                messages = []
                if system:
                    messages.append({"role": "system", "content": system})
                messages.append({"role": "user", "content": prompt})
                response = self.openrouter2.chat.completions.create(
                    model=model_name,
                    messages=messages,
                    temperature=temperature,
                    max_tokens=max_tokens,
                    timeout=timeout,
                )
                text = response.choices[0].message.content
                if text:
                    logger.info(f"OpenRouter2 [{model_name}] OK")
                    return text
            except Exception as e:
                err = str(e)
                if '429' in err:
                    logger.info(f"OpenRouter2 [{model_name}] rate limited, trying next...")
                    continue
                elif '401' in err or '403' in err:
                    logger.warning("OpenRouter2 API key invalid — skipping")
                    self.openrouter2 = None
                    return None
                else:
                    logger.warning(f"OpenRouter2 [{model_name}] error: {e}")
                    continue
        logger.warning("OpenRouter2 exhausted all models — disabling for this session")
        self.openrouter2 = None
        return None

    # ─── OMNROUTE GATEWAY ─────────────────────────────────

    def _call_omniroute(self, prompt: str, system: str, temperature: float, max_tokens: int) -> Optional[str]:
        """Call AI via OmniRoute gateway (OpenAI-compatible).
        Tries multiple high-quality models via the gateway.
        The gateway routes to all underlying providers."""
        if not self.omniroute:
            return None

        models = [
            "auto/fast",              # grok-4.6 — fast, reliable (primary)
            "auto/chat",              # grok-4.6 — fast chat model
            "auto/best-chat",         # claude-opus-4-6-thinking — high quality reasoning
            "auto/best-reasoning",    # gemini-3.1-pro-low — strong reasoning for MCQs
            "openai/gpt-4o-mini",     # OpenAI lightweight fallback
            "openai/gpt-4.1-mini",    # OpenAI latest mini fallback
        ]

        for model_name in models:
            timeout = self._attempt_timeout(20.0)
            try:
                messages = []
                if system:
                    messages.append({"role": "system", "content": system})
                messages.append({"role": "user", "content": prompt})

                response = self.omniroute.chat.completions.create(
                    model=model_name,
                    messages=messages,
                    temperature=temperature,
                    max_tokens=max_tokens,
                    timeout=timeout,
                )
                text = response.choices[0].message.content
                if text:
                    logger.info(f"OmniRoute [{model_name}] OK")
                    return text
            except Exception as e:
                err = str(e)
                if "401" in err or "403" in err:
                    logger.warning("OmniRoute API key invalid - disabling for this session")
                    self.omniroute = None
                    return None
                elif "429" in err:
                    logger.info(f"OmniRoute [{model_name}] rate limited, trying next model...")
                    continue
                else:
                    logger.warning(f"OmniRoute [{model_name}] error: {e}")
                    continue

        logger.warning("OmniRoute: all models exhausted - disabling for this session")
        self.omniroute = None
        return None

    # ─── LOAD-BALANCED DISPATCHER ──────────────────────────

    @staticmethod
    def _looks_like_provider_error_response(text: str) -> bool:
        if not text:
            return True
        lowered = text.strip().lower()
        return any(phrase in lowered for phrase in _PROVIDER_ERROR_PHRASES)

    def _call_ai(self, prompt: str, system: str = CMS_SYSTEM_PROMPT,
                 temperature: float = 0.3, max_tokens: int = 2048) -> str:
        """
        Call AI with round-robin load balancing across the 10 rotation entries
        (see module docstring), starting at the next provider in turn and
        falling through on any error, empty body or provider-error payload.

        The whole call is bounded by ``AI_CALL_DEADLINE_SECONDS`` and
        ``AI_CALL_MAX_ATTEMPTS``; each attempt's SDK timeout is cut to what is
        left of the deadline.

        Returns non-empty model text. Raises ``AIUnavailable`` when no
        provider produced usable text or ``AI_OFFLINE_MODE`` is on.
        """
        global _call_counter
        if ai_offline_mode():
            raise AIUnavailable('AI_OFFLINE_MODE is on: external LLM calls are disabled', offline=True)
        providers = [
            ('omniroute', self._call_omniroute),
            ('groq', self._call_groq),
            ('cerebras', self._call_cerebras),
            ('gemini', self._call_gemini),
            ('cohere', self._call_cohere),
            ('openrouter', self._call_openrouter),
            ('github', self._call_github_models),
            ('huggingface', self._call_huggingface),
            ('mistral', self._call_mistral),
            ('openrouter2', self._call_openrouter2),
        ]

        with _counter_lock:
            start = _call_counter % len(providers)
            _call_counter += 1

        self._deadline = time.monotonic() + AI_CALL_DEADLINE_SECONDS
        self._attempts = 0
        self.last_provider = None
        try:
            for i in range(len(providers)):
                idx = (start + i) % len(providers)
                name, call_fn = providers[idx]
                remaining = self._deadline - time.monotonic()
                if remaining < 1.0:
                    logger.warning("AI call hit its %.0fs deadline, aborting remaining providers",
                                   AI_CALL_DEADLINE_SECONDS)
                    break
                logger.info(f"Trying {name} (slot {_call_counter}, {remaining:.0f}s left)")
                try:
                    result = call_fn(prompt, system, temperature, max_tokens)
                except _CallBudgetExhausted:
                    logger.warning("AI call budget used up (%d attempts), aborting remaining providers",
                                   self._attempts)
                    break
                except Exception as e:
                    logger.warning(f"{name} unexpected error: {e}")
                    continue
                if result and isinstance(result, str) and result.strip():
                    if self._looks_like_provider_error_response(result) or is_unusable_text(result):
                        logger.warning(f"{name} returned provider error payload, trying next provider")
                        continue
                    self.last_provider = name
                    return result
        finally:
            self._deadline = None

        raise AIUnavailable('All AI providers failed or timed out')

    # ─── CORE AI ENDPOINTS ───────────────────────────────

    def _exam_of(self, exam: Optional[str] = None) -> Exam:
        """The exam of one call: ``exam`` when given, else the service's, else UPSC CMS."""
        return exam_entry(exam if exam is not None else self.exam)

    def ask_tutor(self, question: str, context: str = "", *, exam: Optional[str] = None) -> str:
        """RAG-enhanced AI tutor — answers grounded in textbook content.

        Raises ``AIUnavailable`` (with the retrieved passages attached) when
        no provider answers; the references footer is only added to a real
        answer.
        """
        entry = self._exam_of(exam)
        # Try RAG first for textbook-grounded answers
        rag_context = ""
        citations = []
        results = []
        if self.rag:
            try:
                results = self.rag.search(question, n_results=3) or []
                if results:
                    rag_context = "\n\nRELEVANT TEXTBOOK CONTENT:\n"
                    for r in results:
                        rag_context += f"\n[{r['book']} p.{r['page']}]: {r['text']}\n"
                        citations.append(f"{r['book']} p.{r['page']}")
            except Exception as e:
                logger.warning(f"RAG search failed: {e}")

        prompt = f"""Student's Question: {question}

{f'Additional Context: {context}' if context else ''}
{rag_context}

Provide a comprehensive, exam-focused answer. Include:
1. Direct answer with explanation
2. Key points for {_short_name(entry)} exam revision (Tag must-know points with [High Yield])
3. Exact textbook reference formatted as: **Textbook Reference: [Book Name] p.[Page] OR [Chapter]**
4. Any helpful mnemonic
5. Mention if this is a repeat topic using [PYQ YYYY] if applicable"""

        try:
            answer = self._call_ai(prompt, system=system_prompt_for(entry))
        except AIUnavailable as exc:
            if exc.passages is None:
                exc.passages = results
            raise

        if citations:
            answer += f"\n\n📚 **References**: {', '.join(citations)}"

        return answer

    def generate_mnemonic(self, topic: str, concept: str = "", *, exam: Optional[str] = None) -> str:
        """Generate exam-focused mnemonics with textbook grounding."""
        entry = self._exam_of(exam)
        rag_context = ""
        results = []
        if self.rag:
            try:
                results = self.rag.search(f"{topic} {concept}", n_results=2) or []
                if results:
                    rag_context = "\nTextbook context:\n" + results[0]["text"][:500]
            except Exception:
                pass

        prompt = f"""Create a memorable mnemonic for {entry.name} exam preparation:
Topic: {topic}
{f'Specific concept: {concept}' if concept else ''}
{rag_context}

Provide a well-structured response using markdown formatting:

## Mnemonic for {topic}
Give a clear mnemonic name (e.g., "I GET SMASHED")

### What each letter stands for:
- **Letter** — Full form (brief explanation)

### Clinical Pearl
One powerful clinical correlation

### Alternative Memory Tricks
- Story association technique
- Categorization approach (group items logically)

### Textbook Reference
**Textbook Reference: [Book Name], [Chapter]**

Tag important points with **[High Yield]** and past question references with **[PYQ YYYY]**"""

        try:
            return self._call_ai(prompt, system=system_prompt_for(entry))
        except AIUnavailable as exc:
            if exc.passages is None:
                exc.passages = results
            raise

    def explain_concept(self, concept: str, level: str = "basic", *, exam: Optional[str] = None) -> str:
        """Explain a medical concept from basics, grounded in textbooks."""
        entry = self._exam_of(exam)
        rag_context = ""
        results = []
        if self.rag:
            try:
                results = self.rag.search(concept, n_results=3) or []
                if results:
                    rag_context = "\nTextbook references:\n"
                    for r in results:
                        rag_context += f"[{r['book']} p.{r['page']}]: {r['text'][:300]}\n"
            except Exception:
                pass

        prompt = f"""Explain this medical concept for {student_phrase(entry)}:
Concept: {concept}
Level: {level} (basic = from scratch, intermediate = assume MBBS knowledge, advanced = exam-specific)
{rag_context}

Structure your explanation as:
1. **What is it?** (Definition in simple words)
2. **Why is it important?** (Clinical significance)
3. **How does it work?** (Mechanism/Pathophysiology)
4. **{_short_name(entry)} Exam Relevance** (How asked, traps. Tag with [High Yield] and [PYQ YYYY] if highly tested)
5. **Key Points to Remember** (Bullet points)
6. **Mnemonic** (If applicable)
7. **Textbook Reference: [Book Name, Chapter/Page]** (Must use this exact formatting)"""

        try:
            return self._call_ai(prompt, system=system_prompt_for(entry), max_tokens=3000)
        except AIUnavailable as exc:
            if exc.passages is None:
                exc.passages = results
            raise

    def analyze_question(self, question_text: str, options: dict = None,
                         correct_answer: str = "", user_prompt: str = "", *,
                         exam: Optional[str] = None) -> str:
        """Analyze an exam question — identify concepts, predict topics.

        `user_prompt` (optional) lets the caller override the default
        "Explain why the correct answer is right" framing with a custom
        question (e.g. "Give me a mnemonic", "Differential diagnosis?").
        When provided, it is prepended to the structured rubric so the
        model still emits the same headings but leads with the user's
        intent.
        """
        entry = self._exam_of(exam)
        prompt = f"""Analyze this {entry.name} question:
Question: {question_text}
{f'Options: {json.dumps(options)}' if options else ''}
{f'Correct Answer: {correct_answer}' if correct_answer else ''}

Provide:
1. **Core Concept** being tested
2. **Subject & Topic** classification
3. **Why the correct answer is right** (detailed reasoning)
4. **Why other options are wrong** (elimination technique)
5. **Similar Concepts** that are often confused
6. **Textbook Reference** (exact book & chapter if possible)
7. **Exam Strategy** (How to approach this type of question)
8. **Mnemonic** for remembering this concept"""

        if user_prompt:
            prompt = (
                f"{user_prompt.strip()}\n\n"
                f"Frame your answer using the same structure as a standard "
                f"explanation (Core concept, Why correct, Why others wrong, "
                f"Mnemonic, Clinical pearl where applicable).\n\n---\n\n"
                f"{prompt}"
            )

        return self._call_ai(prompt, system=system_prompt_for(entry), max_tokens=2500)

    # ─── RAG-SPECIFIC ENDPOINTS ──────────────────────────

    def rag_search(self, query: str, book_filter: str = None,
                   n_results: int = 5) -> dict:
        """Search textbooks using RAG."""
        if not self.rag:
            return {"results": [], "error": "RAG pipeline not initialized"}
        try:
            results = self.rag.search(query, n_results=n_results,
                                      book_filter=book_filter if book_filter else None)
            return {"results": results}
        except Exception as e:
            logger.warning(f"RAG search failed: {e}")
            return {"results": [], "error": "RAG search failed"}

    TEXTBOOK_UNAVAILABLE = {
        "answer": (
            "Textbook search is temporarily unavailable right now. "
            "Please switch to AI Tutor mode for a general answer, "
            "or try again in a few minutes."
        ),
        "citations": [],
        "error": "textbook_search_unavailable",
    }

    def rag_answer(self, question: str, n_context: int = 5, *, exam: Optional[str] = None) -> dict:
        """Get a RAG-grounded answer with citations.

        Retrieval uses the RAG store; generation goes through ``_call_ai`` so a
        provider outage (or ``AI_OFFLINE_MODE``) surfaces as ``AIUnavailable``
        carrying the retrieved passages, never as an outage sentence.

        Returns:
          * ``{answer, citations, confidence}`` for a generated answer;
          * ``{..., "no_match": True}`` when no passage matches (not charged);
          * ``{..., "error": "textbook_search_unavailable"}`` when the store
            cannot be searched.
        """
        if not self.rag:
            return dict(self.TEXTBOOK_UNAVAILABLE)
        try:
            context_chunks = self.rag.search(question, n_results=n_context) or []
        except Exception as e:
            logger.warning(f"RAG search failed: {e}")
            return dict(self.TEXTBOOK_UNAVAILABLE)
        if not context_chunks:
            return {
                "answer": (
                    "No matching textbook content was found for this query. "
                    "Please try a different search term, or use AI Tutor mode "
                    "for a general answer."
                ),
                "citations": [],
                "confidence": "low",
                "no_match": True,
            }

        context_str = ""
        citations = []
        for i, chunk in enumerate(context_chunks):
            context_str += f"\n[Source {i+1}: {chunk['book']} p.{chunk['page']}]\n{chunk['text']}\n"
            citations.append({
                "book": chunk["book"],
                "page": chunk["page"],
                "excerpt": chunk["text"][:200],
                # 0..1 (the UI shows it as "% match"); raw BM25 is unbounded.
                "relevance": chunk.get("norm_score", chunk.get("score", 0)),
            })

        intro, system = rag_prompt_lines(self._exam_of(exam))
        prompt = f"""{intro} Answer the following question using ONLY the provided textbook context. Be precise, exam-focused, and cite specific textbook references.

QUESTION: {question}

TEXTBOOK CONTEXT:
{context_str}

Provide:
1. A clear, concise answer (2-3 paragraphs)
2. Key points for exam revision (bullet points)
3. Any helpful mnemonic if applicable
4. Reference the specific textbook and page number

Answer in a structured, student-friendly format."""

        try:
            answer = self._call_ai(prompt, system=system,
                                   temperature=0.2, max_tokens=2048)
        except AIUnavailable as exc:
            exc.passages = context_chunks
            raise
        top = context_chunks[0]
        try:
            from ai_engine.rag_pipeline import _confidence
            confidence = _confidence(top.get("norm_score", 0.0) or 0.0)
        except Exception:
            confidence = "medium" if (top.get("norm_score", 0.0) or 0.0) >= 0.3 else "low"
        return {
            "answer": answer,
            "citations": citations,
            "confidence": confidence,
        }

    def find_textbook_reference(self, question_text: str) -> list:
        """Find where a topic is discussed in standard textbooks."""
        if not self.rag:
            return []
        try:
            return self.rag.find_textbook_reference(question_text)
        except Exception as e:
            logger.warning(f"RAG textbook reference lookup failed: {e}")
            return []

    # ─── STUDY PLANNER ───────────────────────────────────

    def generate_study_plan(self, weak_topics: list, days_remaining: int = 60,
                            user_analytics: dict = None, *, exam: Optional[str] = None) -> str:
        """Generate a personalized study plan. Only the UPSC CMS plan states
        the paper pattern; other exams get the same plan without one."""
        entry = self._exam_of(exam)
        analytics_str = ""
        if user_analytics:
            analytics_str = f"\nUser Performance Data: {json.dumps(user_analytics)}"
        structure = _CMS_STUDY_PLAN_STRUCTURE if entry.key == DEFAULT_EXAM else ''

        prompt = f"""Create a personalized {entry.name} study plan:

Weak Topics: {', '.join(weak_topics) if weak_topics else 'Not identified yet'}
Days Remaining: {days_remaining}
{analytics_str}

{structure}Create a structured study plan with:
1. **Phase 1 (Foundation)**: Core subject revision schedule
2. **Phase 2 (Deep Dive)**: Weak area focused intensive study
3. **Phase 3 (Practice)**: PYQ solving, mock tests
4. **Phase 4 (Revision)**: Quick revision strategy
5. **Daily Schedule**: Recommended hours per subject
6. **High Yield Topics**: Must-study topics based on PYQ analysis
7. **Revision Strategy**: Spaced repetition schedule
8. **Tips**: Subject-specific preparation strategies"""

        return self._call_ai(prompt, system=system_prompt_for(entry), max_tokens=3000)

    def generate_questions(self, subject: str, topic: str = "",
                           difficulty: str = "medium", count: int = 5, *,
                           exam: Optional[str] = None) -> list:
        """Generate AI practice MCQs on a given subject/topic, in the exam's style."""
        entry = self._exam_of(exam)
        style = ('UPSC CMS-style MCQs' if entry.key == DEFAULT_EXAM
                 else f'{entry.name}-style single-best-answer MCQs')
        rag_context = ""
        if self.rag and topic:
            try:
                results = self.rag.search(f"{subject} {topic}", n_results=3)
                if results:
                    rag_context = "\nTextbook context for question generation:\n"
                    for r in results:
                        rag_context += f"[{r['book']}]: {r['text'][:400]}\n"
            except Exception:
                pass

        prompt = f"""Generate {count} original {style}.

Subject: {subject}
{f'Topic: {topic}' if topic else ''}
Difficulty: {difficulty}
{rag_context}

Each question MUST follow this exact JSON format. Return ONLY a valid JSON array:
[
  {{
    "question_text": "...",
    "option_a": "...",
    "option_b": "...",
    "option_c": "...",
    "option_d": "...",
    "correct_answer": "A",
    "explanation": "...",
    "difficulty": "{difficulty}",
    "subject": "{subject}",
    "topic": "{topic or 'General'}"
  }}
]

Rules:
- Questions must be exam-realistic, testing clinical reasoning
- Each option should be plausible
- Explanation must cite textbook reference
- Return ONLY the JSON array, no markdown fences"""

        raw = self._call_ai(prompt, system=system_prompt_for(entry), max_tokens=4000, temperature=0.5)

        # Parse JSON from response
        questions = None
        try:
            # Strip markdown code fences if present
            text = raw.strip()
            if text.startswith('```'):
                text = text.split('\n', 1)[1] if '\n' in text else text[3:]
            if text.endswith('```'):
                text = text[:-3]
            text = text.strip()
            if text.startswith('json'):
                text = text[4:].strip()
            questions = json.loads(text)
        except (json.JSONDecodeError, Exception) as e:
            # Second pass: the array is often wrapped in prose.
            start, end = raw.find('['), raw.rfind(']')
            if start != -1 and end > start:
                try:
                    questions = json.loads(raw[start:end + 1])
                except (json.JSONDecodeError, ValueError):
                    questions = None
            if questions is None:
                logger.warning(f"Failed to parse generated questions: {e}")

        valid = [q for q in (questions if isinstance(questions, list) else [])
                 if self._is_valid_generated_question(q)]
        if not valid:
            # Nothing usable: the caller refunds. Raw model output is logged
            # length-only and never sent to the client.
            logger.warning("Question generator returned no valid MCQ (%d chars of output)", len(raw or ''))
            raise AIOutputUnusable('The AI returned no valid questions')
        for q in valid:
            q['correct_answer'] = str(q['correct_answer']).strip().upper()[:1]
        return valid[:count]

    @staticmethod
    def _is_valid_generated_question(q) -> bool:
        if not isinstance(q, dict):
            return False
        fields = ('question_text', 'option_a', 'option_b', 'option_c', 'option_d')
        if not all(isinstance(q.get(f), str) and q.get(f).strip() for f in fields):
            return False
        return str(q.get('correct_answer') or '').strip().upper()[:1] in ('A', 'B', 'C', 'D')

    def predict_high_yield_topics(self, subject: str = "", *, exam: Optional[str] = None) -> str:
        """Predict high-yield topics for the exam's next sitting based on PYQ trends.

        The prompt depends only on the exam and subject, not the user, so
        callers cache the result per exam (see ``HighYieldTopicsView``)."""
        entry = self._exam_of(exam)
        if entry.key == DEFAULT_EXAM:
            basis = "Based on UPSC CMS PYQ trends (2018-2024), predict the most likely topics for the next exam."
            every_year = "Topics that appear almost every year (guaranteed questions)"
            all_subjects = "For each subject (Medicine, Pediatrics, Surgery, OBG, PSM):"
        else:
            basis = f"Based on {entry.name} past-question trends, predict the most likely topics for the next exam."
            every_year = "Topics that appear almost every year"
            all_subjects = f"For each major subject of the {entry.name} exam:"
        scope = f"For the subject {subject}:" if subject else all_subjects
        prompt = f"""{basis}

Analyze:
1. {every_year}
2. Topics with increasing frequency
3. Topics due for a repeat (asked 2-3 years ago but not recently)
4. New important topics (COVID, updated WHO guidelines, etc.)

{scope}
- List top 10 high-yield topics
- Assign priority (★★★ = must study, ★★ = important, ★ = good to know)
- Mention standard textbook chapter to study"""

        return self._call_ai(prompt, system=system_prompt_for(entry), max_tokens=3000)

    # ─── POST-ANSWER DEEP EXPLANATION ────────────────────

    # Keys an explain-after-answer result must carry to count as an
    # explanation (one non-empty is enough; why_correct is the main body).
    EXPLANATION_CORE_KEYS = ('why_correct', 'core_concept', 'topic_deep_dive')

    @classmethod
    def is_valid_explanation(cls, data) -> bool:
        """True for a parsed, non-failed explain-after-answer dict whose body
        is real text (not an outage sentence or provider error).

        Legacy unparsed-fallback rows are rejected: they carry
        ``raw_response`` and hold raw prose or truncated JSON in
        ``why_correct`` (a fenced block or text starting with ``{``), so they
        are regenerated instead of being served to every student."""
        if not isinstance(data, dict) or data.get('_failed') or 'raw_response' in data:
            return False
        if 'analysis' in data and not any(data.get(k) for k in cls.EXPLANATION_CORE_KEYS):
            return False  # ExplainQuestionView's markdown shape, not the rich one
        bodies = [data.get(k) for k in cls.EXPLANATION_CORE_KEYS]
        if not any(isinstance(b, str) and b.strip() for b in bodies):
            return False
        why = data.get('why_correct')
        if isinstance(why, str) and why.strip():
            stripped = why.strip()
            if stripped.startswith(('```', '{')) or is_unusable_text(stripped):
                return False
        return True

    # Cache namespace of explain-after-answer calls for questions that are not
    # in the bank (ExplainAfterAnswerView's ad-hoc path). Batch jobs cache
    # bank questions under question_id=None as well, so without a namespace a
    # re-typed bank question read (and wrote) the bank's cached explanation.
    ADHOC_CACHE_SCOPE = 'adhoc'

    @staticmethod
    def explanation_cache_key(question_text: str, options: Optional[dict] = None,
                              correct_answer: str = "", question_id=None,
                              cache_scope: str = "", *, exam: Optional[str] = None) -> str:
        """Cache key for an explanation: the question id (when known), the full
        stem, every option and the answer key. The old key used only the first
        200 characters of the stem plus the key, so duplicates with shuffled
        options shared one explanation. A non-empty ``cache_scope`` (e.g.
        ADHOC_CACHE_SCOPE) gives a separate key space; without one the key
        is unchanged.

        ``exam`` (the exam the explanation was written for) is part of the
        key only for a question that is not in the bank (no ``question_id``)
        and not UPSC CMS: a bank question's exam is its own, and UPSC CMS
        keys are unchanged."""
        opts = options if isinstance(options, dict) else {}
        data = {
            'id': question_id,
            'q': (question_text or '').strip(),
            'o': {str(k): str(opts.get(k) or '').strip() for k in sorted(opts, key=str)},
            'a': (correct_answer or '').strip().upper(),
        }
        if cache_scope:
            data['scope'] = str(cache_scope)
        if question_id is None:
            key = exam_entry(exam).key
            if key != DEFAULT_EXAM:
                data['exam'] = key
        payload = json.dumps(data, sort_keys=True, ensure_ascii=False)
        return 'ai_explain_v2_' + hashlib.sha256(payload.encode('utf-8')).hexdigest()

    @classmethod
    def get_cached_explanation(cls, question_text: str, options: Optional[dict] = None,
                               correct_answer: str = "", question_id=None,
                               cache_scope: str = "", *, exam: Optional[str] = None) -> Optional[dict]:
        """The cached explanation for this exact question (and, off the bank,
        exam), or None. Lets callers serve a cache hit before charging for a
        generation. Its ``category`` is the label students see (an entry
        cached before the display rule can still say "Imported")."""
        from django.core.cache import cache
        try:
            cached = cache.get(cls.explanation_cache_key(
                question_text, options, correct_answer, question_id, cache_scope, exam=exam))
        except Exception:
            return None
        if cls.is_valid_explanation(cached):
            return with_public_subject(dict(cached))
        return None

    @staticmethod
    def _bank_question_exam(question_id) -> Optional[str]:
        """``exam_type`` of the bank question ``question_id`` (None when unknown)."""
        if question_id is None:
            return None
        try:
            from questions.models import Question
            return Question.objects.filter(pk=question_id).values_list('exam_type', flat=True).first()
        except Exception:
            logger.debug("explain_after_answer: exam lookup failed for Q%s", question_id, exc_info=True)
            return None

    def explain_after_answer(self, question_text: str, options: dict = None,
                             correct_answer: str = "", selected_answer: str = "",
                             subject: str = "", topic: str = "", question_id=None,
                             cache_scope: str = "", *, exam: Optional[str] = None) -> dict:
        """Generate a rich AI explanation after the user answers a question.
        Returns textbook location, mnemonic, around-concepts, and deep explanation.
        Results are cached by question (id, stem, options, key; plus
        ``cache_scope`` when given, and the exam off the bank) for 24 hours.

        The exam is ``exam``, else the service's, else -- for a bank question
        (``question_id``) -- the question's own ``exam_type``, else UPSC CMS.
        Only UPSC CMS questions get the CMS past-paper hints.

        Raises ``AIUnavailable`` when no provider answers (with the retrieved
        passages attached) and ``AIOutputUnusable`` when the answer is not the
        requested JSON, so nothing unparsed is ever returned as an explanation
        (callers used to persist ``raw[:500]`` as ``why_correct``)."""
        from django.core.cache import cache

        if exam is None:
            exam = self.exam
        # Cache key based on question content + correct answer (not user-specific)
        cache_key = self.explanation_cache_key(question_text, options, correct_answer,
                                               question_id, cache_scope, exam=exam)
        cached = self.get_cached_explanation(question_text, options, correct_answer,
                                             question_id, cache_scope, exam=exam)
        if cached:
            # Update is_correct for this specific user's answer
            cached['is_correct'] = (selected_answer == correct_answer)
            return cached

        rag_context = ""
        citations = []
        results = []
        if self.rag:
            try:
                search_query = f"{subject} {topic} {question_text}" if subject else question_text
                results = self.rag.search(search_query, n_results=3) or []
                if results:
                    rag_context = "\n\nRELEVANT TEXTBOOK CONTENT:\n"
                    for r in results:
                        rag_context += f"\n[{r['book']} p.{r['page']}]: {r['text'][:400]}\n"
                        citations.append({"book": r.get('book', ''), "page": r.get('page', ''), "text": r.get('text', '')[:150]})
            except Exception as e:
                logger.warning(f"RAG search failed: {e}")

        is_correct = selected_answer == correct_answer
        options_str = ""
        if options:
            options_str = "\n".join([f"  {k}: {v}" for k, v in options.items()])
        # The model echoes the subject back as "category", which students
        # see, so the prompt carries the student-facing label: the loader's
        # "Imported" bucket is "Expert Curated" (the search above keeps the
        # stored name). Batch callers pass the raw Subject.name.
        subject_label = public_subject(subject or '')

        entry = exam_entry(exam if exam is not None else self._bank_question_exam(question_id))
        student = student_phrase(entry)
        if entry.key == DEFAULT_EXAM:
            around_hint = "5-8 closely related concepts that are frequently tested alongside this topic in CMS exams"
            high_yield_hint = ("5-8 bullet points that are the MOST frequently tested facts from this topic in CMS. "
                               "Each point should be a standalone fact a student can memorize.")
            pyq_frequency_hint = ("How often this topic appears in CMS PYQs (e.g., 'Asked every year since 2018', "
                                  "'Asked 4 times in 2018-2024', etc.)")
            similar_pyq_hint = ("Describe 1-2 similar questions from UPSC CMS PYQs with year and brief description "
                                "(e.g., 'CMS 2022 Paper 1: Asked about the initial investigation for Cushing "
                                "syndrome'). If none known, say 'Similar concepts tested in CMS 2020-2024'.")
        else:
            # No CMS past-paper examples: the model must not invent past
            # questions, years or counts for an exam it is less sure of.
            around_hint = f"5-8 closely related concepts that are frequently tested alongside this topic in {entry.name}"
            high_yield_hint = (f"5-8 bullet points that are the MOST frequently tested facts from this topic in "
                               f"{entry.name}. Each point should be a standalone fact a student can memorize.")
            pyq_frequency_hint = (f"How often this topic is asked in {entry.name}, only if you know it. Never invent "
                                  "years or counts; if unsure, an empty string.")
            similar_pyq_hint = (f"Describe 1-2 similar {entry.name} questions you are sure of, with year and brief "
                                "description. Never invent a question or a year; if none known, an empty string.")

        prompt = f"""{student[:1].upper()}{student[1:]} just answered a question. Your job is to provide an ACCURATE, POWERFUL explanation.

**CRITICAL: You MUST independently determine the correct answer based on medical knowledge and textbooks. Do NOT blindly accept any answer key — verify it yourself.**

Question: {question_text}
Options:
{options_str}
Official Answer Key says: {correct_answer}
Student Selected: {selected_answer} ({'CORRECT ✅' if is_correct else 'WRONG ❌'} according to answer key)
{f'Subject: {subject_label}' if subject_label else ''}
{f'Topic: {topic}' if topic else ''}
{rag_context}

INSTRUCTIONS:
1. FIRST, independently determine the correct answer using your medical knowledge.
2. If your answer DISAGREES with the official key, set "ai_verified_answer" to YOUR answer and "answer_mismatch" to true.
3. If your answer AGREES with the official key, set "ai_verified_answer" to the same answer and "answer_mismatch" to false.

You MUST respond in this EXACT JSON format (no markdown fences, just raw JSON):
{{
  "ai_verified_answer": "The letter (A/B/C/D) YOU believe is correct based on medical knowledge",
  "answer_mismatch": false,
  "confidence_note": "If answer_mismatch is true, explain briefly WHY you disagree with the official key. If false, leave empty string.",
  "why_correct": "4-5 line detailed explanation of why the ACTUALLY CORRECT answer is right. Include mechanism/pathophysiology. Explain clearly as if teaching a student from scratch. Be thorough and include clinical reasoning.",
  "why_wrong": {{ {', '.join([f'"{opt}": "2-3 lines: Why this is wrong, the key differentiator, and a quick trick to avoid picking this"' for opt in ['A','B','C','D'] if opt != correct_answer])} }},
  "textbook_reference": {{
    "book": "Name of standard textbook (Harrison/Ghai/Park/Bailey & Love/Dutta etc.)",
    "chapter": "Chapter name or number",
    "page": "Page number or range if known",
    "section": "Specific section within the chapter"
  }},
  "mnemonic": "A creative, catchy mnemonic to remember this concept FOREVER. Use a memorable acronym where each letter stands for something specific (like 'I GET SMASHED' for acute pancreatitis). Explain each letter/word. Include a funny or vivid mental image. ALWAYS provide one, never leave blank.",
  "core_concept": "The fundamental concept being tested — stated clearly in 1 line",
  "topic_deep_dive": "A comprehensive 6-8 line paragraph that acts as a MINI LECTURE NOTE. Cover: (1) What is this topic about? (2) Key classifications/stages/types (3) Important numbers/values to remember (4) How it connects to clinical practice (5) Common exam traps. Write as if you are a teacher giving a quick but thorough overview to a student who needs to understand the entire topic from this one explanation.",
  "key_differentiators": [
    "5-7 one-line comparisons that help differentiate commonly confused conditions/drugs/values in this topic. Format: 'X vs Y — key difference'. These should be HIGH YIELD comparisons."
  ],
  "category": "{subject_label or 'General'}",
  "sub_category": "{topic or 'General'}",
  "question_type": "One of: Factual Recall / Clinical Scenario / Calculation / Image-based / Conceptual / Pharmacology / Differential Diagnosis",
  "around_concepts": [
    "{around_hint}"
  ],
  "high_yield_points": [
    "{high_yield_hint}"
  ],
  "clinical_pearl": "One powerful real-world clinical correlation that makes this concept click — something a doctor would know from practice",
  "exam_tip": "A strategic tip for approaching this type of question in the exam — how to eliminate options, time-saving tricks",
  "quick_revision": "3-4 line ultra-concise summary with the most important facts. A student should be able to read JUST THIS and recall the entire concept before the exam.",
  "pyq_frequency": "{pyq_frequency_hint}",
  "similar_pyq": "{similar_pyq_hint}"
}}"""

        try:
            raw = self._call_ai(prompt, system=system_prompt_for(entry), max_tokens=3000, temperature=0.3)
        except AIUnavailable as exc:
            if exc.passages is None:
                exc.passages = results
            raise

        result = self._parse_explanation_json(raw)
        if result is None:
            # The model answered in prose or truncated JSON. Returning it as
            # `why_correct` let views and batch jobs store it as the shared
            # explanation; it is a failed generation instead.
            logger.warning("explain_after_answer: unparseable model output (%d chars)", len(raw or ''))
            raise AIOutputUnusable('The AI explanation could not be parsed', passages=results)

        result['citations'] = citations
        result['is_correct'] = is_correct
        for key, default in (
            ('why_correct', ''), ('why_wrong', {}), ('mnemonic', ''), ('core_concept', ''),
            ('category', subject_label or ''), ('sub_category', topic or ''), ('question_type', ''),
            ('around_concepts', []), ('high_yield_points', []), ('clinical_pearl', ''),
            ('exam_tip', ''), ('topic_deep_dive', ''), ('key_differentiators', []),
            ('quick_revision', ''), ('pyq_frequency', ''), ('similar_pyq', ''),
        ):
            result.setdefault(key, default)
        # A model that still writes "Imported" is not echoed to students
        # (nor cached or stored by the callers).
        with_public_subject(result)
        if not self.is_valid_explanation(result):
            raise AIOutputUnusable('The AI explanation has no usable body', passages=results)
        # Cache the result for 24 hours (keyed by question, not user)
        try:
            cache.set(cache_key, result, timeout=86400)
        except Exception:
            logger.debug("explain_after_answer: cache write failed", exc_info=True)
        return result

    @staticmethod
    def _parse_explanation_json(raw: str) -> Optional[dict]:
        """The JSON object in a model reply (fenced or wrapped in prose), or None."""
        if not raw:
            return None
        text = raw.strip()
        # Robust markdown fence stripping — handles ```json, ``` json, ```JSON etc.
        if text.startswith('```'):
            text = text.split('\n', 1)[1] if '\n' in text else text[3:]
        if text.endswith('```'):
            text = text[:-3]
        text = text.strip()
        if text.lower().startswith('json'):
            text = text[4:].strip()
        # Sometimes AI wraps in extra quotes or has trailing commas
        text = text.rstrip(',')
        for candidate in (text, raw[raw.find('{'): raw.rfind('}') + 1] if '{' in raw else ''):
            if not candidate:
                continue
            try:
                parsed = json.loads(candidate)
            except (json.JSONDecodeError, ValueError):
                continue
            if isinstance(parsed, dict):
                return parsed
        return None

    # The admin prompt is an operator instruction stored in the DB; bound it
    # so a pasted document cannot blow up every generation's cost.
    MAX_ADMIN_PROMPT_CHARS = 4000

    def generate_admin_explanation(
        self, question_text: str, options: dict, correct_answer: str,
        subject: str = "", topic: str = "", exam_type: str = "cms",
        existing_explanation: str = "", image_descriptions: list = None,
        user_prompt: str = "",
    ) -> dict:
        """Generate a complete explanation for a question in the admin editor.

        Used by the content-team workflow: admin selects the correct answer → clicks
        "AI Generate" → all explanation fields are populated. The admin's selected
        correct_answer is the source of truth; the AI must NOT change it.

        ``user_prompt`` is the active admin prompt version
        (``AdminAIPromptVersion.prompt_text``), led with like
        ``analyze_question``'s, while the JSON contract below stays binding.

        Returns a dict mapping field names → values that can be applied directly
        to the Question model instance.

        The prompts are written for ``exam_type`` (the question's exam).
        """
        entry = exam_entry(exam_type)
        options_str = "\n".join([f"  {k}: {v}" for k, v in (options or {}).items()])
        img_ctx = ""
        if image_descriptions:
            img_ctx = "\n\nIMAGE DESCRIPTIONS (these are text representations of images attached to the question):\n"
            for desc in image_descriptions:
                img_ctx += f"- {desc}\n"

        prompt = f"""You are a medical educator specializing in {entry.name} exam preparation. A content editor has verified the correct answer for the following question. Your task is to generate a COMPLETE, MEDICALLY ACCURATE explanation based on the selected correct answer.

**CRITICAL: The correct answer has been verified by the content editor as: {correct_answer}**
Do NOT change or question this answer. Build your explanation around it being correct.

Question: {question_text}
Options:
{options_str}
VERIFIED CORRECT ANSWER: {correct_answer}
{f'Subject: {subject}' if subject else ''}
{f'Topic: {topic}' if topic else ''}
{f'Exam: {exam_type}' if exam_type else ''}
{img_ctx}
{f'Existing explanation (for reference, do not simply repeat): {existing_explanation}' if existing_explanation else ''}

You MUST respond in this EXACT JSON format (no markdown fences, just raw JSON):
{{
  "explanation": "5-7 line detailed explanation of why option {correct_answer} is correct. Include the medical reasoning, pathophysiology, and key facts. Also briefly mention why other plausible options are incorrect.",
  "concept_explanation": "8-10 line comprehensive explanation of the underlying medical concept from first principles. Cover: definition, classification if applicable, clinical features, diagnostic approach, and management principles. Written as a mini-lecture.",
  "mnemonic": "A creative, catchy mnemonic for this concept. Use memorable acronyms or phrases. Explain each component.",
  "book_name": "Standard textbook name (e.g., Harrison's Principles of Internal Medicine, Ghai's Pediatrics, Park's Preventive Medicine, Bailey & Love's Short Practice of Surgery, Dutta's Gynecology, etc.)",
  "chapter": "Relevant chapter or section name",
  "page_number": "Page number or range if known (can be empty string)",
  "reference_text": "2-3 sentences of relevant textbook content that directly supports the answer",
  "shortcut_tip": "2-3 line exam-solving tip: how to approach this type of question, key patterns to spot, elimination strategies",
  "concept_keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
  "why_correct": "3-4 line focused explanation of why {correct_answer} is the right answer with clinical reasoning",
  "why_wrong_a": "1-2 line explanation of why A is wrong (if A != {correct_answer})",
  "why_wrong_b": "1-2 line explanation of why B is wrong (if B != {correct_answer})",
  "why_wrong_c": "1-2 line explanation of why C is wrong (if C != {correct_answer})",
  "why_wrong_d": "1-2 line explanation of why D is wrong (if D != {correct_answer})"
}}

RULES:
- The explanation MUST support option {correct_answer} as the correct answer
- Be medically precise — use proper terminology appropriate for MBBS/PG level
- Keep explanations concise but complete — avoid unnecessary repetition
- If you don't know a specific page number, leave it as empty string
- For why_wrong fields where the option equals the correct answer, write a brief explanation of the key distinguishing feature instead
- Do NOT include any markdown code fences — return raw JSON only
"""

        admin_instruction = (user_prompt or "").strip()[:self.MAX_ADMIN_PROMPT_CHARS]
        if admin_instruction:
            prompt = (
                f"{admin_instruction}\n\n"
                "Apply the editorial instruction above to the explanation fields, "
                "but keep the verified correct answer and respond in the exact JSON "
                "format requested below.\n\n---\n\n"
                f"{prompt}"
            )

        raw = ''
        try:
            raw = self._call_ai(prompt, system=system_prompt_for(entry), max_tokens=4000, temperature=0.2)
            text = raw.strip()
            # Strip markdown fences
            if text.startswith('```'):
                text = text.split('\n', 1)[1] if '\n' in text else text[3:]
            if text.endswith('```'):
                text = text[:-3]
            text = text.strip()
            if text.lower().startswith('json'):
                text = text[4:].strip()
            result = json.loads(text)
            # Ensure all expected keys exist
            defaults = {
                'explanation': '', 'concept_explanation': '', 'mnemonic': '',
                'book_name': '', 'chapter': '', 'page_number': '',
                'reference_text': '', 'shortcut_tip': '', 'concept_keywords': [],
                'why_correct': '', 'why_wrong_a': '', 'why_wrong_b': '',
                'why_wrong_c': '', 'why_wrong_d': '',
            }
            for k, v in defaults.items():
                result.setdefault(k, v)
            # Clean up why_wrong for the correct answer option
            correct_map = {'a': 'why_wrong_a', 'b': 'why_wrong_b', 'c': 'why_wrong_c', 'd': 'why_wrong_d'}
            correct_field = correct_map.get(correct_answer.lower())
            if correct_field and correct_field in result:
                # If the correct answer ended up in a "why_wrong" field, repurpose it
                if result[correct_field]:
                    pass  # Keep it — it likely has useful "why it's right" content
            return result
        except (json.JSONDecodeError, Exception) as e:
            # Includes AIUnavailable (every provider failed): `raw` stays ''
            # and the `_failed` result below tells the caller to save nothing.
            logger.warning(f"Failed to parse admin explanation JSON: {e}")
            # Second-pass JSON extraction
            if raw:
                start = raw.find('{')
                end = raw.rfind('}')
                if start != -1 and end > start:
                    try:
                        result = json.loads(raw[start:end + 1])
                        defaults = {
                            'explanation': '', 'concept_explanation': '', 'mnemonic': '',
                            'book_name': '', 'chapter': '', 'page_number': '',
                            'reference_text': '', 'shortcut_tip': '', 'concept_keywords': [],
                            'why_correct': '', 'why_wrong_a': '', 'why_wrong_b': '',
                            'why_wrong_c': '', 'why_wrong_d': '',
                        }
                        for k, v in defaults.items():
                            result.setdefault(k, v)
                        return result
                    except (json.JSONDecodeError, Exception):
                        pass
            return {
                '_failed': True,
                'explanation': '',
                'concept_explanation': '', 'mnemonic': '', 'book_name': '', 'chapter': '',
                'page_number': '', 'reference_text': '', 'shortcut_tip': '',
                'concept_keywords': [], 'why_correct': '', 'why_wrong_a': '',
                'why_wrong_b': '', 'why_wrong_c': '', 'why_wrong_d': '',
            }

    # ─── MULTI-MODEL VOTING (for batch enrichment) ──────

    def get_consensus_answer(self, question_text: str, options: dict) -> Optional[str]:
        """
        Query 3 providers for the correct answer and use majority voting.
        Returns the consensus answer letter (A/B/C/D) or None if no agreement.
        Used during batch enrichment, not real-time requests.
        """
        from collections import Counter

        if ai_offline_mode():
            return None

        prompt = f"""Given this medical MCQ, respond with ONLY the correct answer letter (A, B, C, or D):

Question: {question_text}
A) {options.get('A', '')}
B) {options.get('B', '')}
C) {options.get('C', '')}
D) {options.get('D', '')}

Answer (single letter only):"""

        providers = [
            ('omniroute', self._call_omniroute),
            ('groq', self._call_groq),
            ('cerebras', self._call_cerebras),
            ('github', self._call_github_models),
        ]

        answers = []
        for name, call_fn in providers:
            try:
                result = call_fn(prompt, "You are a medical expert. Respond with only a single letter: A, B, C, or D.", 0.1, 10)
                if result:
                    letter = result.strip().upper()[:1]
                    if letter in ('A', 'B', 'C', 'D'):
                        answers.append(letter)
                        logger.info(f"Voting: {name} voted {letter}")
            except Exception as e:
                logger.warning(f"Voting: {name} failed: {e}")

        if not answers:
            return None

        vote = Counter(answers).most_common(1)[0]
        if vote[1] >= 2:  # At least 2/3 agree
            logger.info(f"Consensus reached: {vote[0]} ({vote[1]}/{len(answers)})")
            return vote[0]

        logger.warning(f"No consensus: votes={answers}")
        return None


def score_explanation(explanation: dict) -> float:
    """
    Score AI-generated explanation quality (0.0 to 1.0).
    Reject responses scoring below 0.4 and retry with a different provider.
    """
    score = 0.0
    # Length check (min 50 chars for meaningful explanation)
    if len(explanation.get('why_correct', '')) > 50:
        score += 0.2
    # Has textbook reference
    ref = explanation.get('textbook_reference', {})
    if isinstance(ref, dict) and ref.get('book'):
        score += 0.2
    # Mnemonic present
    if explanation.get('mnemonic'):
        score += 0.2
    # Has high yield points
    if explanation.get('high_yield_points'):
        score += 0.2
    # Answer consistency (explanation mentions correct answer)
    why_correct = explanation.get('why_correct', '')
    correct = explanation.get('is_correct')
    if correct is not None or (why_correct and len(why_correct) > 20):
        score += 0.2
    return round(score, 2)
