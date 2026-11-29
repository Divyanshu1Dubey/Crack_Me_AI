"""Directory of Open Access Books (DOAB, https://www.doabooks.org): peer-reviewed open-access books.

Harvested over OAI-PMH (https://directory.doabooks.org/oai/request), the interface DOAB publishes for harvesting
(https://www.doabooks.org/en/librarians/doab-metadata). DOAB's REST API refuses our address and is not used.

The Books set is walked page by page in the xoai format, the one that carries every DOAB field: each book's own
licence (rights, rightsuri), the publisher's full-text link, DOI, ISBNs, abstract, language and the Thema/BIC subject
classification. Only English books classified under Thema or BIC "M" (Medicine and Nursing) are kept, without
veterinary medicine (MZ). DOAB's metadata is CC0; each book keeps its own licence. Metadata and links only: the
files stay at the publisher. Abstracts are kept only under licences that allow redistribution (CC BY, BY-SA, BY-ND,
CC0). Subjects come from the title, keywords and the most specific Thema/BIC label, never the top-level one.

Resumption tokens are stateless offsets ("xoai///com_20.500.12854_5/100"), and the list is ordered by item UUID. DOAB
answers from several servers whose lists differ slightly (completeListSize 73,408, 73,385 or 73,264 within the same
minute, 2026-11-29): an offset into one server's list repeats or skips records of another's (5.7% of a walk). So every
page of a walk must come from lists of the same size; a page that does not is fetched again. With DOAB_OAI_CACHE_DIR
set, every page is kept on disk (gzipped, page number in the file name) for CACHE_MAX_AGE, so an interrupted harvest
resumes where it stopped and a rerun fetches nothing again.
"""
from __future__ import annotations

import collections
import gzip
import logging
import os
import re
import time
import zlib
from pathlib import Path
from urllib.parse import urlencode, urlsplit

try:  # hardened parser when it is installed
    from defusedxml import ElementTree as ET
except ImportError:  # pragma: no cover - the stdlib parser resolves no external entities
    from xml.etree import ElementTree as ET  # noqa: S405

from .. import licences, records, taxonomy
from . import http

log = logging.getLogger(__name__)

ENDPOINT = 'https://directory.doabooks.org/oai/request'
BOOKS_SET = 'com_20.500.12854_5'
HANDLE_URL = 'https://directory.doabooks.org/handle/'
CACHE_MAX_AGE = 7 * 24 * 3600  # seconds; older pages are fetched again
ATTEMPTS = 8  # answers per page to reach the list the walk follows
RESTARTS = 3  # walks started again on another list before giving up
SOURCE = {
    'key': 'doab',
    'name': 'Directory of Open Access Books (DOAB)',
    'homepage': 'https://www.doabooks.org',
    'terms_url': 'https://www.doabooks.org/en/librarians/doab-metadata',
    'terms_summary': ('Peer-reviewed open-access books; metadata CC0. Each book keeps its own licence, shown on the '
                      'record; files stay at the publisher.'),
    'adapter': 'doab_oai',
}

_OAI = '{http://www.openarchives.org/OAI/2.0/}'
_XOAI = '{http://www.lyncode.com/xoai}'
_ENGLISH = {'en', 'eng', 'english', 'en_us', 'en_gb'}
_SEGMENT = re.compile(r'^([0-9A-Z]+)\s+(.+)$')  # "MJG Endocrinology"
_BARE_CODE = re.compile(r'^[A-Z]{1,6}[0-9]{0,2}$')  # "MJCL"; not BISAC ("MUS000000")
_HANDLE = re.compile(r'^\d+(?:\.\d+)*/\d+$')  # "20.500.12854/129910"
_EXCLUDED = ('MZ',)  # veterinary medicine
_REUSE_ABSTRACT = ('download', 'public_domain')


# --- parsing (xoai) -----------------------------------------------------------------------------------------------

def _text(el) -> str:
    return (el.text or '').strip() if el is not None else ''


def _direct_fields(el) -> dict[str, str]:
    """An xoai element's own <field name="..."> children (the first value of each name)."""
    out: dict[str, str] = {}
    for field in el.findall(_XOAI + 'field'):
        name, value = field.get('name') or '', _text(field)
        if name and value and name not in out:
            out[name] = value
    return out


def _flatten(el, path: list[str], out: dict[str, list[str]]) -> None:
    """Metadata elements as {"dc.contributor.editor": [values]}: in xoai the last element before the values is the
    language ("none", "en_US", "*"), which is dropped from the key."""
    values = [_text(f) for f in el.findall(_XOAI + 'field') if f.get('name') == 'value']
    values = [v for v in values if v]
    if values and len(path) > 1:
        out.setdefault('.'.join(path[:-1]), []).extend(values)
    for child in el.findall(_XOAI + 'element'):
        _flatten(child, path + [child.get('name') or ''], out)


def _bitstreams(el) -> list[dict[str, str]]:
    """The fields of the bitstreams that carry a book's licence or full-text link (DOAB keeps them on the thumbnail),
    with their bundle name; the metadata exports (MARC, ONIX, RIS) are left out."""
    found = []
    for bundle in el.findall(_XOAI + 'element'):
        name = _direct_fields(bundle).get('name', '')
        for item in bundle.iter(_XOAI + 'element'):
            if item.get('name') == 'bitstream':
                fields = _direct_fields(item)
                if any(fields.get(k) for k in ('rights', 'rightsuri', 'oapenidentifierdownloadUrl')):
                    found.append({**fields, 'bundle': name})
    return found


def _linked(el) -> dict[str, list[dict]]:
    """Linked items (the publisher, funders) as {relation: [{"uuid", "handle", "publisher.name": [...]}]}."""
    found: dict[str, list[dict]] = {}
    for item in el.findall(_XOAI + 'element'):
        entry: dict = _direct_fields(item)
        for child in item.findall(_XOAI + 'element'):
            values = [_text(f) for f in child.iter(_XOAI + 'field') if f.get('name') == 'value' and _text(f)]
            if values:
                entry[child.get('name') or ''] = values
        found.setdefault(item.get('name') or '', []).append(entry)
    return found


def parse_record(el) -> dict | None:
    """One OAI-PMH <record> in xoai as a plain dict, or None for a deleted record."""
    header = el.find(_OAI + 'header')
    if header is None or header.get('status') == 'deleted':
        return None
    meta = el.find(f'{_OAI}metadata/{_XOAI}metadata')
    if meta is None:
        return None
    fields: dict[str, list[str]] = {}
    bitstreams: list[dict[str, str]] = []
    linked: dict[str, list[dict]] = {}
    others: dict[str, str] = {}
    for part in meta.findall(_XOAI + 'element'):
        name = part.get('name') or ''
        if name == 'bundles':
            bitstreams = _bitstreams(part)
        elif name == 'linkedItemsMetadata':
            linked = _linked(part)
        elif name == 'others':
            others = _direct_fields(part)
        elif name != 'repository':
            _flatten(part, [name], fields)
    identifier = _text(header.find(_OAI + 'identifier'))
    return {
        'identifier': identifier,
        'datestamp': _text(header.find(_OAI + 'datestamp')),
        'handle': others.get('handle') or identifier.rsplit(':', 1)[-1],
        'fields': fields,
        'bitstreams': bitstreams,
        'linked': linked,
    }


def parse_page(data: bytes) -> tuple[list[dict], str, int | None]:
    """(records, the next resumption token or '', completeListSize) of one ListRecords answer. Anything that is not
    an OAI-PMH answer (a refusal, an error page) raises FetchError."""
    try:
        root = ET.fromstring(data)
    except (ET.ParseError, ValueError) as exc:
        snippet = records.clean_text(data[:300].decode('utf-8', 'replace'), 200)
        raise http.FetchError(f'DOAB answered with something that is not OAI-PMH XML: {snippet!r}') from exc
    if root.tag != _OAI + 'OAI-PMH':
        raise http.FetchError(f'DOAB answered with {root.tag!r}, not an OAI-PMH document')
    error = root.find(_OAI + 'error')
    if error is not None:
        if error.get('code') == 'noRecordsMatch':
            return [], '', 0
        raise http.FetchError(f'DOAB OAI-PMH error {error.get("code")}: {_text(error)[:200]}')
    listing = root.find(_OAI + 'ListRecords')
    if listing is None:
        raise http.FetchError('DOAB OAI-PMH answer has no ListRecords')
    found = [r for r in (parse_record(el) for el in listing.findall(_OAI + 'record')) if r]
    token_el = listing.find(_OAI + 'resumptionToken')
    size = token_el.get('completeListSize', '') if token_el is not None else ''
    return found, _text(token_el), int(size) if size.isdigit() else None


# --- what a record says ---------------------------------------------------------------------------------------------

def _first(raw: dict, key: str) -> str:
    return next((v for v in (raw.get('fields') or {}).get(key) or [] if v), '')


def subject_paths(raw: dict) -> list[list[tuple[str, str]]]:
    """Each Thema or BIC subject classification as [(code, label), ...] from the top level down; a bare code
    ("MJCL", given without its scheme) has no label. Qualifiers (place, language, time: codes that start with a
    digit) and other schemes are left out."""
    paths = []
    for value in (raw.get('fields') or {}).get('dc.subject.classification') or []:
        if _BARE_CODE.match(value.strip()):
            paths.append([(value.strip(), '')])
            continue
        parts = [p.strip() for p in value.split('::') if p.strip()]
        if len(parts) < 2 or not parts[0].lower().startswith(('thema', 'bic')):
            continue
        path = [(m.group(1), m.group(2).strip()) for m in (_SEGMENT.match(p) for p in parts[1:]) if m]
        if path and path[0][0][0].isalpha():
            paths.append(path)
    return paths


def medical_paths(raw: dict) -> list[list[tuple[str, str]]]:
    """The classifications under M (Medicine and Nursing), veterinary medicine excluded."""
    return [p for p in subject_paths(raw) if p[-1][0].startswith('M') and not p[-1][0].startswith(_EXCLUDED)]


def is_veterinary(raw: dict) -> bool:
    """Veterinary books that DOAB codes under M instead of MZ (by their title or subtitle)."""
    fields = raw.get('fields') or {}
    text = ' '.join((fields.get('dc.title') or []) + (fields.get('dc.title.alternative') or [])).lower()
    return 'veterinar' in text


def is_medical(raw: dict) -> bool:
    return bool(medical_paths(raw)) and not is_veterinary(raw)


def is_english(raw: dict) -> bool:
    values = [v.strip().lower() for v in (raw.get('fields') or {}).get('dc.language') or []]
    return any(v in _ENGLISH or v.startswith('english') for v in values)  # "eng", also "English[eng]"


def _deepest_labels(raw: dict) -> list[str]:
    """The most specific label of each subject classification, never a top-level one: "M Medicine and Nursing"
    alone would tag every medical book as nursing. Nursing comes from MQ labels ("MQ Nursing and ancillary
    services", "MQC Nursing", "MQCL3 Paediatric nursing", "MQD Midwifery"); the ancillary ones ("MQS
    Physiotherapy", "MQW Biomedical engineering") do not name it."""
    return list(dict.fromkeys(path[-1][1] for path in subject_paths(raw) if len(path) > 1 and path[-1][1]))


def _bitstream_field(raw: dict, name: str) -> str:
    """A field DOAB stores on the bitstreams (the thumbnail's first): rights, rightsuri, oapenidentifierdownloadUrl."""
    items = sorted(raw.get('bitstreams') or [], key=lambda b: b.get('bundle') != 'THUMBNAIL')
    return next((b[name].strip() for b in items if (b.get(name) or '').strip()), '')


def _http_url(value: str) -> str:
    value = (value or '').strip()
    if value.lower().startswith('www.'):  # some publishers give "www.jstor.org/stable/..."
        value = 'https://' + value
    try:
        parts = urlsplit(value)
    except ValueError:
        return ''
    return value if parts.scheme in ('http', 'https') and parts.netloc else ''


def _is_pdf(url: str) -> bool:
    path = urlsplit(url).path.lower() if url else ''
    return path.endswith('.pdf') or '/pdf' in path


def _names(values) -> list[str]:
    names = [records.clean_text(v, 120) for v in values or []]
    return list(dict.fromkeys(n for n in names if n))[:20]


def _year(value: str) -> int | None:
    match = re.match(r'\s*(\d{4})', value or '')
    year = int(match.group(1)) if match else None
    return year if year and 1400 <= year <= 2100 else None


def _keywords(raw: dict) -> list[str]:
    found: dict[str, str] = {}
    for value in (raw.get('fields') or {}).get('dc.subject.other') or []:
        for part in re.split(r'[,;]', value):
            word = records.clean_text(part, 80)
            if word and word.lower() not in found:
                found[word.lower()] = word
    return list(found.values())[:15]


def _publisher(raw: dict) -> str:
    """DOAB's publisher record, else the imprint: where the two differ the imprint is often a subject ("Medicine",
    "Social Sciences" on Cambridge Elements) or a stray value ("1", "Electronic")."""
    for item in (raw.get('linked') or {}).get('oapen.relation.isPublishedBy') or []:
        names = item.get('publisher.name') or []
        if names:
            return names[0]
    return _first(raw, 'oapen.imprint')


# --- adapter interface ----------------------------------------------------------------------------------------------

def default_query() -> dict:
    # No cache path here: library_sync writes the query into the seed file and the import run.
    return {'set': BOOKS_SET, 'prefix': 'xoai'}


def _page_url(query: dict, token: str) -> str:
    if token:
        return ENDPOINT + '?' + urlencode({'verb': 'ListRecords', 'resumptionToken': token})
    return ENDPOINT + '?' + urlencode({'verb': 'ListRecords', 'metadataPrefix': query['prefix'], 'set': query['set']})


def _cache_file(query: dict, page: int) -> Path | None:
    if not query.get('cache_dir'):
        return None
    return Path(query['cache_dir']) / f'{query["prefix"]}_{query["set"]}_page{page:04d}.xml.gz'


def _read_cache(path: Path | None):
    """The parsed cached page, or None (no cache, too old, damaged)."""
    if path is None:
        return None
    try:
        if time.time() - path.stat().st_mtime > CACHE_MAX_AGE:
            return None
        return parse_page(gzip.decompress(path.read_bytes()))
    except (OSError, EOFError, zlib.error, http.FetchError):
        return None


def _write_cache(path: Path | None, data: bytes) -> None:
    if path is None:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_name(path.name + '.part')
    partial.write_bytes(gzip.compress(data))
    os.replace(partial, path)


def _agrees(size, expected) -> bool:
    return expected is None or size is None or size == expected


def _majority(sizes: collections.Counter):
    return max(sizes, key=lambda s: (sizes[s], s or 0))


def _walk(query: dict, limit: int, expected, votes: collections.Counter):
    """The medical records of one walk in which every page comes from a list of `expected` records (None: the first
    page's size), or the list size to start the walk again with."""
    kept, page, token = [], 0, ''
    while len(kept) < limit:
        path = _cache_file(query, page)
        parsed = _read_cache(path)
        if parsed is not None and not _agrees(parsed[2], expected):
            parsed = None  # cached from a list of another size
        if parsed is None:
            others: collections.Counter = collections.Counter()
            for _attempt in range(ATTEMPTS):
                data = http.get(_page_url(query, token), accept='text/xml, application/xml', min_interval=1.0,
                                timeout=120)
                parsed = parse_page(data)  # a refusal or an OAI-PMH error raises, and nothing is cached
                votes[parsed[2]] += 1
                if _agrees(parsed[2], expected):
                    _write_cache(path, data)
                    log.info('DOAB page %s fetched (%s records)', page, len(parsed[0]))
                    break
                others[parsed[2]] += 1
                log.info('DOAB page %s came from a list of %s records, not %s: asking again', page, parsed[2],
                         expected)
                total = sum(votes.values())
                if total >= 6 and votes[expected] * 3 < total:
                    return _majority(votes)  # the walk follows a minority server's list
            else:
                return _majority(others)  # this page answers only from another list: DOAB's list changed
        if expected is None:
            expected = parsed[2]
        found, next_token, _size = parsed
        kept.extend(raw for raw in found if is_medical(raw) and is_english(raw))
        if not next_token or next_token == token:
            break
        token, page = next_token, page + 1
    return kept[:limit]


def fetch(query: dict | None = None, limit: int = 100):
    """Raw records of English books classified under Medicine and Nursing, walking the set page by page (limit
    counts those books, not the pages' records). Every page comes from lists of one size, and nothing is yielded
    before the walk is complete, so a walk started again on another list yields nothing twice."""
    query = {**default_query(), 'cache_dir': os.environ.get('DOAB_OAI_CACHE_DIR', ''), **(query or {})}
    votes: collections.Counter = collections.Counter()  # list sizes DOAB answered with
    expected = None
    for _ in range(RESTARTS + 1):
        outcome = _walk(query, limit, expected, votes)
        if isinstance(outcome, list):
            yield from outcome
            return
        log.warning('DOAB: walking the list of %s records instead of %s, from the first page again', outcome, expected)
        expected = outcome
    raise http.FetchError('DOAB kept answering from lists of different sizes; try again later')


def _attribution(authors: list[str], edited: bool, year, title: str, publisher: str, licence: str) -> str:
    # DOAB names are mostly "Surname, Given": separate them with semicolons then.
    sep = '; ' if any(',' in a for a in authors[:3]) else ', '
    who = sep.join(authors[:3]) + (' et al.' if len(authors) > 3 else '')
    if who and edited:
        who += ' (eds.)' if len(authors) > 1 else ' (ed.)'
    parts = [f"{who} ({year or 'n.d.'})." if who else f"({year or 'n.d.'}).",
             title if title.endswith(('.', '?', '!')) else title + '.']
    if publisher:
        parts.append(publisher if publisher.endswith('.') else publisher + '.')
    parts.append(f"{licence or 'Open access'} via DOAB.")
    return ' '.join(parts)


def normalize(raw: dict, hint: str | None = None) -> dict | None:
    """A library record, or None for a record that is not an English medical book (fetch yields only those) or has no
    title or DOAB handle."""
    if not (is_medical(raw) and is_english(raw)):
        return None
    title = records.clean_text(_first(raw, 'dc.title'), 500).rstrip('.')
    handle = (raw.get('handle') or '').strip()
    if not title or not _HANDLE.match(handle):
        return None
    subtitle = records.clean_text(_first(raw, 'dc.title.alternative'), 300)
    authors = _names((raw.get('fields') or {}).get('dc.contributor.author'))
    edited = not authors
    if edited:
        authors = _names((raw.get('fields') or {}).get('dc.contributor.editor'))
    publisher = records.clean_text(_publisher(raw), 300)
    year = _year(_first(raw, 'dc.date.issued'))
    rights = _bitstream_field(raw, 'rights') or _first(raw, 'dc.rights')
    rights_uri = _bitstream_field(raw, 'rightsuri') or _first(raw, 'dc.rights.uri')
    licence, licence_url, access = licences.classify(rights, rights_uri, default='external')
    # The publisher's PDF link; other full-text links (Frontiers, JSTOR, doi.org landing pages) are reached from the
    # DOAB record page.
    pdf = _http_url(_bitstream_field(raw, 'oapenidentifierdownloadUrl'))
    pdf = pdf if _is_pdf(pdf) else ''
    keywords = _keywords(raw)
    subjects = taxonomy.classify(f'{title}. {subtitle}' if subtitle else title, ' '.join(keywords),
                                 *_deepest_labels(raw), hint=hint)
    isbn = next((i for i in map(records.norm_isbn, (raw.get('fields') or {}).get('oapen.relation.isbn') or []) if i),
                '')
    description = ''
    if access in _REUSE_ABSTRACT:
        description = records.clean_text(_first(raw, 'dc.description.abstract'), 4000)
    return {
        'title': title,
        'subtitle': subtitle,
        'authors': authors,
        'publisher': publisher,
        'publication_year': year,
        'language': 'en',
        'description': description,
        'category': 'book',
        'resource_format': 'pdf' if pdf else 'link',
        'academic_level': 'pg',
        'access_status': access,
        'licence': licence,
        'licence_url': licence_url,
        'attribution': _attribution(authors, edited and bool(authors), year, title, publisher, licence),
        'source_record_id': handle,
        'source_url': HANDLE_URL + handle,
        'download_url': pdf,
        'doi': records.norm_doi(_first(raw, 'oapen.identifier.doi')),
        'isbn': isbn,
        'pmid': '',
        'pmcid': '',
        'keywords': keywords,
        'subjects': subjects,
        'exams': taxonomy.exams_for(subjects),
    }
