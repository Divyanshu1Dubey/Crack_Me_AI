# Crack CMS 3.0: what shipped, market research, revenue roadmap (2026-11-14)

## What this release adds (branch `feat/crack-cms-3-tools-blog`)

| Area | What | Where |
|---|---|---|
| Medical tools | 33 calculators with their own indexable pages: body size (BMI with WHO and Asian Indian cut-offs, BSA, ideal/adjusted weight), pregnancy dating, labs (corrected calcium and sodium, anion gap, osmolality), kidney (CKD-EPI 2021, Cockcroft-Gault), cardiovascular (MAP, QTc, CHA₂DS₂-VASc, HAS-BLED), scores (GCS, APGAR, Bishop, CURB-65, Wells DVT/PE, Centor/McIsaac, qSOFA, Alvarado, Child-Pugh, burns TBSA), PSM biostatistics (2×2 table, RR/OR/NNT with CIs, descriptive statistics, sample size, vital statistics) and study tools (revision planner, countdown, Pomodoro). A `/tools` hub lists them with the 13 existing UPSC CMS tools. | `frontend/src/lib/medcalc/`, `frontend/src/app/tools/` |
| Tool page standard | Formula, worked steps, how to read the result, limitations, FAQs, sources (real citations with a PubMed search link, never a guessed URL), disclaimer, related tools, WebApplication + FAQPage + BreadcrumbList JSON-LD, sitemap entries. Scores stop at the published risk category: no diagnosis, no dose, no treatment plan. Every formula is unit-tested against worked examples. | `tests/unit/medcalc.test.ts` |
| Blog trust | Every article: a medical disclaimer with the editorial, medical-review and disclaimer policies and a "report an error" link; "Tools for this topic" linking the matching calculators (clicks tracked as blog CTAs). | `frontend/src/components/BlogPostLayout.tsx`, `lib/medcalc/blogLinks.ts` |
| Newsletter | Double opt-in sign-up on the blog index and every article; confirm / unsubscribe pages that act on a click (mail scanners cannot trigger them); same answer for any address; honeypot; per-IP throttle. Read-only list in Django admin. Nothing sends a newsletter yet. | `backend/blog_engine/newsletter.py` |
| Study profile | Private profile fields: education status, MBBS completion year, state, attempt, daily study hours, preferred subjects, short bio (Settings → Study profile). | `backend/accounts/profile_options.py`, `frontend/src/app/settings/StudyProfileCard.tsx` |

## Market research (accessed 2026-11-14)

Research by a subagent from fetched pages and search results; **†** = seen only in search-result text. Numbers in
brackets refer to the sources at the end. Estimates are labelled **Est.**

**Findings**

1. **No major brand sells a current UPSC CMS product.** Marrow markets NEET PG / NExT [12], PrepLadder's offerings
   do not mention CMS [14] and its last CMS pack found dates from 2017 [17], DAMS lists no CMS product [19][20],
   Cerebellum publishes free CMS recall sessions only [23].
2. **Free, crawlable CMS practice exists:** Oncourse offers "20,000+" CMS MCQs without an account [5]. Crack CMS's
   free tier is 20 curated questions.
3. **Calculators:** MDCalc's trending list includes Cockcroft-Gault, CKD-EPI and MAP [35]; its app's popular tools
   include CHA₂DS₂-VASc, Wells and HAS-BLED [36]. An Indian hospital-software company uses free calculators as lead
   generation [48]. Generic BMI tools use the 25/30 cut-offs, not the 23/25 used for Asian Indians.
4. **Jobs:** "medical officer vacancy" / "NHM medical officer recruitment" return aggregators and many closed or old
   postings [S6][S7]; Google's JobPosting rules require accurate dates and expiry (`validThrough`) [54].
5. **Trust and search:** Google treats mass-produced pages made to rank as *scaled content abuse* [52] and asks for
   accuracy and disclosure of AI-generated content [53].

**Public prices seen (INR)**

| Provider | Price | Source |
|---|---|---|
| Marrow | 12 months: ₹15,999 (First Year) to ₹54,900 (NEET SS) | [12] |
| PrepLadder | PRO from ₹11,899; ELITE from ₹22,499 | [14] |
| Cerebellum | Hyperrevision ₹7,999 (3 months) to ₹11,999 (1 year) | [21] |
| EaseToLearn (UPSC CMS) | PRO ₹3,571; ACE ₹7,358 | [3] |
| Toppers Exam (CMS mocks) | ₹121 (10 papers) / ₹151 (20 papers) | [1] |
| Crack CMS | ₹129 (1 month), ₹449 (3 months), ₹1,999 (1 year) | `backend/accounts/models.py` |

## Why not 200 AI-written articles now

Mass-generated medical articles would risk Google's scaled-content-abuse policy [52] and break the platform's own
rule that unreviewed medical content stays in draft. The plan is editor-reviewed articles in topic clusters, each
linked to its tools and PYQs; 130 drafts generated from the question bank already wait for review at `/admin/blog`.

## Revenue roadmap (ranked; Rec. = recommendation)

| # | Stream | Evidence | Effort (Est.) | Main risk |
|---|---|---|---|---|
| 1 | Exam-cycle tiers (a "CMS 2027 pass" valid until results, beside ₹129 / ₹449 / ₹1,999) | [3][14][21] | Low | Advertising claims must be verifiable (CCPA coaching guidelines†) [55] |
| 2 | All-India mock calendar: free monthly grand test, paid full series | [3][12] | Medium | A wrong key damages trust (the official-key work protects this) |
| 3 | Personality-test programme (guide, paid mock panels) | thin competitor content [S12] | Medium | Panel credibility |
| 4 | Notes / PDFs (PSM formula book from the tools, topic-wise PYQ sets) | [1][21] | Medium | Piracy; never sell copyrighted text |
| 5 | Verified jobs: free listings and alerts first, clearly labelled employer slots later | [S6][S7][54] | Medium | Wrong dates or eligibility |
| 6 | Institutional licences (colleges, educators) | competitors' institutional offers | High | Long sales cycle |
| 7–9 | Book affiliate links, contextual ads on public pages only, labelled sponsored content | — | Low–Medium | Trust; low yield |

**Scale check (Est.):** PW reports about 23,000 candidates sat CMS 2021 (unsourced) [44]. If 2–5% paid ₹1,999, CMS
alone would bring roughly ₹9–23 lakh a year, so growth depends on NEET PG, state medical-officer exams and B2B.

## Next steps (Rec., most impactful first)

1. **Crawlable PYQ bank:** server-rendered year / paper / topic pages showing each question's UPSC-key status, with
   25–50 free questions before sign-up.
2. **Jobs board for search:** server-render the listings, JobPosting markup with `validThrough`, filters for state,
   NHM, PSC, ESIC, Railways and AIIMS, and e-mail alerts (the newsletter's "jobs" topic is ready).
3. **Publish reviewed content:** review and publish the 130 drafts; add a named reviewer only after a real review.
4. **Public counts:** raise `frontend/src/lib/bankStats.ts` once production shows 4,320 dated CMS questions.
5. **Mock calendar and price test** (prices are the owner's decision).
6. **Newsletter sending:** an admin compose-and-send step through a transactional e-mail provider (sending to
   subscribers needs the owner's go-ahead).

## Sources (accessed 2026-11-14)

[1] https://toppersexam.com/upsc-exams/upsc-cms-mock-test · [3] https://www.easetolearn.com/pricing/upsc-cms ·
[5] https://getoncourse.ai/questions/upsc-cms/ · [12] https://apps.apple.com/in/app/marrow-for-neet-pg-next/id1226886654 ·
[14] https://www.prepladder.com/courses/medical-pg/offerings ·
[17] https://www.prepladder.com/neet-pg-study-material/preparation-strategy/your-ticket-to-upsc-cms-success ·
[19] https://apps.apple.com/in/app/emedicoz/id1263112084 · [20] https://www.damsdelhi.com/courses ·
[21] https://www.cerebellumacademy.com/20th-course/ ·
[23] https://www.cerebellumacademy.com/upsc-july-2025-recall-obstetrics-gynaecology-detailed-discussion-with-dr-raina-chawla/ ·
[35] https://www.mdcalc.com/ · [36] https://apps.apple.com/us/app/mdcalc-medical-calculator/id1001640662 ·
[44] https://www.pw.live/upsc/exams/candidates-applied-for-upsc-cms-exam · [48] https://mocdoc.com/medical-calculators/gcs-calculator ·
[52] https://developers.google.com/search/docs/essentials/spam-policies ·
[53] https://developers.google.com/search/docs/fundamentals/using-gen-ai-content ·
[54] https://developers.google.com/search/docs/appearance/structured-data/job-posting ·
[55]† https://khaitanco.com/thought-leaderships/CCPA-Issues-Draft-Guidelines-for-Prevention-of-Misleading-Advertisement-in-Coaching-2024 ·
[S6] https://www.mysarkarinaukri.com/find/medical-officer.-jobs · [S7] https://www.mysarkarinaukri.com/find/nhm-medical-officer-jobs ·
[S12] https://prepladder.com/neet-pg-study-material/preparation-strategy/tips-to-crack-the-upsc-cms-personality-test
