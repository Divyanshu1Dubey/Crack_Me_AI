"""The Django admin's URL prefix comes from DJANGO_ADMIN_PATH (crack_cms.urls.admin_url_path), default "admin/"."""
from __future__ import annotations

import os
from unittest.mock import patch

from django.test import SimpleTestCase
from django.urls import resolve, reverse

from crack_cms import urls


class AdminUrlPathTests(SimpleTestCase):
    def test_unset_or_blank_keeps_the_default(self):
        with patch.dict(os.environ):
            os.environ.pop("DJANGO_ADMIN_PATH", None)
            self.assertEqual(urls.admin_url_path(), "admin/")
        for raw in ("", "   ", "/", "//"):
            self.assertEqual(urls.admin_url_path(raw), "admin/", repr(raw))

    def test_a_custom_path_is_normalised(self):
        self.assertEqual(urls.admin_url_path("staff-7f3c9a"), "staff-7f3c9a/")
        self.assertEqual(urls.admin_url_path("/staff-7f3c9a/"), "staff-7f3c9a/")
        self.assertEqual(urls.admin_url_path(" ops/console~1 "), "ops/console~1/")
        with patch.dict(os.environ, {"DJANGO_ADMIN_PATH": "/hidden.panel/"}):
            self.assertEqual(urls.admin_url_path(), "hidden.panel/")
        # Only the exact reserved first segments are refused: "apis-staff/" cannot shadow "api/".
        self.assertEqual(urls.admin_url_path("apis-staff"), "apis-staff/")

    def test_unsafe_or_reserved_values_fall_back_to_the_default(self):
        for raw in ("api", "API/admin", "media", "static/x", "sentry-debug", "../etc", "a b", "admin?x=1",
                    "<script>", "x//y", "-leading", "%2e%2e"):
            with self.assertLogs("crack_cms.urls", level="WARNING"):
                self.assertEqual(urls.admin_url_path(raw), "admin/", raw)

    def test_the_admin_is_mounted_at_the_configured_prefix(self):
        self.assertEqual(urls.ADMIN_URL_PATH, urls.admin_url_path())
        self.assertEqual(reverse("admin:index"), f"/{urls.ADMIN_URL_PATH}")
        self.assertEqual(resolve(f"/{urls.ADMIN_URL_PATH}login/").url_name, "login")
