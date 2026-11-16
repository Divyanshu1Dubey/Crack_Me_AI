"""Checks for a researched article draft: blog_engine/seed_data/drafts/<slug>.json (the format is in that folder's
README.md). ``manage.py import_blog_drafts`` refuses a file with an error and turns the others into unpublished
drafts with the article as a proposed revision (blog_engine.new_drafts).

No Django, so a writer can run it on a file before handing it over (from backend/):

    python -m blog_engine.draft_checks blog_engine/seed_data/drafts/<slug>.json [more files]

Errors make a file unusable. Warnings need a person to look: a number with a drug-dose unit, a dosing frequency,
a year after the current one, CMS next to computer-based wording.
"""
from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

from .editorial_options import ARTICLE_TYPE_CHOICES
from .text_stats import count_words
from .tool_catalog import TOOL_SLUGS

HERE = Path(__file__).resolve().parent
DRAFTS_DIR = HERE / "seed_data" / "drafts"
STATIC_POSTS = HERE / "seed_data" / "static_posts.json"
FRONTEND_APP = HERE.parent.parent / "frontend" / "src" / "app"

REQUIRED_KEYS = (
    "slug", "title", "description", "excerpt", "category", "subcategory", "tags", "difficulty", "article_type",
    "related_exam_paths", "primary_cta", "body", "faqs", "references", "sources_checked", "notes", "ai_assisted",
)
CATEGORIES = ("Clinical Concepts", "Subject Prep", "Public Health", "Exam Strategy", "Study Skills", "Career")
DIFFICULTIES = ("beginner", "intermediate", "advanced")
ARTICLE_TYPES = frozenset(value for value, _ in ARTICLE_TYPE_CHOICES)
EXAM_PATHS = ("/cms", "/neet-pg", "/ini-cet", "/fmge", "/usmle")

TITLE_CHARS = (20, 70)
DESCRIPTION_CHARS = (110, 160)
EXCERPT_CHARS = (60, 240)
BODY_WORDS = (1100, 3200)
FAQ_COUNT = (4, 8)
REFERENCE_COUNT = (4, 15)
TAG_COUNT = (2, 8)
MIN_HEADINGS = 4
MIN_NOTES_CHARS = 80

# Not sources for a medical publication: encyclopaedias anyone edits, forums, blogs, coaching and job aggregators.
BLOCKED_HOSTS = (
    "wikipedia.org", "wikimedia.org", "quora.com", "reddit.com", "medium.com", "blogspot.com", "wordpress.com",
    "testbook.com", "prepladder.com", "marrow.com", "collegedekho.com", "shiksha.com", "careers360.com", "byjus.com",
    "unacademy.com", "pw.live", "physicswallah.live", "embibe.com", "jagranjosh.com", "adda247.com",
    "sarkariresult.com", "freejobalert.com", "youtube.com", "youtu.be", "facebook.com", "instagram.com", "t.me",
    "cracklabs.app", "crackcms.com",
)
REVIEW_CLAIM = re.compile(
    r"\b(medically reviewed|reviewed by (?:a |our )?(?:dr\.?|doctors?|physicians?)|doctor[- ]approved|"
    r"100\s?% (?:accurate|accuracy|correct)|guaranteed?)\b", re.I)
UNSAFE_HTML = re.compile(r"<\s*(script|iframe|style|object|embed|form|input)\b|\son[a-z]+\s*=", re.I)
HTML_TAG = re.compile(r"<\s*/?\s*([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>")
ALLOWED_TAGS = {"sub", "sup", "br"}
MARKDOWN_LINK = re.compile(r"\[([^\]\n]+)\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
DOSE = re.compile(r"(?<![\w.])(\d+(?:\.\d+)?)\s?(mg|mcg|µg|μg|g|mL|ml|IU|units?)\b")
# A unit followed by one of these is a laboratory or physiological value, not a dose.
LAB_TAIL = re.compile(r"\s?/\s?(dL|dl|L\b|l\b|mmol|g\b|24|min|cm|hpf)")
# Per kilogram or per square metre of body size (but not kg/m², a BMI, or mOsm/kg, an osmolality).
PER_KG = re.compile(r"(?<!osm)/\s?kg\b|\bper\s+kg\b|(?<!kg)/\s?m²|(?<!kg)/\s?m2\b", re.I)
FREQUENCY = re.compile(r"\b(BD|BID|TDS|TID|QID|QDS|q\d+h|once daily|twice daily|thrice daily|every \d+ hours)\b")
COMPUTER_BASED = re.compile(r"computer[- ]based|\bCBT\b", re.I)
# A paper verified through the Europe PMC REST API is cited by its reader page; the API record of the same PMID
# counts as having opened it.
API_URL = re.compile(r"^https?://(www\.)?ebi\.ac\.uk/europepmc/webservices/", re.I)
PMID_IN_API = re.compile(r"(?:EXT_ID|PMID)(?::|%3A|=)(\d{5,9})", re.I)
PMID_PAGE = re.compile(r"^https?://(?:pubmed\.ncbi\.nlm\.nih\.gov/|(?:www\.)?europepmc\.org/(?:abstract|article)/MED/)(\d{5,9})/?$", re.I)


def _opened_pmids(urls) -> set:
    pmids = set()
    for url in urls:
        if API_URL.match(url):
            pmids.update(PMID_IN_API.findall(url))
        match = PMID_PAGE.match(url)
        if match:
            pmids.add(match.group(1))
    return pmids


def api_reference_fix(url: str) -> str | None:
    """The PubMed page of a Europe PMC API address for one PMID (what a reader can open), or None."""
    if not API_URL.match(url):
        return None
    pmids = set(PMID_IN_API.findall(url))
    return f"https://pubmed.ncbi.nlm.nih.gov/{pmids.pop()}/" if len(pmids) == 1 else None
YEAR = re.compile(r"\b(20[2-9]\d)\b")


@dataclass
class LinkContext:
    """What an internal link may point to: published articles, tools, and the site's routes (None: not checked)."""
    blog_slugs: frozenset
    tool_slugs: frozenset
    routes: tuple | None


@dataclass
class CheckResult:
    errors: list = field(default_factory=list)
    warnings: list = field(default_factory=list)


def _route_patterns(app_dir: Path) -> tuple | None:
    if not app_dir.is_dir():
        return None
    patterns = []
    for page in app_dir.rglob("page.tsx"):
        parts = [part for part in page.parent.relative_to(app_dir).parts if not part.startswith("(")]
        regex = "/" + "/".join(r"[^/]+" if part.startswith("[") else re.escape(part) for part in parts)
        patterns.append(re.compile(r"^" + (regex if parts else "/") + r"/?$"))
    return tuple(patterns)


def default_context(*, with_routes: bool = True) -> LinkContext:
    """Links checked against the bundled static posts, the tool catalogue and (when the frontend tree is present)
    the Next.js routes."""
    try:
        posts = json.loads(STATIC_POSTS.read_text(encoding="utf-8"))
        posts = posts["posts"] if isinstance(posts, dict) else posts
        blog_slugs = frozenset(post["slug"] for post in posts)
    except (OSError, ValueError, KeyError, TypeError):
        blog_slugs = frozenset()
    return LinkContext(blog_slugs=blog_slugs, tool_slugs=frozenset(TOOL_SLUGS),
                       routes=_route_patterns(FRONTEND_APP) if with_routes else None)


def _host(url: str) -> str:
    return (urlsplit(url).hostname or "").lower()


def _blocked(url: str) -> bool:
    host = _host(url)
    return any(host == blocked or host.endswith("." + blocked) for blocked in BLOCKED_HOSTS)


def _is_pdf(url: str) -> bool:
    return urlsplit(url).path.lower().endswith(".pdf")


def internal_link_problem(href: str, context: LinkContext) -> str | None:
    """Why an internal link (starting with /) would not reach a live page, or None."""
    path = href.split("#", 1)[0].split("?", 1)[0] or "/"
    if path.startswith("/blog/") and path.count("/") == 2:
        slug = path[len("/blog/"):]
        return None if slug in context.blog_slugs else f"{href}: no published article has this slug"
    if path.startswith("/tools/") and path.count("/") == 2:
        slug = path[len("/tools/"):]
        return None if slug in context.tool_slugs else f"{href}: no tool has this slug"
    if context.routes is not None and not any(pattern.match(path) for pattern in context.routes):
        return f"{href}: no page at this path"
    return None


def _chars(errors, name, value, bounds):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{name}: missing")
        return
    low, high = bounds
    if not low <= len(value.strip()) <= high:
        errors.append(f"{name}: {len(value.strip())} characters (use {low}-{high})")


def _context_snippet(text: str, start: int, end: int) -> str:
    return " ".join(text[max(0, start - 40):end + 30].split())


def check_draft(record, filename: str | None = None, *, context: LinkContext | None = None,
                today: date | None = None) -> CheckResult:
    """Errors and warnings of one draft record (see the module docstring)."""
    result = CheckResult()
    errors, warnings = result.errors, result.warnings
    if not isinstance(record, dict):
        errors.append("not a JSON object")
        return result
    context = context or default_context()
    today = today or date.today()

    missing = [key for key in REQUIRED_KEYS if key not in record]
    unknown = sorted(set(record) - set(REQUIRED_KEYS))
    if missing:
        errors.append(f"missing keys: {', '.join(missing)}")
    if unknown:
        errors.append(f"unknown keys: {', '.join(unknown)}")

    slug = record.get("slug")
    if not isinstance(slug, str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug) or len(slug) > 100:
        errors.append("slug: use lowercase letters, numbers and single hyphens (at most 100 characters)")
    else:
        if filename and Path(filename).name != f"{slug}.json":
            errors.append(f"file name must be {slug}.json")
        if slug in context.blog_slugs:
            errors.append("slug: an existing article already uses it")

    _chars(errors, "title", record.get("title"), TITLE_CHARS)
    _chars(errors, "description", record.get("description"), DESCRIPTION_CHARS)
    _chars(errors, "excerpt", record.get("excerpt"), EXCERPT_CHARS)
    title = record.get("title") if isinstance(record.get("title"), str) else ""
    if re.search(r"crack\s?cms|cracklabs", title, re.I):
        errors.append("title: the site name is added by the page template; leave it out")
    if record.get("category") not in CATEGORIES:
        errors.append(f"category: one of {', '.join(CATEGORIES)}")
    subcategory = record.get("subcategory")
    if not isinstance(subcategory, str) or not subcategory.strip() or len(subcategory) > 100:
        errors.append("subcategory: a short label (at most 100 characters)")
    if record.get("difficulty") not in DIFFICULTIES:
        errors.append(f"difficulty: one of {', '.join(DIFFICULTIES)}")
    if record.get("article_type") not in ARTICLE_TYPES:
        errors.append(f"article_type: one of {', '.join(sorted(ARTICLE_TYPES))}")
    if record.get("ai_assisted") is not True:
        errors.append("ai_assisted: must be true (the articles are drafted with AI-assisted research)")

    tags = record.get("tags")
    if (not isinstance(tags, list) or not TAG_COUNT[0] <= len(tags) <= TAG_COUNT[1]
            or not all(isinstance(tag, str) and tag.strip() and len(tag) <= 40 for tag in tags)):
        errors.append(f"tags: {TAG_COUNT[0]}-{TAG_COUNT[1]} short strings")
    paths = record.get("related_exam_paths")
    if not isinstance(paths, list) or not all(path in EXAM_PATHS for path in paths):
        errors.append(f"related_exam_paths: a list (may be empty) from {', '.join(EXAM_PATHS)}")

    cta = record.get("primary_cta")
    if not isinstance(cta, dict) or set(cta) != {"label", "href"} or not all(isinstance(v, str) for v in cta.values()):
        errors.append('primary_cta: {"label": "...", "href": "/internal/path"}')
    else:
        if not 3 <= len(cta["label"].strip()) <= 60:
            errors.append("primary_cta.label: 3-60 characters")
        if not cta["href"].startswith("/"):
            errors.append("primary_cta.href: an internal path starting with /")
        else:
            problem = internal_link_problem(cta["href"], context)
            if problem:
                errors.append(f"primary_cta.href: {problem}")

    notes = record.get("notes")
    if not isinstance(notes, str) or len(notes.strip()) < MIN_NOTES_CHARS:
        errors.append(f"notes: at least {MIN_NOTES_CHARS} characters on what the reviewer must check")

    _check_references(record, errors)
    _check_faqs(record, errors, warnings)
    body = record.get("body")
    if isinstance(body, str):
        _check_body(body, errors, warnings, context)
    else:
        errors.append("body: missing")

    texts = [title, str(record.get("description") or ""), str(record.get("excerpt") or ""),
             body if isinstance(body, str) else ""]
    texts += [f"{faq.get('q', '')} {faq.get('a', '')}" for faq in record.get("faqs") or [] if isinstance(faq, dict)]
    _check_claims("\n".join(texts), errors, warnings, today)
    return result


def _check_references(record, errors):
    references = record.get("references")
    if not isinstance(references, list) or not REFERENCE_COUNT[0] <= len(references) <= REFERENCE_COUNT[1]:
        errors.append(f"references: {REFERENCE_COUNT[0]}-{REFERENCE_COUNT[1]} entries")
        references = references if isinstance(references, list) else []
    sources = record.get("sources_checked")
    if not isinstance(sources, list) or not all(isinstance(url, str) for url in sources):
        errors.append("sources_checked: a list of the URLs you opened")
        sources = []
    opened = {url.strip() for url in sources}
    opened_pmids = _opened_pmids(opened)
    seen = set()
    for index, ref in enumerate(references, 1):
        if not isinstance(ref, dict) or set(ref) != {"label", "url"} or not all(isinstance(v, str) for v in ref.values()):
            errors.append(f'references[{index}]: {{"label": "...", "url": "https://..."}}')
            continue
        url = ref["url"].strip()
        if not 5 <= len(ref["label"].strip()) <= 220:
            errors.append(f"references[{index}].label: 5-220 characters")
        if not re.match(r"https?://", url):
            errors.append(f"references[{index}].url: an http(s) URL")
        elif _blocked(url):
            errors.append(f"references[{index}]: {_host(url)} is not a source this site cites")
        elif _is_pdf(url):
            errors.append(f"references[{index}]: a PDF; cite a web page you read")
        elif API_URL.match(url):
            fix = api_reference_fix(url)
            errors.append(f"references[{index}]: an API address readers cannot use; cite "
                          f"{fix or 'the PubMed page https://pubmed.ncbi.nlm.nih.gov/<PMID>/'} instead")
        if url in seen:
            errors.append(f"references[{index}]: listed twice")
        seen.add(url)
        page = PMID_PAGE.match(url)
        if url not in opened and not (page and page.group(1) in opened_pmids):
            errors.append(f"references[{index}]: not in sources_checked (cite only what you opened)")
    for url in sources:
        if not re.match(r"https?://", url.strip()):
            errors.append(f"sources_checked: {url[:60]!r} is not a URL")


def _check_faqs(record, errors, warnings):
    faqs = record.get("faqs")
    if not isinstance(faqs, list) or not FAQ_COUNT[0] <= len(faqs) <= FAQ_COUNT[1]:
        errors.append(f"faqs: {FAQ_COUNT[0]}-{FAQ_COUNT[1]} questions")
        faqs = faqs if isinstance(faqs, list) else []
    questions = set()
    for index, faq in enumerate(faqs, 1):
        if not isinstance(faq, dict) or set(faq) != {"q", "a"} or not all(isinstance(v, str) and v.strip()
                                                                           for v in faq.values()):
            errors.append(f'faqs[{index}]: {{"q": "...?", "a": "..."}}')
            continue
        if not faq["q"].strip().endswith("?"):
            errors.append(f"faqs[{index}].q: a question ending in ?")
        if faq["q"].strip().lower() in questions:
            errors.append(f"faqs[{index}]: asked twice")
        questions.add(faq["q"].strip().lower())
        words = len(faq["a"].split())
        if not 12 <= words <= 120:
            warnings.append(f"faqs[{index}].a: {words} words (12-120 reads best)")


def _check_body(body, errors, warnings, context):
    words = count_words(body)
    if not BODY_WORDS[0] <= words <= BODY_WORDS[1]:
        errors.append(f"body: {words} words (write {BODY_WORDS[0]}-{BODY_WORDS[1]})")
    lines = body.splitlines()
    if any(re.match(r"#\s", line) for line in lines):
        errors.append("body: no level-1 heading (# ...); the page shows the title")
    headings = [line for line in lines if re.match(r"##\s", line)]
    if len(headings) < MIN_HEADINGS:
        errors.append(f"body: at least {MIN_HEADINGS} section headings (## ...)")
    if UNSAFE_HTML.search(body):
        errors.append("body: no scripts, frames, forms or event handlers")
    for tag in sorted({match.group(1).lower() for match in HTML_TAG.finditer(body)} - ALLOWED_TAGS):
        warnings.append(f"body: HTML <{tag}> (Markdown renders more reliably)")
    for _, href in MARKDOWN_LINK.findall(body):
        if href.startswith("/"):
            problem = internal_link_problem(href, context)
            if problem:
                errors.append(f"body link {problem}")
        elif not re.match(r"https?://", href):
            errors.append(f"body link {href[:60]}: use an internal path or an https:// URL")
        elif _blocked(href):
            errors.append(f"body link {href[:60]}: {_host(href)} is not a source this site cites")
        elif _is_pdf(href):
            errors.append(f"body link {href[:60]}: a PDF; link a web page you read")
        elif API_URL.match(href):
            errors.append(f"body link {href[:60]}: an API address; link the article page")
    if not any(href.startswith("/") for _, href in MARKDOWN_LINK.findall(body)):
        warnings.append("body: no internal link (link a related tool, article or practice page)")


def _check_claims(text, errors, warnings, today):
    for match in REVIEW_CLAIM.finditer(text):
        warnings.append(f"review or guarantee wording: ...{_context_snippet(text, match.start(), match.end())}... "
                        "(the page shows the review status; never claim a review, accuracy or a result)")
    for match in DOSE.finditer(text):
        if LAB_TAIL.match(text, match.end()):
            continue
        warnings.append(f"possible dose: ...{_context_snippet(text, match.start(), match.end())}... "
                        "(no medication doses; keep only laboratory or diagnostic values)")
    for match in PER_KG.finditer(text):
        warnings.append(f"per-weight quantity: ...{_context_snippet(text, match.start(), match.end())}... "
                        "(fine for a diagnostic criterion, never for a dose or infusion)")
    for match in FREQUENCY.finditer(text):
        warnings.append(f"dosing frequency: ...{_context_snippet(text, match.start(), match.end())}...")
    if COMPUTER_BASED.search(text) and re.search(r"\bCMS\b", text):
        warnings.append("computer-based wording next to CMS: UPSC CMS is a pen-and-paper (OMR) exam")
    for year in sorted({int(y) for y in YEAR.findall(text)}):
        if year > today.year:
            warnings.append(f"mentions {year}: state no future date or event as fact")


def fix_api_references(path: Path) -> int:
    """Replace Europe PMC API addresses in a draft's references with the PubMed page of the same PMID (the API
    address stays in sources_checked). Returns the number of references changed."""
    record = json.loads(path.read_text(encoding="utf-8"))
    changed = 0
    for ref in record.get("references") or []:
        fix = api_reference_fix(str(ref.get("url", ""))) if isinstance(ref, dict) else None
        if fix:
            ref["url"] = fix
            changed += 1
    if changed:
        path.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return changed


def main(argv=None) -> int:
    try:  # a Windows console cannot print β or µ in cp1252; never crash on a warning
        sys.stdout.reconfigure(errors='replace')
    except (AttributeError, ValueError):
        pass
    args = list(argv if argv is not None else sys.argv[1:])
    fix = "--fix-api-references" in args
    paths = [Path(arg) for arg in args if arg != "--fix-api-references"]
    if not paths:
        paths = sorted(DRAFTS_DIR.glob("*.json"))
    if fix:
        for path in paths:
            changed = fix_api_references(path)
            if changed:
                print(f"{path.name}: {changed} API reference(s) now cite the PubMed page")
    context = default_context()
    failed = 0
    for path in paths:
        try:
            record = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            print(f"{path.name}: ERROR cannot read: {exc}")
            failed += 1
            continue
        result = check_draft(record, path.name, context=context)
        words = count_words(record.get("body") if isinstance(record, dict) else "")
        status = "ERRORS" if result.errors else "ok"
        print(f"{path.name}: {status} ({words} words, {len(result.errors)} errors, {len(result.warnings)} warnings)")
        for error in result.errors:
            print(f"  ERROR   {error}")
        for warning in result.warnings:
            print(f"  warning {warning}")
        failed += bool(result.errors)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
