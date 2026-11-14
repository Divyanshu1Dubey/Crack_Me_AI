"""The blog's editorial workflow (blog_engine.editorial): statuses, medical review, proposed revisions, feedback.

* The editorial status always agrees with is_published, and "Medically reviewed" needs a recorded review.
* A medical review shows only for a verified, consenting reviewer and only while the article has the reviewed text.
* Bundled rewrites become proposals once; nothing reaches readers until an admin applies one; apply keeps the
  previous text (revert) and adds a public revision-history line.
* "Was this helpful?" is anonymous, throttled and only for public posts; admins read and resolve it.
"""
from __future__ import annotations

import io
import json
import shutil
import tempfile
from datetime import date, timedelta
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import SimpleTestCase, TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from blog_engine.editorial import (
    REVISION_FIELDS,
    EditorialError,
    import_revisions,
    load_revision_files,
    revision_hash,
)
from blog_engine.editorial_options import ARTICLE_TYPE_CHOICES, EDITORIAL_STATUS_CHOICES, infer_article_type
from blog_engine.models import BlogFeedback, BlogPost, BlogPostRevision, MedicalReviewer, ToolFeedback

User = get_user_model()
BODY = "## Overview\n\n" + ("Real article text about anaemia in pregnancy. " * 40).strip()
BASE = {"description": "d", "excerpt": "e", "category": "Subject Prep", "subcategory": "OBG",
        "author": "CrackCMS Editorial Team", "author_role": "Clinical Content Editors, CrackCMS",
        "date_published": "2026-10-01"}


def client_for(user=None):
    client = APIClient()
    if user is not None:
        client.force_authenticate(user)
    return client


def make_post(slug="anaemia-in-pregnancy", **extra):
    values = {**BASE, "title": "Anaemia in pregnancy", "body": BODY, **extra}
    return BlogPost.objects.create(slug=slug, **values)


def make_reviewer(**extra):
    values = {"slug": "dr-test", "name": "Dr Test Reviewer", "qualifications": "MBBS, MS (OBG)",
              "specialty": "Obstetrics and Gynaecology", "identity_verified_on": date(2026, 11, 1),
              "consent_to_publish": True, **extra}
    return MedicalReviewer.objects.create(**values)


class OptionsTests(SimpleTestCase):
    def test_the_brief_states_and_types(self):
        self.assertEqual(len(EDITORIAL_STATUS_CHOICES), 9)
        self.assertEqual(len(ARTICLE_TYPE_CHOICES), 20)

    def test_article_type_inference(self):
        self.assertEqual(infer_article_type("Career", "Job Profiles", "x"), "career_guidance")
        self.assertEqual(infer_article_type("Career", "UPSC CMS vs NEET PG", "x"), "comparison")
        self.assertEqual(infer_article_type("Exam Strategy", "", "cms-vs-neet-pg"), "comparison")
        self.assertEqual(infer_article_type("Subject Prep", "PSM", "psm"), "public_health")
        self.assertEqual(infer_article_type("Subject Prep", "Surgery", "surgery-notes"), "revision_notes")
        self.assertEqual(infer_article_type("Subject Prep", "OBG", "deep-dive-gynecological-oncology"), "disease_guide")
        self.assertEqual(infer_article_type("UPSC CMS", "Paper analysis", "upsc-cms-2024"), "exam_guide")
        self.assertEqual(infer_article_type("Clinical Concepts", "Cardiology", "x"), "clinical_concept")
        self.assertEqual(infer_article_type("Something new", "", "x"), "medical_explainer")


class StatusTests(TestCase):
    def setUp(self):
        self.admin = client_for(User.objects.create_user(username="ed_admin", password="x-Strong-Pass-1", role="admin"))

    def test_status_follows_the_publish_state(self):
        post = make_post()
        self.assertEqual(post.editorial_status, "published")
        self.assertEqual(post.article_type, "revision_notes")
        self.admin.post(f"/api/blog/posts/{post.id}/toggle-publish/")
        post.refresh_from_db()
        self.assertEqual((post.is_published, post.editorial_status), (False, "draft"))
        self.admin.post(f"/api/blog/posts/{post.id}/toggle-publish/")
        post.refresh_from_db()
        self.assertEqual((post.is_published, post.editorial_status), (True, "published"))
        draft = make_post("a-draft", is_published=False)
        self.assertEqual(draft.editorial_status, "draft")

    def test_status_rules(self):
        live, draft = make_post(), make_post("a-draft", is_published=False)
        patch = lambda post, data: self.admin.patch(f"/api/blog/posts/{post.id}/", data, format="json")  # noqa: E731
        # Never "Medically reviewed" without a recorded review.
        response = patch(draft, {"editorial_status": "medically_reviewed"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("medical review", str(response.data["editorial_status"]))
        # Needs update is for live posts; a live post is unpublished before a pre-publication status.
        self.assertEqual(patch(draft, {"editorial_status": "needs_update"}).status_code, 400)
        self.assertEqual(patch(live, {"editorial_status": "awaiting_medical_review"}).status_code, 400)
        self.assertEqual(patch(live, {"editorial_status": "draft", "is_published": True}).status_code, 400)
        # Consistent changes work: the status decides the publish state when it is not given.
        self.assertEqual(patch(draft, {"editorial_status": "source_verified"}).data["editorial_status"], "source_verified")
        response = patch(live, {"editorial_status": "needs_update"})
        self.assertEqual((response.data["editorial_status"], response.data["is_published"]), ("needs_update", True))
        response = patch(live, {"editorial_status": "archived"})
        self.assertEqual((response.data["editorial_status"], response.data["is_published"]), ("archived", False))
        response = patch(draft, {"editorial_status": "published"})
        self.assertEqual((response.data["editorial_status"], response.data["is_published"]), ("published", True))
        # The editor's checkbox alone keeps the status in step.
        response = patch(draft, {"is_published": False})
        self.assertEqual(response.data["editorial_status"], "draft")

    def test_revision_history_kinds(self):
        post = make_post()
        log = [{"date": "2026-11-01", "note": "Fixed the iron dose table.", "kind": "correction"},
               {"date": "2026-11-02", "note": "Added FAQs.", "kind": "update"}]
        response = self.admin.patch(f"/api/blog/posts/{post.id}/", {"revision_log": log}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["revision_log"],
                         [log[0], {"date": "2026-11-02", "note": "Added FAQs."}])
        bad = [{"date": "2026-11-01", "note": "x", "kind": "secret"}]
        self.assertEqual(self.admin.patch(f"/api/blog/posts/{post.id}/", {"revision_log": bad}, format="json")
                         .status_code, 400)
        # A "Medical review" line cannot be typed in; one the review action wrote can be kept.
        fake = [{"date": "2026-11-01", "note": "Medically reviewed by Dr Nobody.", "kind": "review"}]
        response = self.admin.patch(f"/api/blog/posts/{post.id}/", {"revision_log": fake}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("review action", str(response.data["revision_log"]))
        post.refresh_from_db()
        post.revision_log = post.revision_log + fake
        post.save()  # as record_medical_review writes it
        kept = post.revision_log
        response = self.admin.patch(f"/api/blog/posts/{post.id}/", {"revision_log": kept}, format="json")
        self.assertEqual(response.status_code, 200, response.data)


class MedicalReviewTests(TestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(username="mr_admin", password="x-Strong-Pass-1", role="admin")
        self.admin = client_for(self.admin_user)
        self.post = make_post()
        self.url = f"/api/blog/posts/{self.post.id}/medical-review/"

    def review(self, reviewer, **extra):
        data = {"reviewer": reviewer.id, "reviewed_on": "2026-11-10", "confirm": True, **extra}
        return self.admin.post(self.url, data, format="json")

    def public_post(self):
        return client_for().get(f"/api/blog/posts/by-slug/{self.post.slug}/").data

    def test_a_review_shows_only_for_a_verified_consenting_reviewer(self):
        self.assertIsNone(self.public_post()["medical_review"])
        unverified = make_reviewer(slug="dr-unverified", identity_verified_on=None)
        no_consent = make_reviewer(slug="dr-no-consent", consent_to_publish=False)
        for reviewer in (unverified, no_consent):
            response = self.review(reviewer)
            self.assertEqual(response.status_code, 400)
        self.assertEqual(self.review(make_reviewer(), confirm=False).status_code, 400)
        future = (timezone.localdate() + timedelta(days=2)).isoformat()
        self.assertEqual(self.review(make_reviewer(slug="dr-future"), reviewed_on=future).status_code, 400)

        reviewer = MedicalReviewer.objects.get(slug="dr-future")
        response = self.review(reviewer)
        self.assertEqual(response.status_code, 200, response.data)
        shown = self.public_post()
        self.assertEqual(shown["medical_review"]["name"], "Dr Test Reviewer")
        self.assertEqual(shown["medical_review"]["reviewed_on"], "2026-11-10")
        self.assertEqual(shown["medical_review_state"], "current")
        self.assertEqual(shown["revision_log"][-1]["kind"], "review")
        self.post.refresh_from_db()
        self.assertEqual(self.post.medical_review_recorded_by, self.admin_user)

        # Withdrawn consent hides it; an edit after the review makes it out of date.
        reviewer.consent_to_publish = False
        reviewer.save()
        self.assertIsNone(self.public_post()["medical_review"])
        self.assertEqual(self.public_post()["medical_review_state"], "hidden")
        reviewer.consent_to_publish = True
        reviewer.save()
        self.admin.patch(f"/api/blog/posts/{self.post.id}/", {"body": BODY + "\n\nA new paragraph."}, format="json")
        self.assertIsNone(self.public_post()["medical_review"])
        self.assertEqual(self.public_post()["medical_review_state"], "out_of_date")
        # Removing it
        response = self.admin.delete(self.url)
        self.assertEqual(response.data["medical_review_state"], "none")

    def test_a_review_moves_a_draft_to_medically_reviewed(self):
        draft = make_post("a-draft", is_published=False, editorial_status="awaiting_medical_review")
        response = self.admin.post(f"/api/blog/posts/{draft.id}/medical-review/",
                                   {"reviewer": make_reviewer().id, "reviewed_on": "2026-11-10", "confirm": True},
                                   format="json")
        self.assertEqual(response.data["editorial_status"], "medically_reviewed")
        # An edit after the review sends it back to "Awaiting medical review".
        response = self.admin.patch(f"/api/blog/posts/{draft.id}/", {"body": BODY + "\n\nEdited."}, format="json")
        self.assertEqual(response.data["editorial_status"], "awaiting_medical_review")
        self.assertEqual(response.data["medical_review_state"], "out_of_date")
        response = self.admin.patch(f"/api/blog/posts/{draft.id}/", {"editorial_status": "editorial_approved"},
                                    format="json")
        self.assertEqual(response.data["editorial_status"], "editorial_approved")

    def test_only_admins_record_reviews_and_reviewers_are_public_only_when_verified(self):
        reviewer = make_reviewer()
        make_reviewer(slug="dr-hidden", identity_verified_on=None)
        student = client_for(User.objects.create_user(username="mr_student", password="x-Strong-Pass-1"))
        self.assertIn(student.post(self.url, {"reviewer": reviewer.id, "reviewed_on": "2026-11-10",
                                              "confirm": True}, format="json").status_code, (401, 403))
        self.assertIn(client_for().post(self.url, {}, format="json").status_code, (401, 403))
        public = client_for().get("/api/blog/reviewers/").data
        self.assertEqual([r["slug"] for r in public], ["dr-test"])
        self.assertNotIn("verification_notes", public[0])
        self.assertEqual(len(self.admin.get("/api/blog/reviewers/").data), 2)


class RevisionTests(TestCase):
    def setUp(self):
        self.admin = client_for(User.objects.create_user(username="rv_admin", password="x-Strong-Pass-1", role="admin"))
        self.post = make_post(faqs=[{"q": "Old?", "a": "Old."}],
                              revision_log=[{"date": "2026-10-01", "note": "First published."}])
        self.dir = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.dir, ignore_errors=True)

    def write(self, name, record):
        (self.dir / name).write_text(json.dumps(record), encoding="utf-8")

    def record(self, **extra):
        return {"slug": self.post.slug, "title": "Anaemia in pregnancy: a complete guide",
                "description": "Screening, grading and treatment of anaemia in pregnancy for UPSC CMS.",
                "excerpt": "The definitions, grades and national programme facts examiners ask.",
                "body": "## Definition\n\n" + "Expanded referenced text. " * 300,
                "faqs": [{"q": "What haemoglobin defines anaemia in pregnancy?", "a": "Below 11 g/dL (WHO)."}],
                "references": [{"label": "WHO guideline", "url": "https://www.who.int/example"}],
                "notes": "Check the dose table.", "sources_checked": ["https://www.who.int/example"],
                "ai_assisted": True, **extra}

    def test_import_is_a_dry_run_by_default_and_imports_each_text_once(self):
        self.write("anaemia-in-pregnancy.json", self.record())
        self.write("missing.json", self.record(slug="no-such-post"))
        self.write("broken.json", {"slug": self.post.slug})  # no body
        (self.dir / "unreadable.json").write_text("{not json", encoding="utf-8")
        out = io.StringIO()
        call_command("import_blog_revisions", "--dir", str(self.dir), stdout=out)
        self.assertEqual(BlogPostRevision.objects.count(), 0)
        self.assertIn("would propose: 1", out.getvalue())
        call_command("import_blog_revisions", "--apply", "--dir", str(self.dir), stdout=io.StringIO())
        revision = BlogPostRevision.objects.get()
        self.assertEqual(revision.status, "proposed")
        self.assertEqual(revision.notes, "Check the dose table.")
        self.assertGreater(revision.word_count, 600)
        report = import_revisions(load_revision_files(self.dir), apply=True)
        self.assertEqual((report.created, report.unchanged, report.missing), ([], [self.post.slug], ["no-such-post"]))
        self.assertEqual({name for name, _ in report.invalid}, {"broken.json", "unreadable.json"})
        # Nothing changed on the site.
        self.post.refresh_from_db()
        self.assertEqual(self.post.title, "Anaemia in pregnancy")
        # An edited file replaces its undecided proposal.
        self.write("anaemia-in-pregnancy.json", self.record(excerpt="A shorter excerpt."))
        import_revisions(load_revision_files(self.dir), apply=True)
        self.assertEqual(sorted(BlogPostRevision.objects.values_list("status", flat=True)), ["proposed", "superseded"])

    def test_an_invalid_reference_is_reported_not_imported(self):
        self.write("x.json", self.record(references=[{"label": "Bad", "url": "javascript:alert(1)"}]))
        report = import_revisions(load_revision_files(self.dir), apply=True)
        self.assertEqual(len(report.invalid), 1)
        self.assertEqual(BlogPostRevision.objects.count(), 0)

    def test_apply_reject_and_revert(self):
        self.write("a.json", self.record())
        import_revisions(load_revision_files(self.dir), apply=True)
        revision = BlogPostRevision.objects.get()
        listed = self.admin.get("/api/blog/revisions/?status=proposed").data
        rows = listed if isinstance(listed, list) else listed["results"]
        self.assertEqual(rows[0]["post_slug"], self.post.slug)
        detail = self.admin.get(f"/api/blog/revisions/{revision.id}/").data
        self.assertEqual(detail["current"]["title"], "Anaemia in pregnancy")
        self.assertEqual(detail["content"]["title"], "Anaemia in pregnancy: a complete guide")

        student = client_for(User.objects.create_user(username="rv_student", password="x-Strong-Pass-1"))
        self.assertEqual(student.post(f"/api/blog/revisions/{revision.id}/apply/").status_code, 403)

        response = self.admin.post(f"/api/blog/revisions/{revision.id}/apply/", {"note": ""}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.post.refresh_from_db()
        self.assertEqual(self.post.title, "Anaemia in pregnancy: a complete guide")
        self.assertTrue(self.post.is_published)
        self.assertTrue(self.post.ai_assisted)  # disclosed on the article
        self.assertGreater(self.post.body_word_count, 600)
        self.assertEqual(self.post.revision_log[-1]["note"], "Article rewritten and expanded, with references.")
        self.assertEqual(self.post.date_modified, timezone.localdate().isoformat())
        revision.refresh_from_db()
        self.assertEqual(revision.status, "applied")
        self.assertEqual(revision.previous_content["title"], "Anaemia in pregnancy")
        self.assertEqual(self.admin.post(f"/api/blog/revisions/{revision.id}/apply/").status_code, 409)

        # Revert puts the old text back while nobody has edited the article since.
        response = self.admin.post(f"/api/blog/revisions/{revision.id}/revert/")
        self.assertEqual(response.status_code, 200, response.data)
        self.post.refresh_from_db()
        self.assertEqual(self.post.title, "Anaemia in pregnancy")
        self.assertFalse(self.post.ai_assisted)
        self.assertEqual(self.post.faqs, [{"q": "Old?", "a": "Old."}])
        self.assertEqual(self.post.revision_log[-1]["note"], "Reverted to the previous version of the article.")

        # Reject
        self.write("b.json", self.record(title="Another proposal"))
        import_revisions(load_revision_files(self.dir), apply=True)
        other = BlogPostRevision.objects.get(status="proposed")
        response = self.admin.post(f"/api/blog/revisions/{other.id}/reject/", {"note": "Too long."}, format="json")
        self.assertEqual((response.data["status"], response.data["decision_note"]), ("rejected", "Too long."))
        self.assertEqual(self.admin.get("/api/blog/revisions/counts/").data,
                         {"reverted": 1, "rejected": 1})

    def test_revert_refuses_after_a_later_edit_and_apply_supersedes_other_proposals(self):
        self.write("a.json", self.record())
        self.write("b.json", self.record(title="Second proposal"))
        import_revisions(load_revision_files(self.dir), apply=True)
        first = BlogPostRevision.objects.get(content__title="Anaemia in pregnancy: a complete guide")
        self.admin.post(f"/api/blog/revisions/{first.id}/apply/")
        self.assertEqual(BlogPostRevision.objects.get(content__title="Second proposal").status, "superseded")
        self.admin.patch(f"/api/blog/posts/{self.post.id}/", {"excerpt": "Edited by hand."}, format="json")
        response = self.admin.post(f"/api/blog/revisions/{first.id}/revert/")
        self.assertEqual(response.status_code, 409)
        self.assertIn("edited", response.data["detail"])

    def test_a_post_that_already_has_the_text_is_not_proposed(self):
        current = {name: getattr(self.post, name) for name in REVISION_FIELDS}
        self.write("same.json", {"slug": self.post.slug, **current})
        report = import_revisions(load_revision_files(self.dir), apply=True)
        self.assertEqual(report.current, [self.post.slug])
        self.assertEqual(revision_hash(self.post), revision_hash(current))

    def test_apply_marks_needs_update_published_again(self):
        self.post.editorial_status = "needs_update"
        self.post.save()
        self.write("a.json", self.record())
        import_revisions(load_revision_files(self.dir), apply=True)
        self.admin.post(f"/api/blog/revisions/{BlogPostRevision.objects.get().id}/apply/")
        self.post.refresh_from_db()
        self.assertEqual(self.post.editorial_status, "published")


class BundledRevisionFilesTests(SimpleTestCase):
    """The rewrites that ship in seed_data/revisions/ are well formed (the import validates the rest)."""

    def test_bundled_files(self):
        records = load_revision_files()
        for name, record in records:
            self.assertNotIn("_error", record, name)
            self.assertEqual(name, f"{record['slug']}.json")
            self.assertLessEqual(len(record["description"]), 160, name)
            self.assertGreaterEqual(len(record["references"]), 3, name)
            checked = set(record.get("sources_checked") or [])
            for reference in record["references"]:
                self.assertIn(reference["url"], checked, f"{name}: a reference that was not fetched")


class BundledRevisionsImportTests(TestCase):
    """What release.sh does: every bundled rewrite matches a seeded post, validates, and is only proposed."""

    def test_every_bundled_revision_imports_as_a_proposal(self):
        records = load_revision_files()
        if not records:
            self.skipTest("no bundled revisions")
        call_command("seed_blogs", stdout=io.StringIO())
        before = {p.slug: (p.title, p.body) for p in BlogPost.objects.all()}
        report = import_revisions(records, apply=True)
        self.assertEqual(report.invalid, [])
        self.assertEqual(report.missing, [])
        self.assertEqual(len(report.created), len(records))
        self.assertTrue(all(r.ai_assisted for r in BlogPostRevision.objects.all()))
        self.assertEqual({p.slug: (p.title, p.body) for p in BlogPost.objects.all()}, before)  # nothing published
        # A second deploy proposes nothing new.
        again = import_revisions(records, apply=True)
        self.assertEqual((again.created, sorted(again.unchanged)), ([], sorted(report.created)))


class FeedbackTests(TestCase):
    def setUp(self):
        self.post = make_post()
        self.anon = client_for()

    def send(self, **data):
        return self.anon.post("/api/blog/feedback/", {"slug": self.post.slug, **data}, format="json")

    def test_readers_answer_and_admins_resolve(self):
        self.assertEqual(self.send(helpful=True).status_code, 201)
        self.assertEqual(self.send(helpful=False, reason="inaccurate", comment="The dose is wrong.").status_code, 201)
        self.assertEqual(self.send(helpful="yes").status_code, 400)
        self.assertEqual(self.send(helpful=False, reason="spam").status_code, 400)
        self.assertEqual(self.send(helpful=True, comment="x" * 1001).status_code, 400)
        self.assertEqual(self.anon.post("/api/blog/feedback/", {"slug": "nope", "helpful": True},
                                        format="json").status_code, 404)
        draft = make_post("a-draft", is_published=False)
        self.assertEqual(self.anon.post("/api/blog/feedback/", {"slug": draft.slug, "helpful": True},
                                        format="json").status_code, 404)
        self.assertEqual(self.send(helpful=True, website="http://spam").status_code, 201)  # honeypot: dropped
        self.assertEqual(BlogFeedback.objects.count(), 2)

        self.assertIn(self.anon.get("/api/blog/feedback-reports/").status_code, (401, 403))
        admin = client_for(User.objects.create_user(username="fb_admin", password="x-Strong-Pass-1", role="admin"))
        summary = admin.get("/api/blog/feedback-reports/summary/").data
        self.assertEqual(summary, [{"post": self.post.id, "slug": self.post.slug, "title": self.post.title,
                                    "yes": 1, "no": 1, "open": 1}])
        report = BlogFeedback.objects.get(helpful=False)
        self.assertTrue(admin.post(f"/api/blog/feedback-reports/{report.id}/resolve/").data["resolved"])
        self.assertEqual(admin.get("/api/blog/posts/facets/").data["feedback"], {"yes": 1, "no": 1, "open": 0})

    def test_the_throttle_scope_has_a_rate(self):
        self.assertIn("blog_feedback", settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"])


class ToolFeedbackTests(TestCase):
    def setUp(self):
        self.anon = client_for()

    def send(self, **data):
        return self.anon.post("/api/blog/tool-feedback/", {"tool": "anion-gap-calculator", **data}, format="json")

    def test_readers_answer_about_known_tools_and_admins_resolve(self):
        self.assertEqual(self.send(helpful=True).status_code, 201)
        self.assertEqual(self.send(helpful=False, reason="inaccurate", comment="The corrected gap is off.").status_code, 201)
        self.assertEqual(self.send(helpful="no").status_code, 400)
        self.assertEqual(self.send(helpful=False, reason="spam").status_code, 400)
        self.assertEqual(self.send(helpful=True, comment="x" * 1001).status_code, 400)
        self.assertEqual(self.anon.post("/api/blog/tool-feedback/", {"tool": "not-a-tool", "helpful": True},
                                        format="json").status_code, 404)
        self.assertEqual(self.anon.post("/api/blog/tool-feedback/", {"tool": "score-calculator", "helpful": True},
                                        format="json").status_code, 201)  # a UPSC CMS tool with its own page
        self.assertEqual(self.send(helpful=True, website="http://spam").status_code, 201)  # honeypot: dropped
        self.assertEqual(ToolFeedback.objects.count(), 3)

        self.assertIn(self.anon.get("/api/blog/tool-feedback-reports/").status_code, (401, 403))
        admin = client_for(User.objects.create_user(username="tool_fb_admin", password="x-Strong-Pass-1", role="admin"))
        summary = admin.get("/api/blog/tool-feedback-reports/summary/").data
        self.assertEqual(summary, [{"tool": "anion-gap-calculator", "yes": 1, "no": 1, "open": 1},
                                   {"tool": "score-calculator", "yes": 1, "no": 0, "open": 0}])
        listed = admin.get("/api/blog/tool-feedback-reports/", {"tool": "anion-gap-calculator", "helpful": "false"}).data
        rows = listed["results"] if isinstance(listed, dict) else listed
        self.assertEqual([r["comment"] for r in rows], ["The corrected gap is off."])
        report = ToolFeedback.objects.get(helpful=False)
        self.assertTrue(admin.post(f"/api/blog/tool-feedback-reports/{report.id}/resolve/").data["resolved"])
        self.assertEqual(admin.get("/api/blog/tool-feedback-reports/summary/").data[0]["open"], 0)

    def test_the_catalog_lists_calculators_and_cms_tools(self):
        from blog_engine.tool_catalog import CALCULATOR_SLUGS, CMS_TOOL_SLUGS, TOOL_SLUGS

        self.assertFalse(CALCULATOR_SLUGS & CMS_TOOL_SLUGS)
        self.assertEqual(len(TOOL_SLUGS), len(CALCULATOR_SLUGS) + len(CMS_TOOL_SLUGS))
        self.assertIn("winters-formula-calculator", TOOL_SLUGS)


class ReviewScheduleTests(TestCase):
    def test_due_dates_follow_the_article_type_and_the_last_check(self):
        from blog_engine.review_schedule import add_months, is_review_due, last_checked_on, review_due_on

        self.assertEqual(add_months(date(2026, 1, 31), 1), date(2026, 2, 28))
        self.assertEqual(add_months(date(2024, 1, 31), 1), date(2024, 2, 29))
        self.assertEqual(add_months(date(2026, 11, 14), 3), date(2027, 2, 14))
        post = make_post(article_type="recruitment_update", date_published="2026-01-10")
        self.assertEqual(review_due_on(post), date(2026, 4, 10))  # every 3 months
        self.assertTrue(is_review_due(post, today=date(2026, 4, 10)))
        self.assertFalse(is_review_due(post, today=date(2026, 4, 9)))
        post.date_modified = "2026-06-01"  # an edit moves the date on
        self.assertEqual(last_checked_on(post), date(2026, 6, 1))
        self.assertEqual(review_due_on(post), date(2026, 9, 1))
        clinical = make_post("clinical", article_type="disease_guide", date_published="2026-02-01")
        self.assertEqual(review_due_on(clinical), date(2027, 2, 1))  # the default 12 months
        draft = make_post("a-draft", is_published=False, article_type="recruitment_update", date_published="2020-01-01")
        self.assertFalse(is_review_due(draft, today=date(2026, 11, 14)))  # only live posts are due
        self.assertIsNone(review_due_on(make_post("undated", date_published="soon")))

    def test_admin_filter_facets_and_the_command(self):
        make_post("old-recruitment", article_type="recruitment_update", date_published="2020-01-01")
        make_post("fresh", article_type="disease_guide", date_published=timezone.localdate().isoformat())
        admin = client_for(User.objects.create_user(username="review_admin", password="x-Strong-Pass-1", role="admin"))
        data = admin.get("/api/blog/posts/", {"review": "due"}).data
        rows = data["results"] if isinstance(data, dict) else data
        self.assertEqual([r["slug"] for r in rows], ["old-recruitment"])
        self.assertEqual(rows[0]["review_due_on"], "2020-04-01")
        self.assertEqual(admin.get("/api/blog/posts/facets/").data["review_due"], 1)
        out = io.StringIO()
        call_command("blog_review_due", stdout=out)
        self.assertIn("old-recruitment", out.getvalue())
        self.assertNotIn("fresh", out.getvalue())
        self.assertIn("1 post(s) due", out.getvalue())


class CorrectionsLogTests(TestCase):
    def test_the_public_log_lists_corrections_of_published_posts_only(self):
        make_post("fixed", revision_log=[
            {"date": "2026-10-05", "note": "Corrected the haemoglobin cut-off for anaemia in pregnancy.", "kind": "correction"},
            {"date": "2026-10-06", "note": "Added a section on screening."},
        ])
        make_post("newer", title="Second post", revision_log=[
            {"date": "2026-11-01", "note": "Fixed a cut-off figure.", "kind": "correction"}])
        make_post("hidden", is_published=False, revision_log=[
            {"date": "2026-11-02", "note": "A draft fix.", "kind": "correction"}])
        response = client_for().get("/api/blog/posts/corrections/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 2)
        self.assertEqual([e["slug"] for e in response.data["results"]], ["newer", "fixed"])
        self.assertEqual(response.data["results"][1], {
            "date": "2026-10-05", "note": "Corrected the haemoglobin cut-off for anaemia in pregnancy.",
            "slug": "fixed", "title": "Anaemia in pregnancy"})


class ErrorsAreEditorErrorsTests(SimpleTestCase):
    def test_editorial_error_is_a_value_error(self):
        self.assertTrue(issubclass(EditorialError, ValueError))
