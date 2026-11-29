"""A record's licence, as its source states it, turned into what students may do (LibraryResource.access_status).

Conservative on purpose (CrackCMS is a paid platform):
- CC0 and public-domain marks: public_domain (may be hosted and downloaded);
- CC BY, CC BY-SA and CC BY-ND: download (verbatim copies may be shared, with attribution);
- any NonCommercial licence (BY-NC, BY-NC-SA, BY-NC-ND, the WHO's IGO licences): open_access, read and
  downloaded at the source, never re-hosted here;
- "free to read" without a reuse licence: external; copyright notices: metadata;
- anything else, or nothing: the caller's default, normally unverified.
Never invent a licence version: a label without one stays without one.
"""
from __future__ import annotations

import re

_CC_URL = re.compile(
    r'creativecommons\.org/(?P<kind>licenses|publicdomain)/(?P<code>[a-z-]+)/?(?P<version>\d(?:\.\d)?)?(?:/(?P<port>[a-z]+))?',
    re.I,
)
_CC_TEXT = re.compile(r'\bcc[\s_-]*(?P<code>by(?:[\s_-]*(?:nc|sa|nd))*|0|zero)\b(?:[\s_-]*(?P<version>\d\.\d))?(?:[\s_-]*(?P<igo>igo))?', re.I)


def _label_from_code(code: str, version: str = '', igo: bool = False) -> str:
    code = code.lower()
    if code in ('0', 'zero'):
        return 'CC0 1.0' if not version else f'CC0 {version}'
    parts = [p for p in re.split(r'[\s_-]+', code) if p]
    label = 'CC ' + '-'.join(p.upper() for p in parts)
    if version:
        label += f' {version}'
    if igo:
        label += ' IGO'
    return label


def _access_from_parts(parts: list[str]) -> str:
    if 'NC' in parts:
        return 'open_access'
    return 'download'


def classify(licence_text: str = '', licence_url: str = '', default: str = 'unverified') -> tuple[str, str, str]:
    """(licence label, licence URL, access status) from what the source states."""
    text = (licence_text or '').strip()
    url = (licence_url or '').strip()
    if not url and text.lower().startswith('http'):
        url, text = text, ''

    match = _CC_URL.search(url) if url else None
    if match:
        kind, code = match.group('kind').lower(), match.group('code').lower()
        if kind == 'publicdomain':
            label = 'CC0 1.0' if code == 'zero' else 'Public Domain Mark'
            return label, url, 'public_domain'
        version, port = match.group('version') or '', match.group('port') or ''
        label = _label_from_code(code, version, igo=port.lower() == 'igo')
        return label, url, _access_from_parts(label.replace('CC ', '').split(' ')[0].split('-'))

    low = text.lower()
    if low:
        cc = _CC_TEXT.search(low)
        if cc:
            label = _label_from_code(cc.group('code'), cc.group('version') or '', bool(cc.group('igo')))
            if label.startswith('CC0'):
                return label, url, 'public_domain'
            return label, url, _access_from_parts(label.replace('CC ', '').split(' ')[0].split('-'))
        if 'public domain' in low:
            return 'Public domain', url, 'public_domain'
        if 'open government licence' in low or 'open government license' in low:
            return text[:120], url, 'download'
        if 'free to read' in low or 'free access' in low or 'freely available' in low:
            return text[:120], url, 'external'
        if 'copyright' in low or 'all rights reserved' in low or '©' in low:
            return text[:120], url, 'metadata'
        return text[:120], url, default
    return '', url, default


def hostable(access_status: str) -> bool:
    """Whether a file under this status may be copied to our storage (still needs the source's hosting switch)."""
    return access_status in ('download', 'public_domain')
