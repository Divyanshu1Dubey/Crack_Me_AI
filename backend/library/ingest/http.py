"""Polite HTTP for the library's sources: an honest user agent with no personal data, a minimum interval between
requests to the same host, retries with back-off on 429 and 5xx, a timeout and a response size cap."""
from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from urllib.parse import urlsplit

USER_AGENT = 'CrackCMS-Library/1.0 (+https://www.cracklabs.app/library)'
_last_request: dict[str, float] = {}


class FetchError(Exception):
    pass


def get(url: str, *, accept: str = 'application/json', min_interval: float = 1.0, timeout: int = 40,
        max_bytes: int = 25_000_000, retries: int = 3) -> bytes:
    host = urlsplit(url).netloc
    for attempt in range(retries + 1):
        wait = _last_request.get(host, 0.0) + min_interval - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        request = urllib.request.Request(url, headers={'User-Agent': USER_AGENT, 'Accept': accept})
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:  # noqa: S310 (http/https only)
                _last_request[host] = time.monotonic()
                data = response.read(max_bytes + 1)
        except urllib.error.HTTPError as exc:
            _last_request[host] = time.monotonic()
            if exc.code in (429, 500, 502, 503, 504) and attempt < retries:
                time.sleep(min(90, 5 * 2 ** attempt))
                continue
            raise FetchError(f'HTTP {exc.code} from {host}') from exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            _last_request[host] = time.monotonic()
            if attempt < retries:
                time.sleep(min(60, 3 * 2 ** attempt))
                continue
            raise FetchError(f'{type(exc).__name__} from {host}') from exc
        if len(data) > max_bytes:
            raise FetchError(f'response from {host} is larger than {max_bytes} bytes')
        return data
    raise FetchError(f'no response from {host}')


def get_json(url: str, **kwargs):
    return json.loads(get(url, **kwargs).decode('utf-8'))
