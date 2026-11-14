# Crack CMS 6.0: expansion for reach and revenue (2026-11-14)

This continues `CRACK_CMS_5_REPORT.md` on branch `feat/crack-cms-3-tools-blog` (not pushed; the owner pushes). The
owner asked to expand the platform for reach and revenue. This note records:

- what was built;
- how it was checked;
- the revenue and reach steps that need the owner's decision, because they change prices, money, e-mail or
  production.

The research behind the choices is in `docs/strategy/crack-cms-5/`.

## 1. What was built

| Commit | Feature | Why it widens reach or revenue |
|---|---|---|
| `4a3c6af` | UPSC CMS exam mode corrected to pen-and-paper (OMR) site-wide, from UPSC's official 2026 test booklet | A wrong core fact on every CMS page cost trust; it is now correct and guarded by a test |
| `eda74c5` | 20 more calculators (46 → 66): see the list below | Each tool is an indexable page with FAQ structured data; the research lists tools as a traffic gap competitors do not fill for Indian exams |
| `8f9fbd0` | Embeddable calculators (`/embed/<slug>` and an "Embed this calculator" box) | Colleges, coaching sites and blogs can show a tool; the snippet carries a link back (backlinks and referral traffic) |
| `31ceaf9` | Tool practice buttons open the CMS question bank on the tool's subject | The funnel from free tools to question practice, where sign-ups and subscriptions happen |
| `5518817` | "Practise this calculation" on 15 tools | Fresh exam-style numericals checked by the tool's own formula; a reason to stay and return |
| `8f90857` | `/daily-question`: one official-key UPSC CMS question a day | A new indexable page daily and a daily habit, linked to the question bank |

**The 20 calculators:**

- **Labs:** Light's criteria, SAAG, Mentzer index, LDL (Friedewald), transferrin saturation.
- **Cardiac:** ankle–brachial index, shock index, HEART.
- **Ward and surgical scores:** NEWS2, Ranson, BISAP, Glasgow–Blatchford, ABCD², RCRI, pack-years.
- **PSM statistics:** herd immunity threshold, chi-square 2×2, confidence interval for a proportion, z-score.
- **Exam:** "Should I guess?" under CMS negative marking.

The PSM rates tool also gains the secondary attack rate.

**Rules kept:**

- Every formula cites its original paper and is tested against a worked example.
- No tool gives a dose or a treatment.
- The daily question uses only UPSC's official, verified keys and publishes no AI explanation.
- Embeds are noindex.
- Only `/embed/` may be framed; every other page keeps `X-Frame-Options: DENY`.

## 2. Checks

| Check | Result |
|---|---|
| Frontend unit tests | 629 passed |
| `tsc --noEmit`, ESLint on changed files | clean |
| Backend `questions` (incl. the daily question) | 756 tests OK |
| Backend `blog_engine.tests_editorial` (tool catalogue) | 24 OK |
| Backend `blog_engine` + `resources` (exam-mode correction) | 96 OK |

Not run on this machine: the full backend suite, `next build` and a browser check of the new pages (about 6 GB of
RAM). CI and a check of the deployed preview are the remaining verification.

## 3. Revenue and reach steps that need the owner

Ordered by expected value against effort. None is built, because each changes money, prices, e-mail or production
data.

1. **Exam-cycle pass.**
   - **What:** one price valid until UPSC CMS 2027 exam day.
   - **Evidence:** EaseToLearn already sells to 18-07-2027 (`competitors.md`).
   - **Needs:** a price, and a check of the 2027 date against UPSC's calendar. The calendar was not downloaded here;
     permission was asked.
2. **Referral credits** (opportunity #41).
   - **What:** AI tokens for inviting friends, with a cap and abuse checks.
   - **Needs:** the reward size, and changes in sign-up.
   - **Why not built:** it touches the token economy and the sign-up flow.
3. **Pay-per-mock** (#42). A low-commitment purchase for price-sensitive candidates. Needs a price.
4. **Job-alert and newsletter sending.**
   - **What:** the double opt-in list and the "jobs" topic exist.
   - **Needs:** an e-mail provider, a cost, and the owner's approval of every mass e-mail.
5. **Search Console.** Connect it, so the metrics panel can show real search numbers.
6. **The research's P1 pages:** the official-facts register, the exam-cycle timeline, the Pratibha Setu and ESIC IMO
   hub, and the DAF guide.
   - **Needs:** each must be written from UPSC and ESIC documents read first-hand, and those downloads need the
     owner's go-ahead.
7. **Institutional offer for colleges.**
   - **What:** embeds are the first step.
   - **Needs:** a plan and a price are owner decisions.

## 4. Next technical steps (no owner decision needed)

- **More "Practise this calculation" generators:** chi-square, Wilson interval, NEWS2 cases.
- **More embeds:** the diagrams library and the daily question.
- **A "Report an error" link on the daily question,** reusing tool feedback.
- **A crawl of the deployed preview,** after merge: `npm run seo:audit -- --base <preview> --sample 4`.
