"""Watch official recruitment pages for changes (``manage.py check_job_sources``).

For each active OfficialSource the check downloads the page once, reduces it to the set of links it points to (a
notice or a PDF appears as a new link; clocks, counters and banners do not change it), and compares the hash of that
set with the last check. A change sets ``changed_at`` and stores the links that appeared, for an admin to read; the
admin then adds or updates a listing by hand and verifies it (jobs.official_sources). A PDF source is hashed whole.

Nothing here creates, edits or approves a Job, and only official pages are fetched.
"""
from __future__ import annotations

import hashlib
import re
import urllib.request
from dataclasses import dataclass
from html.parser import HTMLParser
from urllib.parse import urljoin, urldefrag

from django.utils import timezone

from .official_sources import official_url

USER_AGENT = 'Mozilla/5.0 (compatible; link-checker/1.0)'
TIMEOUT_SECONDS = 25
MAX_BYTES = 5 * 1024 * 1024
MAX_LINKS = 1000
MAX_NEW_LINKS = 50


@dataclass
class Page:
    status: int
    content_type: str
    body: bytes
    url: str


def fetch(url: str) -> Page:
    request = urllib.request.Request(url, headers={'User-Agent': USER_AGENT, 'Accept': 'text/html,application/pdf,*/*'})
    with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:  # nosec B310: official https/http pages only
        return Page(response.status, response.headers.get('Content-Type', ''), response.read(MAX_BYTES), response.geturl())


class _Links(HTMLParser):
    def __init__(self, base: str):
        super().__init__(convert_charrefs=True)
        self.base, self.links = base, set()

    def handle_starttag(self, tag, attrs):
        if tag.lower() not in ('a', 'iframe', 'embed'):
            return
        for name, value in attrs:
            if name.lower() in ('href', 'src') and value and not value.strip().lower().startswith(('javascript:', 'mailto:', 'tel:', '#')):
                self.links.add(urldefrag(urljoin(self.base, value.strip()))[0])


def page_links(html: str, base: str) -> list[str]:
    parser = _Links(base)
    try:
        parser.feed(html)
    except Exception:  # a malformed page: keep the links found so far
        pass
    return sorted(link for link in parser.links if re.match(r'https?://', link, re.I))[:MAX_LINKS]


def snapshot(page: Page) -> tuple[str, list[str]]:
    """(hash, links) of a page: the link set of an HTML page, the bytes of anything else (a PDF)."""
    if 'html' in page.content_type.lower() or page.body[:200].lstrip().lower().startswith((b'<!doctype html', b'<html')):
        charset = re.search(r'charset=([\w-]+)', page.content_type, re.I)
        html = page.body.decode(charset.group(1) if charset else 'utf-8', errors='replace')
        links = page_links(html, page.url)
        return hashlib.sha256('\n'.join(links).encode()).hexdigest(), links
    return hashlib.sha256(page.body).hexdigest(), []


def check_source(source, *, fetch_page=None, save=True) -> str:
    """Check one source; returns 'changed', 'unchanged', 'first check' or 'error: …'."""
    now = timezone.now()
    if not official_url(source.url):
        outcome = 'error: not an official recruitment site'
        source.last_status = outcome
    else:
        try:
            page = (fetch_page or fetch)(source.url)
            digest, links = snapshot(page)
            source.last_status = f'HTTP {page.status}'
            if not source.content_hash:
                outcome = 'first check'
            elif digest != source.content_hash:
                outcome = 'changed'
                source.changed_at = now
                source.new_links = sorted(set(links) - set(source.links or []))[:MAX_NEW_LINKS]
            else:
                outcome = 'unchanged'
            source.content_hash, source.links = digest, links
        except Exception as exc:  # HTTP errors, timeouts, DNS, TLS: recorded, the next run tries again
            outcome = f'error: {type(exc).__name__}: {exc}'[:120]
            source.last_status = outcome
    source.last_checked_at = now
    if save:
        source.save()
    return outcome
