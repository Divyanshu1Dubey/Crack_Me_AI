# Crack CMS 7.0: new articles for more students, site search, mental health tools, verified job sources (2026-11-16)

This continues `CRACK_CMS_6_EXPANSION.md` on branch `feat/crack-cms-3-tools-blog` (not pushed; the owner pushes).

The owner asked two things:

- whether every article is accurate and the SEO is of top quality;
- to widen the platform for more and more diverse students, with about 50 new articles written by multiple agents.

## 1. The honest answers

### Are the articles accurate?

Not yet proven.

- No published article has had a medical review by a named doctor.
- The 116 thin posts have researched rewrites that correct real errors. They wait as proposals at
  `/admin/blog/revisions`, so the live text is still the old one until the owner applies them.

### Is the SEO top quality?

The technical work is done. The 5.0 round fixed sitemap dates, social images, headings and structured data, and
the SEO tests pass. What is not done:

- the crawl of the deployed site (it needs the site running);
- Search Console, which is not connected, so no ranking is measured.

This round also fixed `llms.txt` and `llms-full.txt`, which told AI search engines that articles were "reviewed"
and "cross-checked".

## 2. What was built

| Commit | What | Why it widens reach |
|---|---|---|
| `b0f6d4f` | New-article pipeline: `seed_data/drafts/<slug>.json` → `manage.py import_blog_drafts` (release.sh, build.sh) creates an **unpublished, undated** draft with the article as a **proposal**; `blog_engine.draft_checks` (no Django) for writers; revisions page filter **New articles**; a post is dated the day it first goes live | New content can be bundled safely: nothing is published without an editor |
| `5edaefa` | `/search` over articles, 79 tool pages, diagrams and 37 main pages (spelling variants such as anemia/anaemia), noindex results; search icon in the nav; public nav on `/daily-question`, `/diagrams`, `/corrections` | Students find what the site has; three pages had no logo or log-in |
| `d08e5d3` | **PHQ-9 and GAD-7** (new "Mental health screening" category, 68 calculators) | Psychiatry was missing; widely searched screening scores |
| `d1e692a` | "Practise this calculation" on **31 tools** (16 more); exact answers no longer marked wrong at the rounding edge | More exam numericals, a reason to return |
| `5800060` | Drafts cite papers by their PubMed page, never by a Europe PMC API address | Readers can open every reference |
| `a0118d1` | Embeddable **UPSC CMS question of the day** (`/embed/daily-question`) | Colleges and coaching sites can show it, with a link back |
| `dbdae7e` | `llms.txt` and `llms-full.txt` tell the truth about reviews and list the tools, daily question and jobs | AI search engines describe the site correctly |
| `95ab749` | **23 verified official recruitment pages** for the jobs source monitor (`manage.py add_official_job_sources`) | Doctor jobs reach the verified board sooner |
| (this commit) | **41 new researched articles** as drafts, with `docs/strategy/crack-cms-7/new_articles_review.md` | Audiences beyond CMS: NEET PG, FMGE, PSM, research skills, the UK route |

### The new articles

- **Clinical approaches across specialties (24).** Medicine, nephrology, gastroenterology, endocrinology,
  cardiology, respiratory, neurology and infectious disease, ophthalmology, ENT, paediatrics, obstetrics,
  orthopaedics and psychiatry. Each links the matching calculator.
- **Public health in India (5).** Dengue, malaria, snakebite, rabies and biomedical waste rules.
- **Biostatistics and epidemiology (7).** Chi-square, confidence intervals, z-scores, likelihood ratios, herd
  immunity, outbreak investigation and study designs.
- **Study and research skills (4).** Learning science for MCQ exams, PubMed searching, levels of evidence and
  writing a paper.
- **Careers (1).** PLAB for Indian doctors.

In total: 87,545 words, 409 references and 248 FAQs.

The workflow was stopped early at the owner's request, which left two gaps:

- **Fact-checking.** The independent second-stage fact-checker reached **2 of 41** articles. The other 39 say so in
  their notes, and must be checked against their references before they are applied.
- **Unwritten articles.** Nine planned articles were not written: NExT, medical registration, AMC, official job
  websites, Army Medical Corps, MO interviews, the doctor CV, public health careers and clinical research careers.

## 3. Checks

| Check | Result |
|---|---|
| Backend `blog_engine` + `jobs` | 139 tests OK |
| Bundled drafts | all 41 import as unpublished drafts with proposals, none refused; all pass `draft_checks` |
| Draft warnings read by hand | the dose-like numbers are diagnostic volumes (pleural fluid on X-ray, bronchodilator response); the 2027 and 2030 mentions are official targets or announcements, dated |
| Frontend unit tests | 640 passed |
| `tsc --noEmit`, ESLint on changed files | clean |

**Not run on this machine:**

- `next build`;
- a browser check of `/search` and the new tools;
- a live link check of the 409 references (the writers opened each one hours earlier).

## 4. Owner steps

1. **Push the branch and merge after CI.** The deploy imports the 41 drafts; nothing is published.
2. **Review the articles** at `/admin/blog/revisions` → **New articles**, using the review sheet. Clinical,
   public-health and PSM articles need a doctor; record a review only after it has happened.
3. **Jobs monitor (optional).** Run `python manage.py add_official_job_sources --apply`, then
   `python manage.py check_job_sources`. Schedule it, because production runs no background worker.
4. **Earlier owner decisions still open:** the exam-cycle pass price, referral credits, pay-per-mock, the e-mail
   provider, Search Console, and the 2027 calendar download (permission still not given).
