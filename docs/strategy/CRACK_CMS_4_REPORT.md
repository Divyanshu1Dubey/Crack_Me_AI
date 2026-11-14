# Crack CMS 4.0: delivery report, evidence and opportunity map (2026-11-14)

Branch `feat/crack-cms-3-tools-blog` (3.0 phase 1 plus this 4.0 work). Nothing here is deployed: the branch must be
pushed, reviewed and merged, and the content steps below need the owner. Every number in this report comes from the
repository, the tests or the files the release ships; estimates are labelled **Est.**, recommendations **Rec.**

## 1. Product report

### New

| Feature | Routes / files | Evidence |
|---|---|---|
| Editorial workflow: 9 statuses (Researching … Archived), 20 article types, status always in step with publishing, "Medically reviewed" only with a recorded review | `backend/blog_engine/editorial*.py`, migrations `blog_engine.0007`–`0009`, editor section "Editorial workflow" | `blog_engine.tests_editorial` |
| Verified medical reviewers and per-version medical review (shown only while the reviewed text is unchanged) | `MedicalReviewer`, `POST/DELETE /api/blog/posts/<id>/medical-review/`, `/blog/reviewer/<slug>`, editor panel "Medical review" | tests: unverified / non-consenting reviewer refused, review hidden after an edit or withdrawn consent |
| Proposed revisions with preview, apply, reject, revert and a public revision-history line | `BlogPostRevision`, `/api/blog/revisions/…`, `/admin/blog/revisions`, `manage.py import_blog_revisions` (release.sh) | tests: import once per text, invalid files reported, apply keeps the previous text, revert refused after a later edit |
| Researched rewrites of the thin articles, shipped as proposals | `backend/blog_engine/seed_data/revisions/*.json` | see §2 |
| Honest trust display: no self-review badge, AI-assistance disclosure, "not reviewed by a named doctor" when true, corrections labelled | `components/BlogPostLayout.tsx`, `content/authors.ts`, policies | the "no unperformed medical review" guard test, `blog-editorial.test.ts` |
| "Was this article helpful?" and "Report an error" (anonymous), reading progress, save for later | `BlogFeedback`, `/api/blog/feedback/`, `/admin/blog/feedback`, `/blog/saved` | `FeedbackTests`, `blog-editorial.test.ts` |
| MELD (MELD-Na, MELD 3.0), lab unit converter, mid-parental height | `/tools/meld-score-calculator`, `/tools/medical-unit-converter`, `/tools/mid-parental-height-calculator` | `medcalc.test.ts` hand-worked values |
| Public verified job openings with JobPosting structured data | `/government-doctor-jobs/openings`, `/government-doctor-jobs/openings/<id>` | `public-jobs.test.ts` |

From 3.0 phase 1 on the same branch: the `/tools` hub with 33 calculators, the newsletter double opt-in, the private
study profile, the blog disclaimer and "Tools for this topic" (`docs/strategy/CRACK_CMS_3_ROADMAP.md`).

### Improved
Editorial and medical-review policies describe the article workflow; the AI attribution policy no longer calls the
articles "editorially reviewed"; the editor's revision log has kinds (update / correction / medical review); the
government-doctor-jobs landing page points to the public openings; `/blog/saved` and `/blog/reviewer` are reserved slugs.

### Remaining gaps (not built in this release)
Original medical diagrams and an image library with licence tracking; a medical news section; the career hub beyond the
jobs pages; job alerts; community features; institutional dashboards; new exam products (NEET PG / INI-CET / FMGE
expansion is a product decision: the brief forbids launching unsupported exam products). See §9 for the ranked list.

## 2. Editorial report

| Item | Count | Note |
|---|---|---|
| Categories | 9 | Subject Prep, Exam Strategy, Career, Clinical Concepts, Clinical Skills, UPSC CMS, NEET PG, INI-CET, UPSC CMS + NEET PG |
| Published articles (seed) | 129 | 116 were under 400 words (median body 99 words) |
| Articles rewritten (proposals) | 116 of 116 thin posts | 181,288 words in all (mean 1,562 by the site's word count); 663 FAQs; 687 references, each a page the writer opened; every one with "Key takeaways" and "How UPSC CMS asks this" |
| Articles medically reviewed | 0 | no doctor reviewer is registered yet; the site says so on every article |
| Articles published from the rewrites | 0 | each waits at `/admin/blog/revisions` for an editor |
| Authors | 1 | CrackCMS Editorial Team (no named doctor author: none confirmed) |
| Reviewers | 0 | `MedicalReviewer` profiles are added only after identity and registration checks and consent |
| Images added | 0 | no image was added; licensed sourcing and original diagrams are open work |

**What the rewrites corrected** (from the writers' notes; the editor checks each before applying):
- Wrong clinical facts in the live text, among them:
  - dopamine first for cardiogenic shock;
  - a wrong stroke thrombolysis blood-pressure threshold;
  - lepromin positivity in BL leprosy;
  - Chance fractures as three-column injuries;
  - glycolysis steps;
  - the commonest anaesthesia complication;
  - lidocaine maxima;
  - ICD-10 codes labelled ICD-11;
  - the Copper T 380A life;
  - contact-lens keratitis organism;
  - heart failure guideline attribution;
  - leprosy MDT for paucibacillary disease (the April 2025 change).
- Invented eponyms and signs.
- Invented statistics and per-subject question counts.
- Wrong exam facts, e.g. ENT and anaesthesia sit in Paper II Surgery, and AIIMS and the other INIs do not recruit through CMS.
- Outdated programme names and figures, e.g. IMR and MMR updated to SRS 2024.
- 113 titles changed; 112 of the originals were over 70 characters.

**Writers' open questions** (in each proposal's notes): facts stated from standard teaching where no page could be
opened (NCBI Bookshelf, PubMed, NICE, AHA and upsc.gov.in blocked automated reading), guideline values that may
have been revised (2025–2026 AHA, ESC, WHO updates), and references read through Europe PMC API addresses.

**Owner decision — UPSC CMS exam mode.** The site says UPSC CMS is a computer-based test
(`frontend/src/lib/examPatterns.ts`, about 57 sentences in 21 files, enforced by
`tests/unit/public-claims-and-layout.test.mjs`). Two independent writers read UPSC's CMS 2026 notice and the
2 August 2026 Paper I booklet and report a pen-and-paper examination: a printed booklet in series A–D and a separate
OMR answer sheet marked with a black ball pen, erasers not permitted (Appendix III of the notice). The 2026 import in
this repository also used Series-A booklet numbering, which a computer-based test would not have. The earlier code
comment cites the notice's "Plan of Examination" as "Computer Based Examination". **Rec.:** confirm from the 2026
notice or an admit card; if it is pen-and-paper, change `UPSC_CMS_PATTERN.mode`, the 21 files and the test together,
then apply the two rewrites that already say so (`time-management-upsc-cms-paper`, `omr-filling-mistakes-upsc-cms`).
Until then those two proposals contradict the rest of the site; their notes say so.

## 3. Medical tools report

| Item | Count |
|---|---|
| Calculators in the registry | 36 (33 in 3.0 + MELD, unit converter, mid-parental height) |
| Tools in the `/tools` hub | 49 (36 calculators + 13 UPSC CMS tools) |
| Unit tests on formulas and the registry | `tests/unit/medcalc.test.ts`: 22 tests |

**New formulas:**
- MELD = 10 × (0.957 ln Cr + 0.378 ln bilirubin + 1.120 ln INR + 0.643).
- MELD-Na = MELD + 1.32 (137 − Na) − 0.033 MELD (137 − Na) when MELD > 11.
- MELD 3.0 (Kim et al., Gastroenterology 2021; coefficients and bounds checked against the paper).
- Conversion factors from molar masses, with the IFCC–NGSP HbA1c master equation.
- Tanner's mid-parental height.

**References:** real citations with PubMed search links. Results stop at the score band: no diagnosis, dose or
treatment advice.

**Not built:** paediatric growth z-scores, which need the WHO / IAP LMS tables as data; drug-dose tools, deliberately
excluded.

## 4. Jobs report

| Item | Status |
|---|---|
| Listings discovered | 0 by this release (listings are created by an admin from official notifications; nothing is scraped) |
| Verified listings | whatever production holds: the public pages show exactly the API's verified, approved, open listings |
| Official sources | apply and notification links must be on official recruitment sites (`jobs.official_sources`) |
| Expired listings | drop out automatically (API filter); their pages answer 404 within the hourly revalidation |
| Alerts | not built: needs an e-mail provider and the owner's approval to send (Rec. §9 #25) |
| Search visibility | new: server-rendered openings, JobPosting markup per opening, sitemap entries |

## 5. Growth report

- **Technical SEO added:** per-tool pages (WebApplication, FAQPage and BreadcrumbList structured data); per-opening
  JobPosting pages; reviewer profile pages (Person schema, only for verified reviewers); `MedicalWebPage` articles
  emit `reviewedBy` and `lastReviewed` only for a real review; sitemap entries for tools and openings.
- **Content clusters:** subject articles link to their calculators ("Tools for this topic"); the rewrites add
  "How UPSC CMS asks this" sections with past-paper years from the question bank.
- **Indexing readiness:** the rewrites replace pages of about 100 words with researched articles. That is the main
  fix for thin-content risk (Google's scaled-content-abuse policy: `CRACK_CMS_3_ROADMAP.md` [52]). They help only once applied.
- **Analytics:** blog CTA clicks, including tool links (`data-blog-cta`); feedback totals per article (`/admin/blog/feedback`).
- **Newsletter:** double opt-in collection only; no sending until the owner chooses a provider and approves a campaign.

## 6. Revenue report

- **Existing:** subscriptions (₹129 / ₹449 / ₹1,999), token packs, coupons (Razorpay), scholarship test.
- **New revenue code:** none in this release, since changing prices or adding paid products needs the owner's approval.
- **Pricing research:** `CRACK_CMS_3_ROADMAP.md` (Marrow, PrepLadder, Cerebellum, EaseToLearn, Toppers Exam, with sources).
- **Ranked models (Rec.):** exam-cycle pass; mock calendar; personality-test programme; notes; verified-jobs alerts,
  then labelled employer slots; institutional licences (§9).

## 7. Technical report

- **Migrations:**
  - `blog_engine.0007_editorial_workflow` (new models and fields);
  - `0008_editorial_status_backfill` (data: live → published, else draft, plus inferred types);
  - `0009_ai_assisted`.
  - Earlier on the branch: `accounts.0032`, `blog_engine.0006`.
- **APIs:** blog editorial workflow block in `docs/API_REFERENCE.md`; jobs pages in `docs/FEATURES.md` §23.
- **Tests:**
  - Backend: `blog_engine` (84 tests, including the import of every bundled rewrite against the seeded posts); full
    suite in the PR description.
  - Frontend: unit suite (589 tests), `tsc --noEmit`, ESLint on every changed file.
- **Security:**
  - Feedback and newsletter endpoints are anonymous, throttled and honeypotted, and store no IP address.
  - Revisions, reviews and feedback reports are for blog admins only.
  - A medical-review history line cannot be typed in.
  - Reviewer verification notes are never serialised.
- **Performance:**
  - The article page adds three small client components.
  - Tools and job pages are static or ISR.
  - The revision import runs once per file version.
- **Build:** CI is the build check (a local `next build` times out on blog OG images in this environment).
- **Deployment:** not deployed. `release.sh` gains `import_blog_revisions --apply`, which proposes and never publishes.

## 8. Outstanding tasks

| Needs | Task |
|---|---|
| Credentials (the owner) | Push the branch and open the PR (the session cannot push). |
| Production approval | Merge and deploy; then apply or reject each proposed revision at `/admin/blog/revisions`. |
| Human medical review | A registered doctor reviews the clinical rewrites before or after applying; record each review in the editor. Add `MedicalReviewer` profiles only after identity and registration checks and consent. |
| Owner decision | UPSC CMS exam mode (§2). |
| External purchase / provider | An e-mail provider for newsletter sending and job alerts. |
| Additional infrastructure | The `qcluster` worker for background jobs (`docs/` production-worker note). |
| Third-party integrations | None added. |

## 9. Opportunity map (60 opportunities)

Evidence column:
- **R3[n]**: cited in `CRACK_CMS_3_ROADMAP.md` (source *n*, accessed 2026-11-14).
- **Repo**: data or features in this repository.
- **Hyp.**: not researched this session.

Traffic and revenue are relative estimates (**Est.**), never search volumes.

Abbreviations:
- **Cx** is build complexity and **Op** is operating cost (L / M / H).
- **P1–P3** is priority.
- **Done** means shipped in this branch.

| # | Opportunity | Problem → who | Competitors (examples) | Evidence | Traffic | Revenue | Cx / Op | Main risk | Priority |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Crawlable PYQ pages (one per question or topic, official key, explanation) | the bank is behind sign-in → aspirants searching a question | coaching blogs, Marrow / PrepLadder (closed apps) | Repo (2009–2026 bank with official keys), R3 | High | Med (funnel) | M / L | key errors in public | P1 |
| 2 | Monthly all-India mock (free grand test, paid series) | no CMS-specific benchmark → CMS aspirants | EaseToLearn, Toppers Exam | R3[1][3] | Med | High | M / M | wrong keys | P1 |
| 3 | Exam-cycle pass (valid until results) | monthly plans fit exam cycles poorly → serious aspirants | Marrow, PrepLadder tiers | R3[12][14] | — | High | L / L | advertising claims (CCPA) | P1 |
| 4 | Personality-test (interview) programme | thin interview guidance → finalists | coaching institutes | R3 | Low | Med | M / M | panel credibility | P2 |
| 5 | Subject weightage by year dashboards (public) | where marks come from → planners | coaching PDFs | Repo (bank, existing analyzer tool) | Med | Low | L / L | stale data | P1 |
| 6 | Image-question bank (figures, X-rays, CT) | 2026 papers printed images → all candidates | few | Repo (2026 figure questions) | Med | Med | M / L | image licences | P2 |
| 7 | Flashcards from a student's wrong answers | revision of weak spots → app users | Anki, Marrow | Repo (SM-2 flashcards exist) | Low | Med | L / L | none | P2 |
| 8 | Public daily question with explanation | habit and returning visitors → all | Telegram channels | Hyp. | Med | Low | L / L | key errors | P2 |
| 9 | Clinical case discussions (article type) | application practice → MBBS graduates | Figure 1, journals | Hyp. | Med | Low | M / M | patient privacy | P3 |
| 10 | PSM formula book (PDF) from the tools | formulas scattered → PSM revisers | coaching notes | R3[1][21], Repo (tools) | Med | Med | L / L | piracy | P2 |
| 11 | NEET PG / INI-CET expansion (separate keys and rules) | one desk for several exams → MBBS graduates | Marrow, PrepLadder | Repo (banks exist), R3 | High | High | H / M | unofficial recall keys | P3 (owner decision) |
| 12 | NExT information page | uncertainty → final-year students | news sites | Hyp. | Med | Low | L / L | changing rules | P3 |
| 13 | State PSC Medical Officer exam pages (syllabus, pattern, past papers where public) | state exams poorly covered → state aspirants | coaching blogs | Hyp. | High | Med | M / M | accuracy per state | P2 |
| 14 | Drug-class learning reference (classes and mechanisms, no doses) | classification tables for exams → students | Epocrates, Medscape | Repo (pharmacology articles) | Med | Low | M / L | dose misuse (excluded) | P2 |
| 15 | Medical terminology and eponym explorer | eponyms and signs confuse → students | Radiopaedia, Wikipedia | Repo (writers found invented eponyms) | Med | Low | M / L | accuracy | P2 |
| 16 | Guideline change tracker ("what changed for exams") | revised guidelines vs textbook keys → aspirants | journals, Medscape | Repo (writers' notes list 2023–2026 changes) | Med | Low | M / M | must be reviewed | P1 |
| 17 | Reference ranges with units (linked to the converter) | units differ between labs and books → students | lab manuals | Repo (converter) | Med | Low | L / L | range variation | P2 |
| 18 | Original SVG diagram library | no licensed images → readers | Osmosis, Lecturio | Hyp. | Med | Low | H / M | design capacity | P2 |
| 19 | Openly licensed anatomy images | images help recall → students | Wikimedia | Hyp. | Med | Low | M / L | licence tracking | P3 |
| 20 | National health programmes tracker (sourced, dated) | programme facts change → PSM students | NHM sites | Repo (writers could not verify several) | High | Low | M / M | stale facts | P1 |
| 21 | Vital statistics explorer (SRS / NFHS official data) | rates asked in PSM → students | government PDFs | Hyp. | Med | Low | M / L | data updates | P2 |
| 22 | UIP vaccination schedule explorer | schedule questions recur → students | MoHFW charts | Repo (immunisation article) | Med | Low | L / L | schedule changes | P2 |
| 23 | Verified job alerts (e-mail, then WhatsApp) | missed deadlines → job seekers | job aggregators | R3[S6][S7] | Med | Med | M / M | consent, provider cost | P1 |
| 24 | CMS service allocation explainer (posts per service per year, official notices) | which service after CMS → candidates | coaching blogs | Repo (2026 vacancies in a writer's notes) | Med | Low | L / L | yearly updates | P1 |
| 25 | 7th CPC pay calculator for MO posts | in-hand pay questions → candidates | blogs | Repo (salary calculator exists) | Med | Low | L / L | allowance changes | P2 |
| 26 | PG-or-job decision guide | career choice → graduates | forums | Hyp. | Med | Low | L / L | advice tone | P2 |
| 27 | Senior residency vacancy tracker (official sites) | scattered notices → graduates | aggregators | Hyp. | Med | Med | M / H | maintenance | P2 |
| 28 | Rural service bond rules by state | bond rules confuse → graduates | news | Hyp. | Med | Low | M / H | legal accuracy | P3 |
| 29 | Medical Officer interview prep (state PSCs) | interview stage → finalists | coaching | Hyp. | Low | Med | M / M | quality | P3 |
| 30 | Research tools: power, CI for proportions, randomisation lists | thesis maths → residents | online calculators | Repo (sample size tool) | Med | Low | L / L | statistical errors | P2 |
| 31 | Research summaries (article type) | papers are long → students | journal clubs | Hyp. | Low | Low | M / M | copyright (summarise) | P3 |
| 32 | Thesis protocol templates | protocol writing → residents | institutes | Hyp. | Low | Low | L / L | quality | P3 |
| 33 | Verified employer job posts (paid, labelled) | hospitals reach doctors → employers | Naukri, Indeed, LinkedIn | R3[54] | Low | Med | M / M | fake employers | P3 |
| 34 | Locum / teleconsult listings | short-term work → doctors | aggregators | Hyp. | Low | Med | M / H | regulation | P3 |
| 35 | CME credit information by state council | CME rules → practising doctors | Medscape | Hyp. | Low | Low | M / M | rules differ | P3 |
| 36 | BLS / ACLS course information (accredited providers) | certification → doctors | providers | Hyp. | Low | Low | L / M | provider vetting | P3 |
| 37 | Licensing abroad hubs (USMLE, PLAB) | migration plans → graduates | many | Repo (pages exist) | Med | Low | L / L | changing rules | P3 |
| 38 | Calendar export (.ics) for study plans and exam dates | plans live outside calendars → app users | — | Repo (planner, countdown) | Low | Low | L / L | none | P2 |
| 39 | Study logs from the Pomodoro timer into analytics | time studied is invisible → app users | Forest | Repo (timer, analytics) | Low | Low | L / L | none | P3 |
| 40 | Offline revision (PWA cache of notes and flashcards) | poor connectivity → rural users | Anki | Hyp. | Low | Med | M / L | storage | P3 |
| 41 | WhatsApp daily question | reach where students are → all | Telegram channels | Hyp. | Med | Low | M / M | WhatsApp API cost, consent | P3 |
| 42 | Telegram channel for new articles and openings | distribution → all | coaching channels | Hyp. | Med | Low | L / L | moderation | P2 |
| 43 | Institution dashboards (cohort analytics, assigned tests) | colleges track students → institutions | competitors' institutional offers | R3 | Low | High | H / M | long sales cycle | P3 |
| 44 | White-label mock tests for institutes | institutes lack CMS mocks → institutes | test vendors | Hyp. | Low | High | H / M | support load | P3 |
| 45 | Question bank licensing (API) | content for other platforms → businesses | — | Hyp. | — | Med | M / L | rights over explanations | P3 |
| 46 | AI tutor answers with cited sources from the reference corpus | trust in AI answers → app users | Amboss, ChatGPT | Repo (RAG, evidence pages) | Low | Med | M / M | wrong citations | P1 |
| 47 | Audio revision (text-to-speech of notes) | revision on the move → students | podcasts | Repo (video engine TTS) | Low | Low | M / L | voice quality | P3 |
| 48 | Annotated image quiz | image reading skills → students | Radiopaedia quizzes | Hyp. | Med | Med | M / M | licences | P2 |
| 49 | Reputation for helpful discussion answers | quality answers → app users | forums | Repo (discussions exist) | Low | Low | M / M | moderation | P3 |
| 50 | Study groups / accountability pairs | isolation → self-studiers | Telegram groups | Hyp. | Low | Low | M / H | moderation, safety | P3 |
| 51 | Verified topper interviews (consented) | strategy credibility → aspirants | coaching | Hyp. | Med | Low | L / L | verification | P2 |
| 52 | Formula explainer pages from the calculators | long-tail formula searches → students | MDCalc | Repo (tool pages) | Med | Low | L / L | none | Done (tool pages) |
| 53 | Hindi editions of high-traffic articles | language barrier → Hindi readers | coaching YouTube | Hyp. | High | Med | M / M | translation accuracy | P2 |
| 54 | Answer-engine friendly summaries (FAQ, key takeaways) | AI search answers → all | — | Repo (FAQ schema, llms.txt) | Med | Low | L / L | none | Done (rewrites) |
| 55 | Content performance dashboard (views, CTA clicks, feedback per article) | what to fix next → editors | — | Repo (analytics, feedback) | — | — | M / L | privacy | P1 |
| 56 | Error-report triage to corrections | readers spot errors → editors | — | Repo | — | — | L / L | none | Done |
| 57 | Public corrections log page | trust → readers | publishers' corrections pages | Repo (revision log kinds) | Low | Low | L / L | none | P2 |
| 58 | Reviewer programme (registered doctors, honorarium) | no medical reviews yet → readers | Healthline-style boards | Hyp. | — | — | M / M | money approval, verification | P1 (owner) |
| 59 | Proposed revisions for every article (refresh cycle) | content goes stale → editors | — | Repo (revision workflow) | Med | Low | L / M | review time | Done (workflow) |
| 60 | Medical news digest (official sources only) | exam-relevant news → aspirants | news sites | Hyp. | Med | Low | M / H | accuracy, update load | P3 |

**Rec., next three builds:** (1) crawlable PYQ pages, (2) the national programmes tracker plus the guideline change
tracker from the writers' notes, (3) verified job alerts once an e-mail provider is chosen. Apply the reviewed
rewrites first: they are the largest trust and search gain already built.
