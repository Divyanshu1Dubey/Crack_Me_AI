# Crack CMS 8.0: a wider platform for more medical learners (2026-11-29)

This continues `CRACK_CMS_7_EXPANSION.md` on branch `feat/crack-cms-8-wider-platform`, cut from `main` at `aa50cb3`. The
branch is not pushed; the owner pushes.

## The ask

The owner asked to take the platform beyond UPSC CMS overnight:

- reach more and more kinds of medical learners;
- research, plan and build;
- make the platform a strong source of income.

## What could be done overnight, and what could not

The platform's rules held throughout this work:

- no fact without a source;
- nothing medical published without an editor;
- no prices or payment changes without the owner.

Within them, tonight's work did four things:

- opened the site to new audiences with what it already has;
- added tools those audiences use every day;
- corrected the pages that could mislead them;
- researched the market, so the owner can decide what to sell.

Building a new paid product (an FMGE pack, MBBS exam packs, a nursing pack) needs three things only the owner can
supply:

- original questions written and reviewed by doctors;
- prices;
- reviewers.

§5 sets out that plan.

## 1. Who the platform can serve

All figures come from `crack-cms-8/market_research.md` (sources and confidence are there). Figures marked
"estimate" are derived, not official.

| Audience | Size | What the site gives them now |
|---|---|---|
| MBBS students | about 6 lakh in Phases I–III (estimate); 1,40,664 seats in 2026-27 (medium), 1,28,976 in 2025-26 (PIB) | **New:** `/mbbs`. All 19 subjects, each linked to its NEET PG questions, calculators, diagrams and articles; also the AI tutor and flashcards |
| Interns | about 1.07 lakh a year (estimate) | **New:** `/interns`. 66 clinical and lab calculators grouped by clinical situation, plus the routes after internship |
| NEET PG aspirants | 2,73,096 registered for the 30 Aug 2026 exam (PIB) | `/neet-pg`, a bank of about 4,200 questions (mostly recalls; see §6) |
| INI-CET | 51,563 qualified (July 2026 session) | `/ini-cet`, about 100 recall questions |
| Foreign medical graduates (FMGE) | 37,448 registered in June 2026 (12.38% passed); 43,933 appeared in December 2025 (23.36% passed) | `/fmge` guide; no FMGE bank of its own |
| Government doctor jobs | 15,35,155 registered allopathic doctors (PIB, July 2026) | the UPSC CMS bank, verified openings board, corrected medical officer guide |
| Nursing officers (NORCET) | 1,00,804 sat Stage I of NORCET 11 | nothing yet |
| Colleges and coaching institutes | not counted | **New:** `/institutions`. Free embeds today; partnerships through the contact form |

## 2. What was built

| Commit | What | Why it widens reach or income |
|---|---|---|
| `9370e31`, `90aba05` | **13 new clinical scores**, 81 calculators in all: PERC, revised Geneva (with the simplified version), sPESI, SIRS, Padua, Ottawa ankle rules, Canadian CT head rule, Westley croup, corrected age of preterm babies, AUDIT-C, Mifflin-St Jeor, urine anion gap and the ROX index. An independent check against the original papers confirmed all 27 citations; the four errors it found (Westley bands, the PERC surgery definition, the Ottawa children limitation, a UTC "today" that was a day out in India before 05:30) are fixed and tested | Calculator searches bring doctors and students every day; every page is indexable, embeddable and links to practice |
| `82b6f2d` | **`/mbbs`, `/interns`, `/institutions`**: data in `lib/audienceHubs.ts`; sitemap, search, nav, footer; tests check every link resolves (each MBBS subject opens a different NEET PG bank subject) | The largest groups of medical learners get a front door; colleges get a reason to embed and to write to us |
| `622ef40` | Homepage cards to the three hubs; `llms.txt` and `llms-full.txt` updated | Discovery from the homepage and from AI search engines |
| `68471c8` | `/guides/medical-officer-jobs` corrected (see §3); the Armed Forces Medical Services portal added to the jobs monitor | Doctors were sent to a dead address, and the page claimed question banks the site does not have |
| `e409b27` | No page promises "guaranteed questions" or "guaranteed marks"; a test keeps it so | India's 2024 coaching-advertisement guidelines bar guarantee claims |
| `c4ad6c6` | `/fmge/vs-next` corrected (see §3); `/fmge` links the MBBS subject hub | FMGE is the research's first product; its pages must be right |
| `40f8584` | NExT "deferred multiple times" corrected to the record (once, July 2023) in three posts' static copies | Readers planning around NExT |
| `269a91b` | **UPSC CMS salary page and calculator** on the official rates (see §3) | The core audience's most-searched page gave two-year-old pay |
| (drafts commit) | **9 new researched career and exam articles** as unpublished drafts, all independently fact-checked (§4) | NExT, registration, AMC, Army Medical Corps, MO interviews, the doctor CV, official job websites, public health and clinical research careers |

## 3. Accuracy problems found and fixed

- **`/guides/medical-officer-jobs`.** Three kinds of error:
  - **A dead address:** armed forces doctors were told to apply at `amcsscentry.gov.in`, which no longer connects.
    The Ministry of Defence portal is `join.afms.gov.in`: checked on 29 Nov, it returns HTTP 200 and lists the 2026
    short-service notices.
  - **Unsupported selection claim:** "NEET-PG based screening + SSB interview" is on no official page.
  - **A false claim about the product:** "CrackCMS covers PYQs for UPSC CMS, ESIC, AIIMS MO, and all major state
    PSCs" is false.

  Unsourced vacancy counts, exam formats and allowance rates were removed. The page now names who recruits and
  where official notices appear, and links the verified openings board and the salary calculator.
- **`/trends`** labelled hand-picked topics "Guaranteed questions". They now read "High-yield".
- **The one-liner revision post** (static copy) promised "guaranteed marks" and "30–40 extra marks". The live
  copy in the database changes only when an editor applies a revision (§7).
- **`/fmge/vs-next`** had four problems:
  - FMGE eligibility was given as "ECFMG equivalency", but ECFMG certifies graduates for the United States.
  - NExT was given a pattern, "no negative marking (proposed)" and "expected twice a year", none of which any
    official page states.
  - It spoke of "repeated delays", but only one deferral notice exists (July 2023).
  - It gave the FMGE pass rate as "15–25%", but June 2026 was 12.38%.

  The page now gives NExT's legal basis and status from the NMC Act and the NMC's notices only.
- **`/cms/salary` and the salary calculator** had six problems:
  - DA at 46%, two years out of date: it is 63% from 1 July 2026 (PIB, 28 Oct 2026);
  - HRA at 24/16/8%: it has been 30/20/10% since DA crossed 50% in January 2024;
  - a ₹500 "medical allowance" with no source;
  - ADMO listed as a Level 12 promotion, when it is the post CMS candidates join the Railways in;
  - DGHS at "Level 17";
  - unsourced promotion timings and private-practice earnings.

  `lib/centralPay.ts` now holds each rate with its official source, and both pages compute from it. A newly
  joined Level 10 officer in an X city works out at ₹1,38,298 a month gross.
- **The 13 new calculators**: corrected as listed in §2.

## 4. The nine new articles

The nine articles that were left unwritten in 7.0 now exist as drafts in `backend/blog_engine/seed_data/drafts/`:

- each was written from official HTML pages only, with no PDFs;
- each was then checked by a second, independent agent.

The deploy imports them as **unpublished** drafts with proposals (`import_blog_drafts`). The per-article notes
say what was dropped because it exists only in PDFs; the review sheet is in
`crack-cms-8/new_articles_review.md`.

## 5. The money plan (for the owner to decide)

The research's core recommendation: write **one original question bank across the 19 MBBS subjects**, tagged by
subject, phase and exam. Four reasons:

- one bank serves several products;
- it avoids the copyright and exam-NDA risk of recall questions (§6);
- it is the asset competitors charge for;
- an original bank cannot be taken down by an exam body.

| # | Product | Why | What it needs | Already in place |
|---|---|---|---|---|
| 1 | **FMGE pack** | Two sessions a year; at the recent pass rates, about 31,600 to 33,700 candidates per session have to sit again. Competitors charge ₹3,499–₹17,499 | Original MCQs in 19 subjects, image questions, mocks; a reviewer per subject; a price | AI tutor, calculators, diagrams, `/fmge` guide, `/mbbs` hub |
| 2 | **MBBS professional-exam packs**, by phase, from Phase I | About 6 lakh students; plans sell at ₹7,499–₹15,999 | Material by phase (the official CBME/GMER texts are PDFs; check them first); MCQs plus long and short answers and viva prompts; a teacher per subject | `/mbbs`, calculators for numericals, diagrams |
| 3 | **Government-doctor track**: state medical-officer mocks, paid job alerts, featured listings | Reuses the CMS bank and the verified jobs board; recruitment portals send no alerts | An e-mail or WhatsApp provider (open decision since 7.0); a rule for featured listings that keeps the board verified | CMS bank, verified openings, source monitor with 24 official pages |
| 4 | **Nursing-officer pack** (NORCET) | About 1 lakh candidates per cycle | Nurse educators to write and review; a low price; possibly its own brand | Nothing yet |
| 5 | **Institution licences** | Colleges and coaching institutes buy for batches | Terms and prices; a group-account feature | `/institutions`, embeds, contact form |

These are for later, per the research: NEET SS, dental, CME and pharma advertising.

Conversion arithmetic (not a forecast): **1% of each audience** comes to:

- about 370–440 FMGE buyers a session;
- about 1,000 NORCET buyers a cycle;
- about 2,660 NEET PG buyers a year;
- about 6,000 MBBS buyers.

Revenue is that count times the price the owner sets.

## 6. Risks to settle before selling more

- **NEET PG recall questions.** NBEMS warned candidates, faculty and coaching institutes not to "compile,
  reproduce or circulate" recall questions of NEET-PG 2026, calling it an NDA violation. The source is Medical
  Dialogues, 2 Sep 2026, quoting NBEMS.

  The site's NEET PG bank is mostly recalls of earlier papers, and the new `/mbbs` hub links to it; its practice
  links go through one function (`neetPgPracticeHref`), so they can be redirected in one line.

  Owner decision: keep, replace with original questions, or take legal advice. First, check that no 2026 recalls
  are in the bank:

  ```
  python manage.py shell -c "from questions.models import Question; from django.db.models import Count; print(list(Question.objects.filter(exam_type='neet_pg', is_active=True).values('year').annotate(n=Count('id')).order_by('year')))"
  ```

- **UPSC copyright terms.** UPSC's copyright page builds its text by script, so the terms were not read. Confirm
  them for the CMS bank.
- **CCPA coaching guidelines (2024)** bar three things:
  - guarantee claims (now tested);
  - false urgency;
  - testimonials without consent obtained after the result.

  Before running sales, check countdowns, offers and testimonials against them.
- **NMC advertising rules** bind any registered doctor on the team (owner, reviewers, faculty):
  - the 2002 regulations;
  - the advertising guidelines of 6 Oct 2026, which bar endorsements and "best" or "No. 1" claims.

  Whether the owner or the reviewers are registered doctors changes what the site may say.
- **CME.** Credit hours need an accredited partner and a state council's approval; Crack CMS cannot sell them
  alone.
- **Medical accuracy.** No article has a named doctor's review yet. Every new paid question needs:
  - two people checking its key;
  - a named reviewer;
  - a reference behind its explanation.

## 7. Found but not fixed (owner or editor)

- **CHS pay levels and DACP timings.** `/cms/salary` gives the Central Health Service grades as "usually" Pay
  Levels 10 to 14, and states no promotion timings. Both are in the CHS rules and the DACP order, which are PDFs
  that were not read. Add them once they have been checked.
- **DA twice a year.** Update `DA` in `frontend/src/lib/centralPay.ts` when the Government announces each revision
  (for January and for July). The pages and tests follow it.
- **The live one-liner revision post** still has the "guaranteed marks" FAQ until an editor applies a revision.
- **`/trends`** "High-yield" topics and star ratings are hand-picked, not computed from the bank. Either compute
  them from the bank's year × topic counts or label them as editorial picks.
- **`/fmge` eligibility** says candidates "must appear within 10 years of completing MBBS". The 2021 foreign
  graduate regulations, as the NMC's FAQs are reproduced, set a 10-year limit on completing the course, not on
  sitting the test. Check the regulations before correcting it.
- **Three published posts** say NExT was "deferred multiple times", but only one deferral notice exists:
  - `cms-vs-neet-pg-vs-ini-cet`;
  - `neet-pg-vs-ini-cet`;
  - `neet-pg-2024-cutoff-category-wise`.

  Their static copies are corrected (seven sentences, snapshot regenerated). The live copies change when an
  editor makes the same edit in `/admin/blog`.

## 8. Owner decisions

1. **Push the branch and merge after CI.** The deploy imports the 9 drafts, unpublished.
2. **The NEET PG recall bank** (§6): keep, replace or get legal advice.
3. **Which product first**: the research's order is FMGE, MBBS Phase I, then the government-doctor track.
4. **Prices** for any new pack, and terms for institutions.
5. **Reviewers**: one doctor per subject for the original bank, and whether they are named on the site.
6. **The alerts provider** (e-mail or WhatsApp) for paid job alerts.
7. **Whether the owner and reviewers are registered doctors** (NMC advertising rules).
8. **Earlier open items:** the exam-cycle pass price, referral credits, pay-per-mock, Search Console, and the
   2027 calendar download (permission still not given).

## 9. Checks

| Check | Result |
|---|---|
| Frontend unit tests (all) | 658 of 658 pass (640 before 8.0) |
| `tsc --noEmit` | clean |
| ESLint on every changed file | clean |
| Backend `blog_engine` + `jobs` | 139 OK; all 50 bundled drafts import as unpublished drafts with proposals |
| `draft_checks` on the 9 new drafts | 0 errors (one deliberate warning: NCDC's planned 2027 date) |
| Independent source check of the 13 calculators | 27 of 27 citations confirmed; 4 errors fixed |
| Independent fact-check of the 9 drafts | 9 of 9; no fee, date or number wrong; wording and attribution corrected |

**Not run on this machine:** `next build` (CI runs it on the PR) and a browser check of the three new pages.
