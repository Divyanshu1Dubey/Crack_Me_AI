"""
Management command: import_blog_drafts

Creates the bundled researched articles (blog_engine/seed_data/drafts/<slug>.json) as UNPUBLISHED drafts, each with
the article as a proposed revision that an editor applies or rejects at /admin/blog/revisions (blog_engine.new_drafts).
Nothing is published.

    python manage.py import_blog_drafts            # dry run: what would be created
    python manage.py import_blog_drafts --apply    # every deploy (release.sh, build.sh)
    python manage.py import_blog_drafts --dir PATH # another folder of draft files

A draft is created once: a draft an editor deleted is not created again, and a changed file replaces its draft's
undecided proposal.
"""
from __future__ import annotations

from pathlib import Path

from django.core.management.base import BaseCommand

from blog_engine.new_drafts import DRAFTS_DIR, import_drafts, load_draft_files


class Command(BaseCommand):
    help = "Create the bundled researched articles as unpublished drafts with proposed text (never publishes)."

    def add_arguments(self, parser):
        parser.add_argument("--apply", action="store_true", help="Create the drafts (default: dry run).")
        parser.add_argument("--dir", default=str(DRAFTS_DIR), help="Folder of <slug>.json draft files.")

    def handle(self, *args, apply=False, dir=None, **options):
        folder = Path(dir)
        records = load_draft_files(folder) if folder.is_dir() else []
        report = import_drafts(records, apply=apply)
        self.stdout.write(f"{len(records)} draft file(s) in {folder}")
        self.stdout.write(f"  {'created' if apply else 'would create'} (unpublished, with a proposal): "
                          f"{len(report.created)}")
        self.stdout.write(f"  {'proposed' if apply else 'would propose'} a newer version: {len(report.proposed)}")
        self.stdout.write(f"  already imported: {len(report.unchanged)}")
        self.stdout.write(f"  the draft already has this text: {len(report.current)}")
        if report.deleted:
            self.stdout.write(f"  deleted by an editor, not created again ({len(report.deleted)}): "
                              f"{', '.join(report.deleted[:20])}")
        if report.taken:
            self.stdout.write(self.style.WARNING(
                f"  another post has the slug ({len(report.taken)}): {', '.join(report.taken[:20])}"))
        for name, reason in report.invalid:
            self.stdout.write(self.style.WARNING(f"  invalid {name}: {reason}"))
        if not apply and (report.created or report.proposed):
            self.stdout.write("Dry run: add --apply to create them (they are not published).")
