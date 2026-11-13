"""
Management command: import_blog_revisions

Loads the bundled article rewrites (blog_engine/seed_data/revisions/<slug>.json) as PROPOSED revisions of the
matching posts. Nothing on the site changes: a blog admin previews each proposal at /admin/blog/revisions and
applies or rejects it (blog_engine.editorial).

    python manage.py import_blog_revisions            # dry run: what would be proposed
    python manage.py import_blog_revisions --apply    # every deploy (release.sh, build.sh)
    python manage.py import_blog_revisions --dir PATH # another folder of revision files

A file is proposed once per post and text: re-running finds it already imported (proposed, applied or rejected),
a post that already has the text is skipped, and a changed file replaces its earlier undecided proposal.
"""
from __future__ import annotations

from pathlib import Path

from django.core.management.base import BaseCommand

from blog_engine.editorial import REVISIONS_DIR, import_revisions, load_revision_files


class Command(BaseCommand):
    help = "Propose the bundled blog article rewrites as revisions (never publishes them)."

    def add_arguments(self, parser):
        parser.add_argument("--apply", action="store_true", help="Create the proposals (default: dry run).")
        parser.add_argument("--dir", default=str(REVISIONS_DIR), help="Folder of <slug>.json revision files.")

    def handle(self, *args, apply=False, dir=None, **options):
        folder = Path(dir)
        records = load_revision_files(folder) if folder.is_dir() else []
        report = import_revisions(records, apply=apply)
        verb = "proposed" if apply else "would propose"
        self.stdout.write(f"{len(records)} revision file(s) in {folder}")
        self.stdout.write(f"  {verb}: {len(report.created)}")
        self.stdout.write(f"  already imported: {len(report.unchanged)}")
        self.stdout.write(f"  the post already has this text: {len(report.current)}")
        if report.missing:
            self.stdout.write(f"  no post with the slug ({len(report.missing)}): {', '.join(report.missing[:20])}")
        for name, reason in report.invalid:
            self.stdout.write(self.style.WARNING(f"  invalid {name}: {reason}"))
        if not apply and report.created:
            self.stdout.write("Dry run: add --apply to create the proposals (they are not published).")
