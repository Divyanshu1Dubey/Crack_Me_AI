"""Starting Sentry so that error monitoring can never take the site down (crack_cms/settings.py).

sentry-sdk 3.0 rejects ``send_default_pii``; on 2026-11-28 an unpinned install of it made ``sentry_sdk.init``
raise in settings.py, which stopped ``collectstatic`` and every start of the backend. requirements.txt pins the
SDK below 3; this is the second line of defence.
"""
from __future__ import annotations

import sys

# Options every sentry-sdk version accepts.
BASIC_OPTIONS = ("dsn", "integrations", "traces_sample_rate")


def init_sentry(sdk, **options) -> str:
    """Start Sentry with ``options``. If the installed SDK rejects one of them, start it with the basic options only
    (without send_default_pii no personal data is sent); if that fails too, run without Sentry.

    Returns "full", "basic" or "off"."""
    try:
        sdk.init(**options)
        return "full"
    except TypeError as exc:
        print(f"Sentry: {exc}; starting with the basic options only", file=sys.stderr)
    try:
        sdk.init(**{key: options[key] for key in BASIC_OPTIONS if key in options})
        return "basic"
    except Exception as exc:  # noqa: BLE001 - monitoring is optional; the site must start without it
        print(f"Sentry disabled: {exc}", file=sys.stderr)
        return "off"
