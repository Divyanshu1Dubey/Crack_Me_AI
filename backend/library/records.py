"""Normalised library records (what every adapter produces) and the keys that find duplicates.

A record is a plain dict (JSON-safe, so the bundled seed files hold exactly what the importer receives). External
text is data, never markup: tags are stripped and entities decoded before anything is stored.
"""
from __future__ import annotations

import html
import re
import unicodedata
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from . import taxonomy

CATEGORIES = {'book', 'chapter', 'article', 'review', 'guideline', 'study_material', 'syllabus', 'web'}
FORMATS = {'pdf', 'epub', 'html', 'link'}
ACCESS = {'download', 'public_domain', 'open_access', 'external', 'metadata', 'unverified'}
LEVELS = {'', 'ug', 'pg', 'nursing', 'research', 'general'}

_TAG = re.compile(r'<[^>]+>')
_WS = re.compile(r'\s+')
_TRACKING = ('utm_', 'fbclid', 'gclid', 'mc_cid', 'mc_eid')


def clean_text(value, limit: int | None = None) -> str:
    """Plain text: tags removed, entities decoded, whitespace collapsed."""
    if value is None:
        return ''
    text = html.unescape(_TAG.sub(' ', str(value)))
    text = _WS.sub(' ', text).strip()
    if limit and len(text) > limit:
        cut = text[:limit - 1]
        text = (cut.rsplit(' ', 1)[0] if ' ' in cut else cut).rstrip(' ,;:.') + '…'
    return text


def norm_doi(value) -> str:
    doi = clean_text(value).lower()
    for prefix in ('https://doi.org/', 'http://doi.org/', 'https://dx.doi.org/', 'http://dx.doi.org/', 'doi:'):
        if doi.startswith(prefix):
            doi = doi[len(prefix):]
    return doi if doi.startswith('10.') and '/' in doi else ''


def norm_isbn(value) -> str:
    """ISBN-13 digits (ISBN-10 converted), or '' when the value is not a valid ISBN."""
    raw = re.sub(r'[^0-9Xx]', '', str(value or '')).upper()
    if len(raw) == 10:
        if not raw[:9].isdigit():
            return ''
        body = '978' + raw[:9]
    elif len(raw) == 13 and raw.isdigit():
        body = raw[:12]
    else:
        return ''
    total = sum(int(d) * (1 if i % 2 == 0 else 3) for i, d in enumerate(body))
    isbn13 = body + str((10 - total % 10) % 10)
    return isbn13 if len(raw) == 10 or isbn13 == raw else ''


def canonical_url(url) -> str:
    """Scheme and host lower-cased, no "www.", no fragment, no tracking parameters, no trailing slash."""
    try:
        parts = urlsplit(str(url or '').strip())
    except ValueError:
        return ''
    if parts.scheme not in ('http', 'https') or not parts.netloc:
        return ''
    host = parts.netloc.lower()
    host = host[4:] if host.startswith('www.') else host
    query = urlencode([(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
                       if not k.lower().startswith(_TRACKING)])
    path = parts.path.rstrip('/') or '/'
    return urlunsplit(('https', host, path, query, ''))[:500]


def title_key(title, authors, year=None) -> str:
    """Normalised title (first 14 words), the first author's surname and the year: the last-resort duplicate key
    (a new edition of a book is a different record)."""
    text = unicodedata.normalize('NFKD', clean_text(title)).encode('ascii', 'ignore').decode().lower()
    words = re.findall(r'[a-z0-9]+', text)[:14]
    first = ''
    if authors:
        surname = re.findall(r'[a-z]+', unicodedata.normalize('NFKD', str(authors[0])).encode('ascii', 'ignore')
                             .decode().lower())
        first = surname[0] if surname and ',' in str(authors[0]) else (surname[-1] if surname else '')
    return (' '.join(words) + '|' + first + '|' + (str(year) if year else ''))[:300]


def search_text(record: dict) -> str:
    names = [taxonomy.SUBJECTS[s][0] for s in record.get('subjects') or [] if s in taxonomy.SUBJECTS]
    parts = [record.get('title'), record.get('subtitle'), ' '.join(record.get('authors') or []),
             record.get('publisher'), ' '.join(record.get('keywords') or []), ' '.join(names),
             record.get('doi'), record.get('isbn')]
    return clean_text(' '.join(p for p in parts if p)).lower()


def problems(record: dict) -> list[str]:
    """Why a record cannot be stored (empty when it can)."""
    found = []
    if not clean_text(record.get('title')):
        found.append('no title')
    if not canonical_url(record.get('source_url')):
        found.append('no http(s) source URL')
    if record.get('category') not in CATEGORIES:
        found.append(f'category {record.get("category")!r}')
    if record.get('resource_format', 'link') not in FORMATS:
        found.append(f'format {record.get("resource_format")!r}')
    if record.get('access_status', 'unverified') not in ACCESS:
        found.append(f'access {record.get("access_status")!r}')
    if record.get('academic_level', '') not in LEVELS:
        found.append(f'level {record.get("academic_level")!r}')
    year = record.get('publication_year')
    if year not in (None, '') and not (isinstance(year, int) and 1400 <= year <= 2100):
        found.append(f'year {year!r}')
    return found
