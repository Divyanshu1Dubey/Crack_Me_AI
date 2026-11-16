# Researched article drafts

Each `<slug>.json` here is a new article written with AI-assisted research. `manage.py import_blog_drafts --apply`
(run by `release.sh` on every deploy) turns a new file into:

- an **unpublished** draft post with the file's title, summary, category and tags, but no body yet;
- a **proposed revision** holding the article, the writer's notes and the sources the writer opened.

An editor reads the proposal at `/admin/blog/revisions` and applies or rejects it. Applying fills the draft, which
stays unpublished. The article is published from `/admin/blog` only after:

- a doctor has reviewed a clinical article;
- an editor has checked the sources.

**Nothing in this folder is ever published automatically.** A draft an editor deletes is not created again
(`GeneratedBlogDraft`, kind `researched`). If a file changes later, its new version replaces the undecided proposal.

Check a file before committing it (from `backend/`):

```
python -m blog_engine.draft_checks blog_engine/seed_data/drafts/<slug>.json
```

The import refuses a file that has errors. Warnings mark things a person must look at:

- a number with a drug-dose unit;
- a quantity per kilogram;
- a future year;
- computer-based wording near "CMS";
- review or guarantee wording.

## File format

```json
{
  "slug": "pleural-effusion-transudate-vs-exudate",
  "title": "Pleural Effusion: Transudate vs Exudate and Light's Criteria",
  "description": "120-160 characters for search results: what the reader learns, with the main search phrase.",
  "excerpt": "One or two sentences for article cards (60-240 characters).",
  "category": "Clinical Concepts",
  "subcategory": "Respiratory medicine",
  "tags": ["pleural effusion", "light's criteria", "respiratory"],
  "difficulty": "intermediate",
  "article_type": "diagnostic_approach",
  "related_exam_paths": ["/cms", "/neet-pg"],
  "primary_cta": {"label": "Open the Light's criteria calculator", "href": "/tools/lights-criteria-calculator"},
  "body": "Markdown, 1,100-3,200 words (aim for 1,400-2,200)...",
  "faqs": [{"q": "A question readers search for?", "a": "A 1-3 sentence answer that agrees with the body."}],
  "references": [{"label": "Title of the page - Publisher (year if shown)", "url": "https://..."}],
  "sources_checked": ["https://... every URL you opened, references included"],
  "notes": "For the editor and the medical reviewer: what to check, what was left out and why, open doubts.",
  "ai_assisted": true
}
```

| Field | Allowed values |
|---|---|
| `category` | Clinical Concepts, Subject Prep, Public Health, Exam Strategy, Study Skills, Career |
| `difficulty` | beginner, intermediate, advanced |
| `article_type` | a value of `editorial_options.ARTICLE_TYPE_CHOICES`, e.g. `diagnostic_approach`, `differential_diagnosis`, `clinical_concept`, `disease_guide`, `public_health`, `medical_explainer`, `evidence_based_practice`, `exam_guide`, `career_guidance` |
| `related_exam_paths` | `/cms`, `/neet-pg`, `/ini-cet`, `/fmge`, `/usmle`; empty when no exam hub fits |

**Size limits:**

- title: 20-70 characters (aim for 65 or fewer);
- 4-8 FAQs;
- 4-15 references;
- 2-8 tags.

## Rules

### Accuracy and sources

- **Every specific fact must come from a source you opened and read.** This covers:
  - numbers, thresholds and criteria;
  - classifications, and which item belongs to which score;
  - names and years of programmes;
  - eligibility rules and fees.

  Anything you cannot confirm comes out.
- **Prefer primary and authoritative sources:**
  - WHO, CDC and NICE (including NICE CKS);
  - the NCBI Bookshelf (StatPearls) and PubMed / Europe PMC records of the original paper;
  - government sites (`.gov.in`, `.nic.in`, `mohfw`, `icmr`, `nmc.org.in`, `natboard.edu.in`, `upsc.gov.in`, `pib.gov.in`);
  - professional bodies;
  - official exam or licensing bodies (GMC, AMC, USMLE, ECFMG).

  To check a paper, use the Europe PMC REST API:
  `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=...&format=json`.
  Cite the paper by its PubMed page, `https://pubmed.ncbi.nlm.nih.gov/<PMID>/`, never by the API address. Keep the
  API address in `sources_checked`: it counts as having opened the record of that PMID.
- **Never cite** Wikipedia, forums, Quora or Reddit, personal blogs, YouTube, social media, coaching or job-aggregator sites, or CrackCMS itself. `draft_checks` blocks these.
- **Read web pages only.** Do not open, download or cite PDF files. If a fact exists only in a PDF, leave it out and say so in `notes`.
- **Never invent:**
  - a reference, author, title, journal, year, edition, page number or quotation;
  - a statistic or a date;
  - an exam date, vacancy, fee or job opening.

  Facts that change, such as exam rules and fees, are stated as "on the official page when checked in <month year>", and the official page is linked.
- **Indian context where it matters:** national programmes, Indian epidemiology, Indian exam and job rules. Use the current guideline; when guidance changed recently, say what changed.
- **UPSC CMS is a pen-and-paper exam with an OMR answer sheet.** NEET PG, INI-CET and FMGE are computer-based.

### Safety

- **No medication doses:**
  - no mg, mcg, mL, units or IU of a drug;
  - no per-kilogram amounts, infusion rates or dosing frequencies;
  - no fluid volumes for treatment.

  Name the treatment and the principle, and say that it follows current national or local protocols.
- **Laboratory values, diagnostic criteria and score thresholds are fine** (for example sodium in mmol/L, urine output in mL/kg/h as a criterion).
- **No personal medical advice.** Write for students and doctors preparing for exams and practice. Where a symptom could be an emergency, say "seek urgent medical care". For mental health, point to the national Tele-MANAS helpline only after checking its number on an official page.
- **Never claim** a medical review, "100% accurate" or a guaranteed result. The page shows the real review status.

### Writing

- **Original prose.** Do not copy or closely paraphrase a source; quote at most one short sentence, in quotation marks, with the source.
- **The opening paragraph** answers the main question directly, so it can serve as a search snippet.
- **Use `##` section headings** (at least four; `###` below them). No `#` heading: the page shows the title.
- **Short paragraphs**, plus tables or lists where they help, such as criteria, comparisons and steps.
- **Where it fits, add** a worked example, "How this is examined" (question patterns, without inventing past questions), "Common mistakes" and a "Key points" summary.
- **British spelling, plain English**, defined abbreviations. No filler, hype or exclamation marks.
- **Internal links** go only to pages that exist:
  - `/tools/<slug>` (`blog_engine/tool_catalog.py`);
  - `/blog/<slug>` of a published article (`seed_data/static_posts.json`);
  - site pages such as `/cms`, `/neet-pg`, `/guides/...`, `/government-doctor-jobs/openings`, `/daily-question`, `/diagrams`;
  - practice links such as `/questions?exam=cms&subject=general-medicine` (subjects: `general-medicine`, `surgery`, `paediatrics`, `obg`, `psm`).

  Never link to another draft. It is not published.
- **FAQs** are questions people actually search. Each answer is consistent with the body.
- **Title:** contains the main search phrase, at most 65 characters, no site name.
- **Description:** 120-160 characters, says what the reader gets, and does not overclaim.
