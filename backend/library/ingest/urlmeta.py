"""Admin URL import: read a page's own metadata (Highwire/Google Scholar citation_* tags, Dublin Core, Open Graph,
<link rel="license">) and, for a DOI, Crossref's record. Nothing is invented: a field the page does not state
stays empty, the licence stays "unverified" until it is stated, and the record waits for an editor (pending).

Only public http(s) addresses: private, loopback and link-local hosts are refused (no server-side request forgery).
"""
from __future__ import annotations

import ipaddress
import socket
from html.parser import HTMLParser
from urllib.parse import quote, urljoin, urlsplit

from .. import licences, records, taxonomy
from . import http

SOURCE = {
    'key': 'admin-url',
    'name': 'Added by an editor',
    'homepage': '',
    'terms_url': '',
    'terms_summary': 'Records added from a URL by an editor; each one is checked before it is published.',
    'adapter': 'url',
}


class UnsafeURL(ValueError):
    pass


def check_public_url(url: str) -> str:
    parts = urlsplit(url.strip())
    if parts.scheme not in ('http', 'https') or not parts.hostname:
        raise UnsafeURL('Only http(s) addresses can be imported.')
    if parts.port not in (None, 80, 443):
        raise UnsafeURL('Only the standard web ports can be imported.')
    try:
        infos = socket.getaddrinfo(parts.hostname, None)
    except socket.gaierror as exc:
        raise UnsafeURL('The address does not resolve.') from exc
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            raise UnsafeURL('Private and internal addresses cannot be imported.')
    return url.strip()


class _MetaParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta: dict[str, list[str]] = {}
        self.links: dict[str, str] = {}
        self.title = ''
        self._in_title = False

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or '') for k, v in attrs}
        if tag == 'meta':
            key = (a.get('name') or a.get('property') or '').strip().lower()
            if key and a.get('content'):
                self.meta.setdefault(key, []).append(a['content'].strip())
        elif tag == 'link' and a.get('rel', '').lower() in ('license', 'canonical') and a.get('href'):
            self.links.setdefault(a['rel'].lower(), a['href'])
        elif tag == 'title':
            self._in_title = True

    def handle_endtag(self, tag):
        if tag == 'title':
            self._in_title = False

    def handle_data(self, data):
        if self._in_title and len(self.title) < 500:
            self.title += data


def _first(meta: dict, *keys: str) -> str:
    for key in keys:
        values = meta.get(key)
        if values:
            return values[0]
    return ''


def _crossref(doi: str) -> dict:
    try:
        data = http.get_json(f'https://api.crossref.org/works/{quote(doi)}', min_interval=1.0, timeout=30, retries=1)
    except (http.FetchError, ValueError):
        return {}
    return data.get('message') or {}


def extract(url: str) -> dict:
    """A normalised library record (status pending) built from the page at `url`."""
    url = check_public_url(url)
    page = http.get(url, accept='text/html,application/xhtml+xml', min_interval=1.0, max_bytes=3_000_000,
                    timeout=30, retries=1)
    parser = _MetaParser()
    parser.feed(page.decode('utf-8', errors='replace'))
    m = parser.meta
    doi = records.norm_doi(_first(m, 'citation_doi', 'dc.identifier', 'prism.doi'))
    cr = _crossref(doi) if doi else {}
    title = records.clean_text(_first(m, 'citation_title', 'dc.title', 'og:title') or (cr.get('title') or [''])[0]
                               or parser.title, 500)
    authors = [records.clean_text(a, 160) for a in (m.get('citation_author') or m.get('dc.creator') or [])][:20]
    if not authors and cr.get('author'):
        authors = [records.clean_text(f"{a.get('family', '')} {a.get('given', '')}".strip(), 160)
                   for a in cr['author']][:20]
    year = None
    date = _first(m, 'citation_publication_date', 'citation_date', 'dc.date', 'article:published_time')
    if date[:4].isdigit():
        year = int(date[:4])
    elif (cr.get('issued') or {}).get('date-parts'):
        try:
            year = int(cr['issued']['date-parts'][0][0])
        except (TypeError, ValueError, IndexError):
            year = None
    licence_url = parser.links.get('license') or next(
        (lic.get('URL') for lic in cr.get('license') or [] if lic.get('URL')), '')
    licence, licence_url, access = licences.classify(_first(m, 'dc.rights', 'citation_license'), licence_url)
    pdf = _first(m, 'citation_pdf_url')
    publisher = records.clean_text(_first(m, 'citation_journal_title', 'citation_publisher', 'dc.publisher',
                                          'og:site_name') or (cr.get('container-title') or [''])[0]
                                   or cr.get('publisher', ''), 300)
    description = records.clean_text(_first(m, 'description', 'og:description', 'dc.description'), 1200)
    subjects = taxonomy.classify(title, description)
    return {
        'title': title,
        'authors': authors,
        'publisher': publisher,
        'publication_year': year,
        'description': description if access in ('download', 'public_domain') else '',
        'category': 'article' if doi else 'web',
        'resource_format': 'pdf' if pdf else 'html',
        'access_status': access,
        'licence': licence,
        'licence_url': licence_url,
        'source_record_id': '',
        'source_url': urljoin(url, parser.links.get('canonical') or url),
        'download_url': urljoin(url, pdf) if pdf else '',
        'cover_url': urljoin(url, _first(m, 'og:image')) if _first(m, 'og:image') else '',
        'doi': doi,
        'isbn': records.norm_isbn(_first(m, 'citation_isbn')),
        'keywords': [records.clean_text(k, 80) for k in _first(m, 'citation_keywords', 'keywords').split(',')
                     if records.clean_text(k)][:12],
        'subjects': subjects,
        'exams': taxonomy.exams_for(subjects),
        'status': 'pending',
        'metadata_origin': 'extracted',
    }
