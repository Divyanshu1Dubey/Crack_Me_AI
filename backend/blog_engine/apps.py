"""AppConfig for the blog engine (until 2026-11-29 the app ran on Django's default config, which this matches:
the same label and the project's DEFAULT_AUTO_FIELD)."""
from django.apps import AppConfig


class BlogEngineConfig(AppConfig):
    name = "blog_engine"

    def ready(self):
        # post_migrate → the weekly review-due django-q Schedule (blog_engine.schedules).
        from . import signals  # noqa: F401
