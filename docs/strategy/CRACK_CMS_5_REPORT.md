# Crack CMS 5.0: delivery report, audit results, research and owner decisions (2026-11-14)

This is the record of the 5.0 brief's work on branch `feat/crack-cms-3-tools-blog`, which also carries 3.0 and 4.0
(`CRACK_CMS_3_ROADMAP.md`, `CRACK_CMS_4_REPORT.md`). It states what was built and how each item was checked. It also
lists what was not done and the decisions that belong to the owner.

- Numbers here come from the repository, its tests, a local dev server, or the research files in
  `docs/strategy/crack-cms-5/`.
- No search volume, traffic, conversion or revenue figure is estimated. Where none was available, the report says so.

## 1. Where things stand

| Item | State (2026-11-14) |
|---|---|
| Branch | `feat/crack-cms-3-tools-blog`, 16 commits ahead of `origin/main` (`edc31f9`); **not pushed** (this machine has no git credentials for the worktree; the owner pushes) |
| Pull request | not opened yet; the body is ready (`gh pr create` command in the final report) |
| Production | not touched. Production runs `main` on Railway (`cracklabs` database). Nothing in this branch is live until the owner merges and deploys. |
| Open from earlier work | the AI answer-key review ships with #84. Confirm the import after it is live with `python manage.py import_bundled_key_audit`; a dry run that says "already imported" means it is done. |

5.0 commits, in order:

| Commit | What |
|---|---|
| `53a612a` | SEO fixes and the audit crawler (§3) |
| `8aceed2` | 9 original diagrams, `/diagrams` image library with licence records, figures on tool pages and in 9 proposals (§4) |
| `8d886fe` | 10 calculators, "My tools" (saved + recent), related articles on tool pages, tool feedback (§5) |
| `baff52f` | `/corrections` log, review-due reminders, sources and images policy, reference link check (§6) |
| `3794d07` | content-and-trust metrics, official-source change monitor, filtered openings with a jobs e-mail sign-up (§7) |
| `83a9f5d` | `CRACK_CMS_5_REPORT.md` and `docs/strategy/crack-cms-5/` (research) |
| last | UPSC CMS exam mode corrected site-wide to pen-and-paper (OMR), from the official 2026 test booklet (§9.3) |

## 2. Rules followed

- **No medical review was performed or claimed.** Every diagram says "Not yet reviewed by a doctor". Articles keep
  their honest review state. The rewrite proposals are still proposals: none was applied.
- **No production data was changed.** The branch adds migrations (`blog_engine.0010`, `jobs.0005`) that create new,
  empty tables only.
- **Nothing sends e-mail.** The jobs sign-up uses the existing double opt-in list. Sending any newsletter or alert
  needs the owner's approval and an e-mail provider.
- **No invented facts:**
  - Job openings come only from the verified-listings API.
  - The source monitor never creates a listing.
  - Tool formulas cite their original papers, as PubMed search links (no guessed URLs).
  - The keyword file has no volumes.
  - The metrics panel shows Search Console as not connected.
- **No payments or pricing changes.**
- **Exam mode changed only on primary evidence.** The site called the UPSC CMS written exam computer-based. It was
  corrected to pen-and-paper (OMR) only after reading the cover of UPSC's official CMS 2026 Paper I test booklet
  (§9.3).

## 3. Technical SEO

### Fixes (commit `53a612a`)

- **Truthful sitemap dates:**
  - Code-rendered pages (home, `/tools`, `/cms` hubs, policies) carry no `lastmod`, instead of "now".
  - Blog posts, listings, categories, tags and authors carry the newest real post date.
  - The RSS feed is no longer listed as a page.
- **Social images on every public page:** a page's own `openGraph` replaces the inherited one in Next.js, so every
  layout and page that set one now includes the default image (`DEFAULT_OG_IMAGES` in `lib/seo.ts`).
- **Heading order:** the auth pages get one `h1`; 11 legacy tool widgets get `h2` for their first heading; skipped
  levels were fixed on the landing page and the two INI-CET comparisons.
- **The audit crawler, `frontend/scripts/seo-audit.mjs`** (`npm run seo:audit -- --base <url>`):
  - **Per page:** status, title, description, canonical, robots, `lang`, `h1` and heading order, image alt text,
    Open Graph and JSON-LD.
  - **Across pages:** duplicate titles and descriptions, broken internal links, and sitemap problems (duplicates,
    disallowed, non-200, `noindex`, non-HTML, `lastmod` equal to now).
  - **Sampling:** `--sample N` crawls at most N pages per parent path.

### Results of the sampled crawl (local dev server): incomplete

The re-run after the fixes did not finish on this machine, so this release has **no audit summary**:

- **What ran:** `--sample 4 --concurrency 1` against a local `next dev` server with the static blog source. It sampled
  73 of the sitemap's 302 URLs (at most 4 per parent path) plus 6 unlisted pages.
- **Where it stopped:** after at least 50 pages, when Claude Code stopped the dev server and the crawler for low
  system memory (about 6 GB of RAM on this machine). The crawler writes its report at the end.
- **What the server log shows:** 77 page requests answered 200 during the session, and none answered 404 or 500 or
  logged an error.
- **Checked separately (§8):** the new pages render their content.

**Still to do:** run the audit where memory allows. The best target is the deployed preview or production after merge:
`npm run seo:audit -- --base https://www.cracklabs.app --sample 4` (from `frontend/`; the output goes to the `--out`
folder). Compare the result with the fixes above before claiming they hold site-wide.

## 4. Images: original diagrams and the image library (commit `8aceed2`)

- **What was drawn:** 9 SVG diagrams, computed by a script from published equations and standard definitions rather
  than traced from books or other sites:
  - a normal ECG cycle on 25 mm/s paper;
  - the oxyhaemoglobin dissociation curve, from the Severinghaus equation (P50 ≈ 26.8 mmHg; the test checks it);
  - the normal distribution;
  - the 2×2 diagnostic table;
  - the levels of prevention;
  - the epidemiological triad;
  - the iceberg of disease;
  - the demographic transition;
  - a stepwise ABG flowchart.
- **What each record holds (`frontend/src/lib/diagrams.ts`):** creator (disclosed as AI-assisted), basis (real
  references), licence (CC BY-NC-SA 4.0), permission, attribution, caption, alt text and review status.
- **`/diagrams`** lists them with the reuse terms and ImageObject structured data (`license`, `acquireLicensePage`,
  `creditText`, `creator`, `copyrightNotice`).
- **Where they appear:**
  - **Tool pages:** QTc and ECG rate (ECG); sensitivity / specificity and post-test probability (2×2); SD and sample
    size (normal distribution); vital statistics (demography); anion gap, Winter's and delta ratio (ABG steps); A–a
    gradient (oxygen curve).
  - **Proposals:** 12 figures in 9 rewrite proposals. They are part of the proposal and reach readers only when an
    editor applies it.
- **Tests:** `tests/unit/diagrams.test.ts` checks one SVG per record (size, title, description, no scripts or
  external references), the licence and review fields, the tool slugs, and that every figure in a proposal exists.

## 5. Tools (commit `8d886fe`)

### New calculators (36 → 46)

Each is from its published formula and tested against a worked example computed by hand.

| Tool | Source of the formula | Notes |
|---|---|---|
| Winter's formula | Albert, Dell, Winters 1967 | flags a coexisting respiratory acidosis or alkalosis |
| Delta ratio | Rastegar 2007 | albumin-corrected gap and the laboratory's normal gap; only in a high-gap acidosis |
| A–a gradient | alveolar gas equation (Curran-Everett 2006); Mellemgaard 1966 for age | age values only on room air; warns on a negative gradient |
| P/F ratio | Berlin definition 2012; notes the 2023 global definition | categories only on PEEP/CPAP ≥ 5 cmH₂O |
| FENa / FEUrea | Espinel 1976, Miller 1978, Carvounis 2002 | FEUrea preferred after diuretics; warns on a creatinine unit mix-up |
| Reticulocyte production index | Hillman and Finch 1967 | interprets only in anaemia |
| ECG heart rate | Kligfield 2007 (standard paper) | 300 / 1,500 rules at 25 or 50 mm/s; 6- and 10-second counts |
| Gestational age from CRL | Robinson and Fleming 1975; ACOG CO 700; ISUOG 2013 | due date from the scan date; ACOG re-dating limits |
| Post-test probability | Fagan 1975; Deeks and Altman 2004; Jaeschke 1994 | equals PPV / 1 − NPV at the same prevalence (tested) |
| Cohen's kappa | Cohen 1960; Landis and Koch 1977 | undefined when everyone falls in one category |

None gives a dose or a treatment. The yes/no conditions that are not score items (PEEP, diuretics, MELD dialysis) no
longer show a points badge.

### Around the tools

- **My tools.** Star a tool on its page or on the hub. Calculator pages also go to "Recently used".
  - Kept in the browser only (`lib/toolPrefs.ts`, localStorage): no account copy, nothing sent.
  - Shown after hydration, so the server HTML is the same for everyone.
- **Read more on this topic.** Each calculator page lists up to 3 published articles, chosen by the same keyword
  rules that pick an article's tools (`blogLinks.postsForTool`).
  - Tool pages revalidate every 300 s, like the blog.
  - They never fail when the blog API is down.
- **Was this tool helpful?** The article feedback widget on every calculator page.
  - Answers are anonymous, use the same honeypot and throttle, and go to `POST /api/blog/tool-feedback/`.
  - Only the tools in `blog_engine/tool_catalog.py` are accepted; a unit test keeps that list equal to the frontend
    catalog.
  - Editors read the answers in the Tools tab of `/admin/blog/feedback`.

## 6. Trust (commit `baff52f`)

- **`/corrections`: the public log.**
  - **What it lists:** every revision-history line marked *Correction* on a published article (new public endpoint
    `GET /api/blog/posts/corrections/`; drafts are never listed), plus calculator corrections
    (`lib/medcalc/corrections.ts`, empty until a published tool needs one).
  - **Process:** the page explains how a report becomes a correction and what counts as one. If the log cannot be
    read, it says so, never "no corrections".
  - **Links:** footer, sitemap and editorial policy.
  - **State today:** no correction has been recorded yet.
- **Review-due reminders** (`blog_engine/review_schedule.py`). A live post is due for review this long after its last
  publication, update or current medical review:
  - 3 months: recruitment updates;
  - 6 months: exam, career, comparison and FAQ posts;
  - 24 months: terminology, revision notes and infographics;
  - 12 months: everything else.

  Nothing is stored and nothing changes a post. The API returns `review_due_on`, the admin facets count the due posts,
  `/admin/blog` gets a "Review due" filter and badge, and `manage.py blog_review_due [--within N]` lists them.
- **Editorial policy.**
  - **References:** a reference must be a source readers can open. No invented authors, editions, pages or quotes.
    Links are checked before a rewrite is applied.
  - **Images:** only original, licensed or permitted images. A picture online is not free to reuse. The full record
    is kept for each image. Schematics are never shown as a patient's findings.
- **Reference link check of the 116 proposals.** 600 unique URLs in 687 references, checked 2026-11-14 with a generic
  user agent:
  - **590 answered.**
  - **3 return 404:**
    - `bsacs.bihar.gov.in/STD_Components.aspx`
    - `dghs.mohfw.gov.in/national-mental-health-programme.php`
    - `dghs.mohfw.gov.in/nlep.php`
  - **2 did not answer:** `ijms.pitt.edu` (TLS) and `aiims.edu` (timeout).
  - **5 block automated checks:** 4 Oxford Academic articles (403) and 1 PIB release (401). Open these by hand.
  - **What was done:** the 4 affected proposals carry a note naming the failing link. The references themselves were
    not changed (no guessed replacements). Details: `docs/strategy/crack-cms-5/reference-linkcheck.md`.

## 7. Growth and jobs (commit `3794d07`)

- **Already there before 5.0:** the admin analytics dashboard (`/admin/analytics-dashboard`: users, funnel, top
  pages, searches, browsers and UTM campaigns), fed by consent-gated events. UTM capture runs only with analytics
  consent (`lib/analytics.ts`). This release does not duplicate either.
- **New "Content and trust" panel**, from `GET /api/analytics/admin/content-metrics/` (staff only). Each count comes
  straight from a table:
  - **Articles:** published, drafts, thin; rewrites awaiting a decision; review due; doctor-reviewed; corrections
    logged.
  - **Readers:** open article and tool reports; confirmed newsletter sign-ups, total and for jobs.
  - **Jobs:** public verified openings; approved listings whose check is out of date; watched official pages that
    changed or failed.

  No personal data is returned. Search Console is shown as **not connected**; no search number appears anywhere.
- **Official-source monitor** (`jobs.source_monitor`, `manage.py check_job_sources [--from-listings] [--dry-run]`):
  - **What it watches:** official recruitment pages listed in Django admin (Jobs › Official sources; official domains
    only), or the source pages of approved listings.
  - **How it detects a change:** a page is reduced to its set of links, so a new notice or PDF changes it while clocks
    and banners do not. A PDF is hashed whole. A change is stored with the new links.
  - **What happens next:** an admin reads the page and marks it reviewed.
  - **What it never does:** create, edit or approve a listing.
  - **Starts empty:** no page is pre-seeded, so no URL is invented. Candidate pages from the research (UPSC, ESIC
    recruitments, state PSCs, TN MRB) are in `competitors.md`; the owner adds the ones to watch.
- **Public openings page:**
  - **Filters:** location, organisation, type of post, "closing in the next 14 days" and words. They run in the browser
    over the server-rendered list, so crawlers and readers without JavaScript see everything.
  - **Jobs e-mail sign-up:** uses the existing double opt-in list, with the "jobs" topic preselected.

## 8. Verification

| Check | Result |
|---|---|
| Frontend unit tests (`node --test`, all files) | 611 passed, 0 failed |
| Type check (`tsc --noEmit`) | clean |
| ESLint on every changed file | clean |
| Backend `blog_engine` (editorial, tool feedback, corrections, review schedule, bundled proposals) | 89 tests OK |
| Backend `jobs` (verified board, filters, source monitor) | 27 tests OK |
| Backend `analytics` (whole app, including the content metrics) | 132 tests OK |
| `makemigrations --check --dry-run` | no changes |
| Dev server (`next dev --webpack`, static blog source, no backend) | the 10 new calculators, `/tools`, `/corrections`, `/government-doctor-jobs/openings`, `/diagrams`, `/editorial-policy` and two admin pages returned 200. 19 content checks passed (diagrams on the right tools, feedback, Save, FAQ JSON-LD, sources, policy links). No error overlay. |
| Not run or not finished | the full backend suite (stopped earlier by this machine's low memory), `next build` (times out locally on blog OG images) and the sampled SEO crawl (§3, stopped for low memory). CI and a crawl of the deployed site are the remaining checks. |

## 9. Owner decisions and steps

1. **Push and open the PR.** The commands are in the final report. Merge and deploy when CI is green. Migrations:
   `accounts.0032`, `blog_engine.0006`–`0010`, `jobs.0005`.
2. **Rewrites:** read each proposal at `/admin/blog/revisions` and apply or reject it.
   - Clinical rewrites should be read by a doctor.
   - Replace the dead links named in 4 of them first.
   - Record a medical review only after a real one.
3. **Exam mode: resolved and corrected (pen-and-paper, OMR).**
   - **Evidence:** the cover of UPSC's official CMS 2026 Paper I test booklet (Series A, 2 August 2026) tells
     candidates to encode their Roll Number and Test Booklet Series (A, B, C or D) "in the OMR Answer Sheet", to mark
     responses "ONLY on the separate Answer Sheet", and to hand in "only the Answer Sheet". The 5.0 research had also
     found UPSC's only computer-based CMS page last updated in 2019.
   - **What changed:**
     - `UPSC_CMS_PATTERN.mode` (now "Pen-and-paper objective test (OMR answer sheet)").
     - The CMS pages, guides and comparisons.
     - `llms.txt`.
     - The `/resources` guide.
     - 9 static posts, with a dated revision line each, plus their seed copy.
     - The notes of 3 proposals.
     - The tests, which now fail if any CMS text calls the written exam computer-based.

     NEET PG, INI-CET and FMGE stay computer-based.
   - **Your check after deploy:** `seed_blogs` (run on every deploy) updates the 9 posts unless they were edited in
     the admin. The release log names any it kept; correct those at `/admin/blog`, or run
     `python manage.py seed_blogs --update --slug <slug>`.
   - **Proposals:** the two dependent proposals (`time-management-upsc-cms-paper`, `omr-filling-mistakes-upsc-cms`) no
     longer wait on this decision. They still need the editor's review like every proposal.
   - **Not changed:** the AI knowledge-base note `backend/Medura_Train/web_knowledge/wiki_cms_overview.md` says CMSE
     2014 introduced a computer-based mode. That is historical, and the RAG store is only rebuilt by `train_ai`.
4. **UPSC CMS 2027 dates.** The research read UPSC's 2027 calendar (as on 20.05.2026): notification 03.03.2027, last
   date 23.03.2027, examination 18.07.2027 ([PDF](https://www.upsc.gov.in/sites/default/files/Calendar-Year-2027-Engl-200526_0.pdf)).
   The site has no 2027 date. Check the PDF, then publish a 2027 page with a countdown, labelled tentative until the
   notification (opportunity #2).
5. **Schedules.** `check_job_sources` (daily) and `blog_review_due` (weekly) need a scheduler. Production runs no
   background worker today, so this is the owner's choice.
6. **E-mail.** Newsletter and job-alert sending is not built. It needs an e-mail provider and the owner's approval for
   mass e-mail.
7. **Search Console.** Connect it, or import its export, before reporting search performance. Until then the
   dashboard says it is not connected.
8. **#84.** Confirm the key-audit import after it is live: `python manage.py import_bundled_key_audit`.

## 10. Research summary (`docs/strategy/crack-cms-5/`)

The research was done by an agent on 2026-11-14 and checked here for sourcing and for personal data before it was
committed. Evidence and assumptions are kept apart in every file:

- `[Sn]` marks a page that was opened.
- † marks search-result text only.
- "(inference)" and "hypothesis" mark the agent's own reading.
- Blocked sites are listed with how the agent worked around them.

### Competitors (`competitors.md`)

**Scope:** 13 named competitors, 6 UPSC CMS preparation sites, and UPSC, ESIC, NHM and 6 state commissions or boards.

**Strongest gaps:**
1. **No large PG brand sells a current UPSC CMS product.**
   - Marrow's listing covers NEET PG, NeXT and NEET SS.
   - PrepLadder's CMS page is a 2017 article.
   - DAMS, Cerebellum and DBMCI list none.
   - CMS-only sellers price from ₹121 to ₹7,499, against ₹11,899–₹54,900 for the big brands' NEET PG packs.
2. **Third-party CMS fact pages contradict themselves and rarely link UPSC,** while UPSC publishes the primary facts
   itself.
3. **A second hiring route is barely explained:** ESIC's 2026 IMO drive (225 posts) took only CMSE-2024 candidates on
   UPSC's Pratibha Setu list. Autocomplete shows the searches. CrackCMS has no page on it.
4. **Official data gaps on our own site:**
   - The CMS 2025 cut-off is an image-only PDF, and our cut-off data has no 2025.
   - No 2027 dates.
   - No FMGE note in eligibility.
5. **Recruitment portals publish unfiltered PDF lists with no alerts.** RPSC's homepage alone links 201 PDFs.

### Keywords (`keywords.json`)

- **148 topics:** 26 P1, 71 P2, 51 P3; 50 covered, 66 partly covered, 32 missing.
- **Evidence:** each topic quotes what Google autocomplete returned (fetched 2026-11-14, `gl=in`; results looked
  localised to the requesting network).
- **Checks:** every slug was checked against the repository.
- **Volume:** "unknown" for every topic, because no source gave a figure.
- **P1 topics missing today:**
  - UPSC CMS 2027 exam date and notification;
  - eligibility for FMGE / foreign graduates;
  - DAF filling;
  - written result 2026;
  - final result date;
  - the reserve list;
  - Pratibha Setu;
  - the 2026 interview schedule.

### 100 opportunities (`opportunities_100.md`)

- **Scope:** ranked by user value × feasibility; none repeats the 60 in the 4.0 report.
- **Priorities:** 19 P1, 43 P2, 38 P3.
- **Flags:** 26 need medical review, 24 a legal or regulatory check, 6 money or a pricing decision.
- **Build first:** the official-facts register (#1), the exam-cycle timeline (#2), the Pratibha Setu hub (#3) and the
  DAF assistant (#4).
- **Already done in this release:**
  - #10, the likelihood-ratio / post-test probability tool;
  - Cohen's kappa from #33;
  - the review-date badges of #8, as admin reminders. A public "next review due" date is the next step, once reviews
    are recorded.

## 11. What 5.0 did not do

- **Nothing was published or applied:** no medical review, no rewrite applied, no article published.
- **Production:** not deployed, and no production database touched.
- **Sending:** no e-mail, alert or campaign sent, and no sender built.
- **Pages not built:** the official-facts register, the 2027 page, the Pratibha Setu hub and the DAF guide (the top
  research items). They need the owner's go-ahead and, for dates, a fresh check of UPSC's documents.
- **2027 dates:** not published. UPSC's 2027 calendar was not downloaded, so its dates are still unverified here.
- **Blocked URLs:** not checked by hand, and the dead links were not replaced (left to the editor with notes).
- **Measurement:** no search, traffic or revenue figure (no data source).
