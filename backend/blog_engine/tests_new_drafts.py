"""New researched articles (blog_engine.new_drafts, blog_engine.draft_checks, seed_data/drafts/):

* the checks refuse what would break a page or the site's rules and flag what a person must look at;
* every bundled draft passes them;
* the import creates an unpublished, undated draft with the article as a proposal, once per slug, and never
  touches a post it did not create or re-creates one an editor deleted;
* applying the proposal fills the draft without publishing it; the post is dated the day it goes live.
"""
from __future__ import annotations

import io
import json
import re
import shutil
import tempfile
from datetime import date
from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import SimpleTestCase, TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from blog_engine.draft_checks import DRAFTS_DIR, LinkContext, check_draft, default_context
from blog_engine.editorial import NEW_ARTICLE_NOTE, apply_revision
from blog_engine.models import BlogPost, BlogPostRevision, GeneratedBlogDraft
from blog_engine.new_drafts import LEDGER_KIND, import_drafts, load_draft_files

User = get_user_model()
TODAY = date(2026, 11, 16)
SENTENCE = ("Light's criteria compare pleural fluid protein and lactate dehydrogenase with the serum values, and "
            "the result is read together with the history, the examination and the imaging. ")


def body_text(sections: int = 6, paragraphs: int = 6) -> str:
    parts = ["An exudate meets at least one of Light's criteria; a transudate meets none. Sodium of 130 mmol/L and "
             "albumin of 3.1 g/dL are laboratory values, not doses. Use the "
             "[Light's criteria calculator](/tools/lights-criteria-calculator) and read the "
             "[tuberculosis deep dive](/blog/deep-dive-tuberculosis)."]
    for number in range(1, sections + 1):
        parts.append(f"## Section {number}")
        parts += [(SENTENCE * 2).strip()] * paragraphs
    return "\n\n".join(parts)


def record(**changes) -> dict:
    refs = [{"label": f"Reference page {i} - Publisher", "url": f"https://www.ncbi.nlm.nih.gov/books/NBK00000{i}/"}
            for i in range(1, 5)]
    values = {
        "slug": "test-new-article",
        "title": "Pleural Fluid Basics: A Test Article Title",
        "description": ("How Light's criteria separate exudates from transudates, which pleural fluid tests matter "
                        "and how the topic is examined."),
        "excerpt": "Light's criteria, the key pleural fluid tests and the exam patterns, in one place.",
        "category": "Clinical Concepts",
        "subcategory": "Respiratory medicine",
        "tags": ["pleural effusion", "light's criteria"],
        "difficulty": "intermediate",
        "article_type": "diagnostic_approach",
        "related_exam_paths": ["/cms", "/neet-pg"],
        "primary_cta": {"label": "Open the Light's criteria calculator", "href": "/tools/lights-criteria-calculator"},
        "body": body_text(),
        "faqs": [{"q": f"Test question number {i}?", "a": "A short answer that agrees with the body and has more "
                                                          "than twelve words in it."} for i in range(1, 5)],
        "references": refs,
        "sources_checked": [ref["url"] for ref in refs] + ["https://www.who.int/"],
        "notes": "Check the protein and LDH thresholds against the original paper; nothing was left out of this "
                 "test article.",
        "ai_assisted": True,
    }
    values.update(changes)
    return values


CONTEXT = LinkContext(blog_slugs=frozenset({"deep-dive-tuberculosis"}),
                      tool_slugs=frozenset({"lights-criteria-calculator"}),
                      routes=(re.compile(r"^/cms/?$"), re.compile(r"^/questions/?$")))


def check(rec, filename="test-new-article.json"):
    return check_draft(rec, filename, context=CONTEXT, today=TODAY)


class DraftChecksTests(SimpleTestCase):
    def test_a_complete_draft_passes_without_warnings(self):
        result = check(record())
        self.assertEqual(result.errors, [])
        self.assertEqual(result.warnings, [])

    def test_structure_errors(self):
        cases = {
            "unknown keys": record(extra="x"),
            "slug": record(slug="Not A Slug"),
            "file name must be": record(slug="other-slug"),
            "title: the site name": record(title="Pleural Fluid Basics for Exams | CrackCMS"),
            "category": record(category="Medicine"),
            "article_type": record(article_type="essay"),
            "ai_assisted": record(ai_assisted=False),
            "faqs": record(faqs=[]),
            "notes": record(notes="Check it."),
            "description": record(description="Too short."),
            "related_exam_paths": record(related_exam_paths=["/somewhere"]),
        }
        for expected, rec in cases.items():
            with self.subTest(expected):
                self.assertTrue(any(expected in error for error in check(rec).errors), check(rec).errors)

    def test_an_existing_article_slug_is_refused(self):
        rec = record(slug="deep-dive-tuberculosis")
        self.assertIn("slug: an existing article already uses it", check(rec, "deep-dive-tuberculosis.json").errors)

    def test_references_must_be_opened_web_pages_from_citable_sites(self):
        refs = record()["references"]
        for url, expected in (("https://en.wikipedia.org/wiki/Pleural_effusion", "not a source this site cites"),
                              ("https://www.who.int/docs/report.pdf", "a PDF"),
                              ("https://testbook.com/upsc-cms", "not a source this site cites")):
            rec = record(references=refs[:3] + [{"label": "A cited page", "url": url}],
                         sources_checked=[r["url"] for r in refs] + [url])
            with self.subTest(url):
                self.assertTrue(any(expected in error for error in check(rec).errors), check(rec).errors)
        unopened = record(sources_checked=[r["url"] for r in refs[:3]])
        self.assertTrue(any("not in sources_checked" in error for error in check(unopened).errors))

    def test_a_paper_is_cited_by_its_pubmed_page_not_the_api_address(self):
        refs = record()["references"]
        api = "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:11556941%20AND%20SRC:MED&format=json"
        rec = record(references=refs[:3] + [{"label": "Kroenke K et al. The PHQ-9 - J Gen Intern Med, 2001", "url": api}],
                     sources_checked=[r["url"] for r in refs] + [api])
        errors = check(rec).errors
        self.assertTrue(any("https://pubmed.ncbi.nlm.nih.gov/11556941/" in e for e in errors), errors)
        fixed = record(references=refs[:3] + [{"label": "Kroenke K et al. The PHQ-9 - J Gen Intern Med, 2001",
                                               "url": "https://pubmed.ncbi.nlm.nih.gov/11556941/"}],
                       sources_checked=[r["url"] for r in refs] + [api])
        self.assertEqual(check(fixed).errors, [], "the API record of the same PMID counts as opened")
        other = record(references=refs[:3] + [{"label": "Another paper - Journal, 2020",
                                               "url": "https://pubmed.ncbi.nlm.nih.gov/12345678/"}],
                       sources_checked=[r["url"] for r in refs] + [api])
        self.assertTrue(any("not in sources_checked" in e for e in check(other).errors))

    def test_body_rules(self):
        for body, expected in (
            ("# A title\n\n" + body_text(), "no level-1 heading"),
            (body_text(sections=2, paragraphs=20), "at least 4 section headings"),
            (body_text(sections=1, paragraphs=1), "words (write"),
            (body_text() + "\n\n<script>alert(1)</script>", "no scripts"),
            (body_text() + "\n\nSee [this](/tools/not-a-tool).", "no tool has this slug"),
            (body_text() + "\n\nSee [this](/blog/a-draft-not-published).", "no published article"),
            (body_text() + "\n\nSee [this](/nowhere).", "no page at this path"),
        ):
            with self.subTest(expected):
                self.assertTrue(any(expected in error for error in check(record(body=body)).errors))

    def test_warnings_for_a_person_to_look_at(self):
        extra = ("\n\nGive 500 mg twice daily. Urine output below 0.5 mL/kg/h is a criterion. The 2027 exam will "
                 "be held. UPSC CMS is computer-based. This article is medically reviewed.")
        warnings = " | ".join(check(record(body=body_text() + extra)).warnings)
        for expected in ("possible dose", "dosing frequency", "per-weight quantity", "mentions 2027",
                         "computer-based wording", "review or guarantee wording"):
            self.assertIn(expected, warnings)

    def test_laboratory_values_and_bmi_are_not_flagged(self):
        extra = "\n\nHb 9 g/dL, glucose 180 mg/dL, eGFR 60 mL/min/1.73 m², BMI 23 kg/m², protein 300 mg/24 h."
        self.assertEqual(check(record(body=body_text() + extra)).warnings, [])


class BundledDraftsTests(SimpleTestCase):
    """Every file in seed_data/drafts/ is a valid draft (the deploy's import refuses invalid ones)."""

    def test_every_bundled_draft_passes_the_checks(self):
        context = default_context()
        files = sorted(DRAFTS_DIR.glob("*.json"))
        slugs = set()
        for path in files:
            with self.subTest(path.name):
                rec = json.loads(path.read_text(encoding="utf-8"))
                self.assertEqual(check_draft(rec, path.name, context=context).errors, [])
                slugs.add(rec["slug"])
        rewrites = {p.stem for p in (DRAFTS_DIR.parent / "revisions").glob("*.json")}
        self.assertEqual(slugs & rewrites, set(), "a new article must not reuse an existing article's slug")

    def test_the_drafts_folder_documents_its_rules(self):
        readme = (DRAFTS_DIR / "README.md").read_text(encoding="utf-8")
        for rule in ("ever published automatically", "No medication doses", "Read web pages only",
                     "pen-and-paper exam"):
            self.assertIn(rule, readme)


class BundledDraftsImportTests(TestCase):
    """What the deploy's `import_blog_drafts --apply` does with the bundled files: every one becomes an unpublished
    draft with its text as a proposal, none is refused by the admin editor's validation, nothing is published."""

    def test_every_bundled_draft_imports_unpublished_with_a_proposal(self):
        records = load_draft_files(DRAFTS_DIR)
        report = import_drafts(records, apply=True)
        self.assertEqual(report.invalid, [])
        self.assertEqual(len(report.created), len(records))
        self.assertFalse(BlogPost.objects.filter(is_published=True).exists())
        self.assertEqual(BlogPostRevision.objects.filter(status="proposed").count(), len(records))
        self.assertEqual(import_drafts(records, apply=True).unchanged, [r["slug"] for _, r in records])
        for _, rec in records:
            notes = rec["notes"]
            self.assertTrue("Fact-check (November 2026)" in notes or "Independent fact-check: not run." in notes,
                            f"{rec['slug']}: the notes say whether the text was independently fact-checked")


class ImportDraftsTests(TestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.dir, ignore_errors=True)

    def write(self, rec=None):
        rec = rec or record()
        (self.dir / f"{rec['slug']}.json").write_text(json.dumps(rec), encoding="utf-8")
        return rec

    def run_import(self, apply=True):
        return import_drafts(load_draft_files(self.dir), apply=apply)

    def test_dry_run_creates_nothing(self):
        self.write()
        report = self.run_import(apply=False)
        self.assertEqual(report.created, ["test-new-article"])
        self.assertFalse(BlogPost.objects.exists())
        self.assertFalse(GeneratedBlogDraft.objects.exists())

    def test_apply_creates_an_unpublished_undated_draft_with_the_article_as_a_proposal(self):
        rec = self.write()
        report = self.run_import()
        self.assertEqual(report.created, ["test-new-article"])
        post = BlogPost.objects.get(slug="test-new-article")
        self.assertFalse(post.is_published)
        self.assertEqual(post.editorial_status, "draft")
        self.assertEqual((post.title, post.category, post.tags), (rec["title"], rec["category"], rec["tags"]))
        self.assertEqual((post.body, post.date_published, post.reviewed_by), ("", "", ""))
        self.assertFalse(post.ai_assisted)
        self.assertEqual(GeneratedBlogDraft.objects.get(slug=post.slug).kind, LEDGER_KIND)
        revision = BlogPostRevision.objects.get(post=post)
        self.assertEqual(revision.status, "proposed")
        self.assertEqual(revision.source, "new-draft:test-new-article.json")
        self.assertEqual(revision.content["body"], rec["body"])
        self.assertTrue(revision.ai_assisted)
        self.assertIn("thresholds", revision.notes)
        self.assertEqual(revision.sources_checked, rec["sources_checked"])

    def test_a_rerun_is_already_imported_and_a_changed_file_replaces_the_undecided_proposal(self):
        self.write()
        self.run_import()
        again = self.run_import()
        self.assertEqual((again.created, again.unchanged), ([], ["test-new-article"]))
        self.assertEqual(BlogPostRevision.objects.count(), 1)
        self.write(record(body=body_text() + "\n\nA corrected sentence."))
        changed = self.run_import()
        self.assertEqual(changed.proposed, ["test-new-article"])
        statuses = sorted(BlogPostRevision.objects.values_list("status", flat=True))
        self.assertEqual(statuses, ["proposed", "superseded"])
        self.assertEqual(BlogPost.objects.count(), 1)

    def test_a_deleted_draft_is_not_created_again_and_another_post_is_never_touched(self):
        self.write()
        self.run_import()
        BlogPost.objects.filter(slug="test-new-article").delete()
        self.assertEqual(self.run_import().deleted, ["test-new-article"])
        self.assertFalse(BlogPost.objects.filter(slug="test-new-article").exists())

        theirs = record(slug="their-article")
        self.write(theirs)
        BlogPost.objects.create(slug="their-article", title="Theirs", description="d", excerpt="e", category="Career",
                                author="Editor", author_role="Editor", date_published="2026-01-01", body="Their text.")
        self.assertIn("their-article", self.run_import().taken)
        self.assertEqual(BlogPost.objects.get(slug="their-article").body, "Their text.")
        self.assertFalse(BlogPostRevision.objects.filter(post__slug="their-article").exists())

    def test_an_invalid_file_creates_nothing(self):
        self.write(record(references=[]))
        report = self.run_import()
        self.assertEqual(report.created, [])
        self.assertEqual(len(report.invalid), 1)
        self.assertFalse(BlogPost.objects.exists())

    def test_applying_fills_the_draft_without_publishing_and_publishing_dates_it_that_day(self):
        rec = self.write()
        self.run_import()
        revision = BlogPostRevision.objects.get()
        apply_revision(revision.id)
        post = BlogPost.objects.get(slug="test-new-article")
        self.assertEqual(post.body, rec["body"])
        self.assertEqual(len(post.references), 4)
        self.assertFalse(post.is_published)
        self.assertTrue(post.ai_assisted)
        self.assertEqual(post.revision_log[-1]["note"], NEW_ARTICLE_NOTE)
        self.assertEqual(post.date_published, "")
        post.is_published = True
        post.save(update_fields=["is_published"])
        post.refresh_from_db()
        self.assertEqual(post.date_published, timezone.localdate().isoformat())
        self.assertEqual(post.editorial_status, "published")

    def test_the_command_reports_a_dry_run(self):
        self.write()
        out = io.StringIO()
        call_command("import_blog_drafts", "--dir", str(self.dir), stdout=out)
        self.assertIn("would create (unpublished, with a proposal): 1", out.getvalue())
        self.assertIn("Dry run", out.getvalue())
        self.assertFalse(BlogPost.objects.exists())


class NewArticleAdminTests(TestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.dir, ignore_errors=True)
        rec = record()
        (self.dir / f"{rec['slug']}.json").write_text(json.dumps(rec), encoding="utf-8")
        import_drafts(load_draft_files(self.dir), apply=True)
        self.old = BlogPost.objects.create(
            slug="old-article", title="Old", description="d", excerpt="e", category="Career", author="Editor",
            author_role="Editor", date_published="2026-01-01", body="## Old\n\n" + "Old text here. " * 40)
        BlogPostRevision.objects.create(post=self.old, source="bundled:old-article.json", content={}, content_hash="x")
        self.admin = APIClient()
        self.admin.force_authenticate(User.objects.create_user(
            username="nd_admin", password="x-Strong-Pass-1", role="admin"))

    @staticmethod
    def rows(response):
        data = response.data
        return data["results"] if isinstance(data, dict) else data

    def test_the_revisions_list_separates_new_articles_from_rewrites(self):
        new = self.rows(self.admin.get("/api/blog/revisions/?kind=new"))
        self.assertEqual([(r["post_slug"], r["is_new_article"]) for r in new], [("test-new-article", True)])
        rewrites = self.rows(self.admin.get("/api/blog/revisions/?kind=rewrite"))
        self.assertEqual([(r["post_slug"], r["is_new_article"]) for r in rewrites], [("old-article", False)])

    def test_a_draft_may_stay_undated_but_a_live_article_keeps_its_date(self):
        draft = BlogPost.objects.get(slug="test-new-article")
        response = self.admin.patch(f"/api/blog/posts/{draft.id}/", {"date_published": ""}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        response = self.admin.patch(f"/api/blog/posts/{self.old.id}/", {"date_published": ""}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("date_published", response.data)
