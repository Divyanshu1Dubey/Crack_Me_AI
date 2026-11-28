"""Error monitoring can never take the site down (crack_cms.sentry_setup): on 2026-11-28 sentry-sdk 3.0, installed
unpinned, rejected send_default_pii inside settings.py and stopped collectstatic and every backend start."""
from pathlib import Path

from django.conf import settings
from django.test import SimpleTestCase

from crack_cms.sentry_setup import init_sentry


class FakeSDK:
    """sentry_sdk.init that rejects the given option names the way sentry-sdk does ("Unknown option")."""

    def __init__(self, reject=()):
        self.reject = set(reject)
        self.calls = []

    def init(self, **options):
        self.calls.append(options)
        unknown = sorted(self.reject & set(options))
        if unknown:
            raise TypeError(f"Unknown option {unknown[0]!r}")


OPTIONS = {"dsn": "https://key@example.invalid/1", "integrations": ["django"], "traces_sample_rate": 0.1,
           "send_default_pii": False, "event_scrubber": object()}


class InitSentryTests(SimpleTestCase):
    def test_all_options_when_the_sdk_accepts_them(self):
        sdk = FakeSDK()
        self.assertEqual(init_sentry(sdk, **OPTIONS), "full")
        self.assertEqual(sdk.calls, [OPTIONS])

    def test_an_sdk_that_rejects_an_option_starts_with_the_basic_ones(self):
        sdk = FakeSDK(reject={"send_default_pii"})   # sentry-sdk 3.0
        self.assertEqual(init_sentry(sdk, **OPTIONS), "basic")
        self.assertEqual(sdk.calls[-1], {"dsn": OPTIONS["dsn"], "integrations": ["django"], "traces_sample_rate": 0.1})

    def test_the_site_starts_without_sentry_when_even_that_fails(self):
        sdk = FakeSDK(reject={"dsn"})
        self.assertEqual(init_sentry(sdk, **OPTIONS), "off")
        self.assertEqual(len(sdk.calls), 2)

    def test_requirements_keep_sentry_below_3(self):
        requirements = (Path(settings.BASE_DIR) / "requirements.txt").read_text(encoding="utf-8")
        line = next(line for line in requirements.splitlines() if line.startswith("sentry-sdk"))
        self.assertIn("<3", line.split("#")[0])
