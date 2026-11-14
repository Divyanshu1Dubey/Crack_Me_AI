# Competitive matrix: CrackCMS and its market (accessed 2026-11-14)

Prepared for the CrackCMS strategy report. Scope: Indian PG coaching brands, international clinical and learning
references, UPSC CMS preparation websites, and the government portals where doctors find jobs.

## How to read this file

- **[Sn]** is a source I opened on 2026-11-14; full URLs are in "Sources" at the end.
- **†** marks something seen only in search-result text: the page itself was not opened, or it blocked access.
- **(inference)** marks my reading of the evidence. The source does not state it.
- **not found** means I looked on the cited page and the item was not there.
- **blocked** means the site refused automated access (HTTP 402, 403 or a bot challenge).
- **[K]** is Google's public suggestion endpoint, fetched on 2026-11-14 (`client=firefox&hl=en&gl=in`). Suggestions
  appear localised to the requesting network: several were Gujarat city names.
- **[W]** is the WebSearch tool's result list. It is not Google's ranking.
- **Mobile.** No page was rendered in a browser. The keyless PageSpeed Insights API answered HTTP 429 (daily quota
  exhausted), so there are no Lighthouse or Chrome UX Report figures. "Mobile request" below is what a request with
  an Android Chrome user agent returned: HTTP status, HTML size, viewport tag, app-store links and script tags. Every
  site that answered had a `width=device-width` viewport tag, none blocked zoom, and none served AMP.
- Competitor text is summarised, never copied. R3 and R4 are `docs/strategy/CRACK_CMS_3_ROADMAP.md` and
  `CRACK_CMS_4_REPORT.md`.

## Key findings

1. **No large PG brand sells a current UPSC CMS product.**
   - Marrow's App Store listing covers NEET PG, NeXT and NEET SS [S2].
   - PrepLadder's homepage and plan page do not mention CMS [S3][S4]. The only CMS product page found is a 2017
     "UPSC CMS Pro Pack" article [S5].
   - DAMS (eMedicoz) [S8] and Cerebellum [S9] target NEET PG, INI-CET and FMGE; DAMS also covers nursing and
     residents. DBMCI/eGurukul [S13][S14] shows NEET PG and FMGE only.
   - Cerebellum gives CMS free recall posts only, which funnel to its NEET PG and FMGE plans [S11].
2. **CMS-specific sellers are cheap to mid-priced:**
   - Toppers Exam: ₹121–₹801 [S36].
   - Prepp: ₹349 a year for all exams [S37].
   - Testbook: ₹599 for 90 days after a ₹1 trial [S38].
   - Oncourse: ₹2,499–₹7,499 a year [S34].
   - EaseToLearn: ₹3,571–₹7,358, valid until 18-07-2027 [S35].
   - CrackCMS (₹129 / ₹449 / ₹1,999, R3) sits inside this band. NEET PG packs from the big brands cost ₹11,899–₹54,900
     [S2][S4].
3. **Third-party CMS fact pages contradict themselves and rarely link to UPSC.**
   - CollegeDekho shows conflicting cut-off figures with no official link [S39].
   - Testbook gives two different Category I vacancy counts and two Paper I timings [S38].
   - Prepp's meta description still names old years [S37].
   - PrepLadder's CMS article links no UPSC source [S5].
   - The search summaries I got still said the CMS 2026 interview schedule was not out [W12]. UPSC's notice of
     25.09.2026 says interviews start on 12.10.2026 [S44].
4. **UPSC publishes the primary facts itself.**
   - 2027 calendar: CMS notification 03.03.2027, last date 23.03.2027, examination 18.07.2027 [S43].
   - CMS 2026: written result declared 01.09.2026; personality tests from 12.10.2026 [S44].
   - Category-wise cut-offs [S45]. The CMS 2025 cut-off, however, is an image-only PDF with no extractable text [S46].
     CrackCMS's cut-off data has 2022–2024 and an empty 2026, but no 2025 (`frontend/src/lib/cutoffData.ts`).
5. **A second hiring route from CMS exists and is barely explained.**
   - ESIC's 2026 IMO Grade-II drive took applications only from CMSE-2024 candidates listed on UPSC's Pratibha Setu
     portal: 225 posts, Level-10 pay, applications by post, closing 17.02.2026 [S52].
   - News items report an earlier 451 IMOs hired through the same portal [S63]†.
   - Autocomplete returns "pratibha setu upsc cms" and "esic imo through cms portal" [K]. CrackCMS has no page on
     Pratibha Setu (repo grep: 0 files).
6. **Recruitment portals publish unfiltered PDF lists and no alerts.**
   - None of the 11 portal pages I fetched showed RSS, e-mail or SMS alert features in their HTML [S42][S51][S53]–[S61].
   - RPSC's homepage alone links 201 PDFs [S58].
   - One Tamil Nadu MRB planner URL returned 404 while a differently encoded copy worked [S62] (link rot).
7. **Global references set the trust bar.**
   - MSD Manuals is free with no registration and no advertising, names its authors and uses independent peer
     reviewers [S18].
   - NHS shows "page last reviewed" and "next review due" dates with graded urgent-advice boxes [S31].
   - Cleveland Clinic shows "medically reviewed" with a date and lists references [S29].
   - None of the Indian CMS pages I opened showed a reviewer or a review date [S36]–[S39]. This is an inference: I
     did not check every page.
8. **Exam mode (input to the owner's open CBT-or-OMR decision).**
   - UPSC's only computer-based CMS page ("Demo Files") was last updated 27 Jun 2019 [S48].
   - PrepLadder's 2017 pack promised software like the real exam [S5].
   - Today's third-party pages are mixed. CollegeDekho calls the written stage a CBT [S39]. Toppers Exam's FAQ says CBT
     while its printed combos ship OMR sheets [S36]. Testbook says both "objective test" and "online examination"
     [S38].
   - Autocomplete returns "upsc cms exam pattern online or offline" [K].

## Quick matrix

| Competitor | Type | CMS product? | Free without account | Paid prices seen | Trial | Newsletter / alerts | Tools | Question bank (as stated) |
|---|---|---|---|---|---|---|---|---|
| Marrow | NEET PG / SS app | No: listing names NEET PG, NeXT, NEET SS [S2] | not observed (site blocked [S1]) | ₹15,999 (First Year, 12 mo) to ₹54,900 (NEET SS, 12 mo) [S2] | not found | not observed | not observed | not stated on listing [S2] |
| PrepLadder | NEET PG, FMGE, SS, residency | Not current: 2017 CMS pack article [S5] | study hub pages [S6] | PRO from ₹11,899; ELITE from ₹22,499 [S4] | not mentioned [S4] | "Subscribe Now" on the 2017 article [S5]; none on hub [S6] | none seen | 18,500+ MCQs [S4] |
| DAMS (eMedicoz) | PG, nursing, residents | No [S8] | website shows no text without JavaScript [S7] | in-app items ₹589–₹7,000 [S8] | not found | not observed | not observed | not stated |
| Cerebellum | NEET PG, INI-CET, FMGE | Free CMS recall posts only [S11] | recall posts free [S11] | Hyperrevision ₹7,999–₹26,996 (page inconsistent) [S10] | none [S10] | footer newsletter form [S9] | none | "Q-Bank" in plans; size not stated [S10] |
| eGurukul / DBMCI One | NEET PG, FMGE | No [S13] | eGurukul site shows only a title [S12] | Essential ₹7,999 (3 mo) to ₹22,999 (24 mo) [S13] | not found | not observed | none | Live plans bundle Marrow's QBank [S14] |
| Medscape | global clinical reference | n/a | calculator directory readable [S16]; main site blocked [S15] | not found | n/a | account menu has "Newsletters & Alerts" [S16] | 486 calculators [S16] | n/a |
| MSD Manuals | global reference | n/a | everything free, no registration [S18] | free [S18] | n/a | none mentioned [S17] | calculators, lab values, quizzes, videos [S17] | quizzes [S17] |
| BMJ Best Practice | point-of-care decision support | n/a | some topics free to try [S20] | Student £93/yr (Essential) to Physician £324/yr (Complete) [S21] | free trial, length not stated [S20] | podcast and updates [S20] | calculators, algorithms, 400+ patient leaflets [S20] | n/a |
| BMJ OnExamination | UK exam question banks | No Indian exam [S22] | no | per exam, e.g. £11.99 (Finals, 3 mo) to £139.99 [S22] | none mentioned | mailing-list form; daily question at a chosen time [S22] | n/a | ~40 courses [S22] |
| AMBOSS | US exams and library | No [S23] | no | $19.99/mo; $448 bundle; $1,199 Student Life [S23] | 5 days [S23] | not observed | checklists, calculators, dosing [S23] | 13,900+ (student pages) [S23] |
| Osmosis | video learning | none seen (site blocked) [S24] | blocked | † DO plan $49/mo, $249/yr, $399/2 yr [S26] | free trial that converts to paid [S25] | not observed | not observed | not observed |
| Mayo Clinic | consumer health | n/a | blocked [S27] | n/a | n/a | † several free e-newsletters [S28] | not observed | n/a |
| Cleveland Clinic | consumer health | n/a | articles free [S29] | n/a | n/a | Health Essentials sign-up [S29] | none seen | n/a |
| NHS website | public health information | n/a | free, no account [S30] | n/a | n/a | none [S30] | none seen | n/a |
| Oncourse AI | multi-exam AI prep | Yes [S32] | "20,000+" CMS MCQs without an account (claim) [S32] | Pro ₹2,499/yr; Max ₹7,499/yr or ₹1,199/mo [S34] | 7 days [S34] | not observed | AI study tools [S32] | "20,000+" (claim) [S32] |
| EaseToLearn | CMS test prep | Yes [S35] | not observed | PRO ₹3,571; ACE ₹7,358 [S35] | none mentioned | not observed | AI assistant (ACE) [S35] | mocks capped at 6/day, 20/month [S35] |
| Toppers Exam | CMS mocks | Yes [S36] | two free full mocks [S36] | ₹121–₹801 [S36] | free mocks | not observed | none | 1,000 / 2,000-question packs [S36] |
| Prepp | exam information and tests | PYQ PDFs [S37] | PYQ PDFs (download rules not checked) [S37] | ₹349 a year, all exams [S37] | not observed | not observed | none | n/a |
| Testbook | exam information and tests | UPSC test series links [S38] | information free; PDFs need login [S38] | ₹1 two-day trial, then ₹599 / 90 days [S38] | ₹1 trial [S38] | not observed | rank predictor link in menu [S38] | n/a |
| CollegeDekho | exam information and lead capture | No | information free [S39] | n/a | n/a | "Set Alert", callback, counselling forms [S39] | none | n/a |

Government portals are profiled separately below.

## Detailed profiles

### Indian PG coaching brands

**Marrow**
- **Positioning:** an evidence-based platform for NEET PG / NeXT with videos, a question bank and tests; NEET SS plans
  are sold too [S2]. Seller: Neuroglia Health Private Limited; copyright line Daily Rounds Inc. Rated 4.7 from 36k
  ratings; version 12.4.1 dated "3 Nov" [S2].
- **Content and structure:** website blocked (HTTP 403 to WebFetch and curl) [S1]; not observed.
- **Tools and question bank:** not stated on the listing [S2]. DBMCI's live plans bundle Marrow's QBank and test series
  [S14], so Marrow also sells content to another coaching brand.
- **Pricing (App Store in-app purchases, set by the seller):**
  - First Year Plan: ₹15,999 for 12 months; ₹12,999 for 6 months.
  - Plan C: ₹44,900 for 12 months.
  - NEET SS Medicine, OBGYN, Surgery, Paediatrics: ₹54,900 each for 12 months.
  - PGCDM: ₹54,900 for 12 months.
  - CPC-POCUS: ₹48,500 for 6 months.
  - Case Discussions: ₹1,999 [S2].
- **Conversion, newsletter, internal links:** not observed (site blocked).
- **Mobile:** the mobile request also got HTTP 403. App-first (inference from the store presence).
- **Gap:** no CMS plan. CMS-only candidates either pay NEET PG prices or look elsewhere (inference).

**PrepLadder**
- **Positioning:** NEET PG courses with videos, a question bank, notes and tests. Category tabs are Medical PG, FMGE,
  Super Speciality, Residency and MBBS 1st Prof. UPSC CMS is not mentioned [S3].
- **Content and structure:** the study hub links 19 subject cards, a five-link exam guide (pattern, syllabus,
  eligibility, strategy, past papers) and faculty profiles. It lists no articles itself, and the blog sits elsewhere
  [S6].
- **CMS content:** the 2017 article "Your ticket to UPSC CMS success" sold a CMS Pro Pack: 15 mocks, 5 solved papers
  and software like the real exam. It is dated 21 Mar 2017, has no named author and links no UPSC source [S5].
- **Question bank and pricing:**
  - PRO from ₹11,899 (struck-through ₹21,000): 18,500+ MCQs and 21 mocks.
  - ELITE from ₹22,499 (struck-through ₹45,000): adds videos, notes and 300+ tests.
  - Custom and Super ELITE plans have no price shown. No validity periods are stated [S4].
- **Conversion:** sign-up / login and a phone-number field for an app download link [S3]. KYC is required immediately
  after purchase [S4]. No free trial is mentioned [S4].
- **Newsletter:** a "Subscribe Now" form on the 2017 article [S5]; none on the hub [S6].
- **Internal links:** articles link only to PrepLadder pages (courses, plans, app, FAQs) [S5].
- **Mobile request:** 200, 47 KB HTML, zoom allowed up to 5×, 1 app-store link.
- **Gap:** CMS is a 2017 page with old claims. Nothing current serves CMS-only candidates.

**DAMS (Delhi Academy of Medical Sciences, eMedicoz app)**
- **Positioning:** live classes for PG medical exams: NEET PG, INI-CET, FMGE, NEET MDS, NORCET and nursing, plus
  courses for residents and super-speciality entrance. UPSC CMS is not mentioned [S8]. Rated 3.6 from 6.5k ratings
  [S8].
- **Content and structure:** the homepage and `/courses` return a JavaScript shell titled for NEET PG, FMGE and USMLE,
  with no visible text [S7]. Not observed.
- **Pricing (App Store in-app purchases):** examples include DAMS DVT targeting NEET PG 2023 at ₹6,499, the DAMS Video
  Library at ₹7,000 and an ECG basics course at ₹589 [S8]. Plan prices on the website: not found (client-rendered)
  [S7].
- **Conversion, newsletter, internal links:** not observed.
- **Mobile request:** 200, a 10 KB HTML shell with 5 scripts.
- **Gap:** no CMS product. The website gives search engines little to index (inference from [S7]).

**Cerebellum Academy**
- **Positioning:** NEET PG, INI-CET and FMGE courses, emphasising course completion [S9].
- **Content and structure:** navigation covers teachers, offline courses, plans, premium notes, schedules, results and
  blogs. Products include Hyperrevision, Mission plans, Exam & Discussion + QBank, flashcards and MBBS professional
  packs [S9].
- **CMS content:** a free July-2025 CMS recall post with 40 recalled OBG MCQs. Answers are bolded but there are no
  written explanations, and the post links to NEET PG and FMGE products rather than other CMS posts [S11].
- **Pricing:**
  - The comparison table starts at ₹18,997, ₹26,996 and ₹33,999 a year.
  - Hyperrevision with printed notes runs ₹13,496 (3 mo) to ₹26,996 (1 yr); without notes, ₹8,996 to ₹17,846.
  - The FAQ gives a different set: ₹7,999 to ₹11,999.
  - The page itself is inconsistent [S10].
- **Conversion:** login to dashboard, plans page and a promo-code page; no free trial [S9][S10].
- **Newsletter:** e-mail form in the footer [S9].
- **Mobile request:** 200, 484 KB HTML, 76 scripts, 4 app links.
- **Gap:** CMS recall content attracts CMS readers but sells them nothing CMS-specific (inference).

**eGurukul (DBMCI) / DBMCI One**
- **Positioning:** the eGurukul site returns only a title naming it a medical PG coaching platform; the content is
  client-rendered [S12].
- **Products:**
  - Live 360°: live classes for 19 subjects, Marrow QBank and test series, workbooks.
  - Live T&D: live test-and-discussion sessions with Marrow QBank.
  - Essential: recorded lectures and digital notes [S14].
- **Pricing (Essential, recorded):** ₹7,999 (3 mo), ₹12,999 (6 mo), ₹15,999 (12 mo), ₹20,999 (18 mo), ₹22,999
  (24 mo), each beside a higher second figure [S13]. NEET PG only; no CMS [S13].
- **Conversion:** plan cards with a coupon field [S13].
- **Newsletter:** not observed.
- **Mobile request:** eGurukul 25 KB shell; DBMCI plans 83 KB with 2 app links.
- **Gap:** no CMS offer; the content is invisible without JavaScript (inference).

### International clinical references and learning platforms

**Medscape**
- **Positioning and access:** `www.medscape.com` is blocked (HTTP 402 to WebFetch, a challenge page to curl) [S15].
- **Calculators:**
  - The directory has 486 unique calculators in 33 specialty sections and 161 subsections.
  - It can be sorted by category or alphabetically.
  - The same calculator is listed under several specialties: 1,432 links in all.
  - Examples include CKD-EPI 2021, CHA₂DS₂-VASc, HAS-BLED, CURB-65, Bishop, APGAR, Alvarado, qSOFA, Centor, Parkland
    and due date by LMP or ultrasound [S16].
- **Account and ads:** the header offers Register / Log In and an account menu with "Newsletters & Alerts". The page
  carries ad units [S16].
- **Editions:** English, Deutsch, Español, Français, Português and UK. There is no India edition [S16].
- **Mobile request:** 200, 390 KB HTML, 50 scripts.
- **Gap:** global coverage, no Indian context (no India edition) and no link to Indian exam questions (inference).

**MSD Manuals (Professional)**
- **Positioning:** professional and consumer editions of a long-running medical reference [S17][S18].
- **Model:**
  - Free in digital form, no registration, no personal data collected [S18].
  - No advertising [S18].
  - Over 300 named authors and independent peer reviewers [S18].
  - Translations are kept current [S18].
- **Structure:** Medical Topics, Zoonotic Diseases, Resources, Drug Info, Commentary, Procedures, Quizzes, About [S17].
- **Tools:** clinical calculators, normal lab values, procedure videos, quizzes and a daily clinical pearl [S17]. The
  calculator page is client-rendered and showed "(0)" to the fetcher [S19].
- **Newsletter:** none mentioned [S17].
- **Mobile request:** 200, 212 KB HTML, zoom allowed to 5×, 4 app links.
- **Gap:** an excellent free reference with no exam layer and no Indian programme content (inference).

**BMJ Best Practice**
- **Positioning:** point-of-care decision support for juniors, generalists and students [S20].
- **Content:** step-by-step topics, treatment algorithms, calculators, procedure videos, 400+ patient leaflets, CME/CPD
  tracking, a comorbidities tool and an offline app [S20].
- **Access:** institutional (OpenAthens), personal subscription or access code. A free trial is offered but its length
  is not stated [S20].
- **Prices (GBP, annual unless stated):**

  | Group | Essential | Complete | Complete, monthly |
  |---|---|---|---|
  | Student | £93 | £117 | £25 |
  | Physician in training | £144 | £187 | £29 |
  | Physician | £250 | £324 | £29 |

  Annual plans renew automatically. No India price is shown [S21].
- **Mobile request:** 200, 134 KB HTML, 59 scripts.
- **Gap:** no India pricing and no Indian exam content.

**BMJ OnExamination**
- **Positioning:** exam revision for about 40 mostly UK exams (MRCP, MRCGP, MRCS, PLAB, finals and others); no Indian
  exams [S22].
- **Features:**
  - Highest-impact questions ranked by tutors and peers.
  - A personalised daily question sent at a time the user chooses.
  - Offline app.
  - Pass-likelihood feedback and peer comparison [S22].
- **Prices:** per exam, e.g. MRCP Part 1 £73.99, Medical Student Finals £11.99 for 3 months, EECC £139.99 [S22].
  Institutions buy through a purchasing page or vouchers [S22].
- **Newsletter:** a mailing-list form asks for name, e-mail, grade and specialty [S22].
- **Mobile request:** 200, 207 KB HTML, 2 app links.
- **Gap:** proves that per-exam pricing and a "daily question at your chosen time" retain users. No Indian equivalent
  was seen (inference).

**AMBOSS**
- **Positioning:** library plus question bank for US exams and clinicians; no NEET PG or CMS [S23].
- **Library and bank:** 1,400+ articles. Membership includes 50 questions a month; the full bank is 13,900+ on the
  student pages [S23].
- **Prices (USD):**
  - Students: $19.99 a month; $12.50 a month billed yearly; yearly + question-bank bundle $448; Student Life $1,199.
  - Clinicians: $29.99 a month or $21.58 a month billed yearly.
  - 5-day free trial; 30-day money-back guarantee [S23].
- **AI and integrations:** AI features, plus ChatGPT, Chrome and Anki integrations [S23].
- **Mobile request:** 200, 118 KB HTML.
- **Gap:** shows the integration route (Anki, browser, chat assistant) that no Indian CMS product offers (inference).

**Osmosis (Elsevier)**
- **Access:** every osmosis.org URL tried was blocked (HTTP 403 challenge) [S24].
- **Support page:** subscriptions renew automatically; the trial covers videos, questions, flashcards and study
  schedules and then converts to paid; refunds within 7 days for plans of a year or more; prices are on
  osmosis.org/plans; no India note [S25].
- **Prices:** † the DO plan page shows $49 a month, $249 a year and $399 for two years [S26].
- **Mobile:** not observed.
- **Gap:** USD pricing and no Indian exams (inference).

**Mayo Clinic**
- **Access:** blocked (HTTP 403) to WebFetch and curl [S27].
- **Search-result text only:** † the site map lists free e-newsletters, and separate sign-up pages exist for consumers
  and for medical professionals [S28]. The professional sign-up page returned HTTP 500 to the fetcher [S28].
- **Not observed:** information architecture, conversion and mobile behaviour.
- **Gap:** consumer focus; out of CrackCMS's lane apart from setting trust expectations.

**Cleveland Clinic (Health Library)**
- **Page pattern (asthma example):** what it is, symptoms and causes, diagnosis and tests, management and treatment,
  outlook. It shows "Medically Reviewed" with a last-updated date of 06/18/2025 and no named reviewer, and lists three
  references [S29].
- **Conversion:** repeated "care at Cleveland Clinic" blocks with an appointment form and phone number [S29].
- **Newsletter:** Health Essentials sign-up in several places [S29].
- **Advertising:** a notice explains that ads support the non-profit and that it endorses no outside products [S29].
- **Internal links:** dense links to related conditions and tests (asthma types, COPD, spirometry, inhalers) [S29].
- **Mobile request:** 200, 339 KB HTML, 67 scripts.
- **Gap:** the patient-facing model (review date, references, related-condition links) is a pattern CrackCMS can adopt
  for learners.

**NHS website**
- **Structure:** Conditions A–Z with letter jumps and cross-reference entries that point to the main page. Search is
  site-wide. No account or newsletter [S30].
- **Condition page (asthma):**
  - One long page: symptoms, attacks, diagnosis, treatment, self-help, pregnancy, causes, support [S31].
  - "Page last reviewed: 07 April 2025; next review due: 07 April 2028" [S31].
  - Graded advice boxes: non-urgent, urgent, immediate action [S31].
  - Links to the medicines A–Z and to lifestyle pages [S31].
- **Mobile request:** 200, 54 KB HTML, 14 scripts: the lightest page measured.
- **Gap:** shows how cheaply trust can be signalled (review dates). Not a competitor for exam users.

### UPSC CMS preparation websites

**Oncourse AI (getoncourse.ai)**
- **Positioning:** AI exam prep across USMLE, UKMLA, NEET PG, INI-CET, FMGE, UPSC CMS and non-medical exams (LSAT,
  CPA, CFA) [S32][S34].
- **CMS question bank:**
  - The page claims 20,000+ applied MCQs with explanations and no account needed [S32].
  - It describes the exam as recruiting for Central Health Services, Railways, NDMC and DANICS posts [S32].
    DANICS is normally a civil-services cadre, so this looks like an error on Oncourse's page (inference; worth
    checking against the notice).
  - It carries FAQ structured data [S32].
- **Year pages:** they render "0 curated questions" in the server HTML and say they are not the complete official
  paper [S33].
- **AI tools:** study mate, case practice, concept games and image recognition drills [S32].
- **Pricing:** Pro ₹2,499 a year; Max ₹7,499 a year or ₹1,199 a month. Both have a 7-day trial and differ only in AI
  allowance. Shown with the USMLE course selected by default [S34].
- **Internal links:** mega-menu of 19 subjects and other exams; breadcrumbs on year pages [S32][S33].
- **Mobile request:** 200, 346 KB HTML.
- **Gap:**
  - CMS is one exam among many.
  - No official-key status was visible [S32][S33].
  - The year pages looked empty to a crawler: "0 questions" in the server HTML [S33].

**EaseToLearn**
- **Plans:**
  - ACE: ₹7,358 (struck-through ₹10,302). Adds an AI assistant, teacher support and unlimited practice sessions.
  - PRO: ₹3,571 (struck-through ₹5,000). Mocks up to 6 a day and 20 a month, recorded videos, all-India rank
    comparison.
  - Both are valid until 18-07-2027, the CMS 2027 exam date [S35][S43].
- **Conversion:** "Enroll Now"; no free trial mentioned [S35].
- **Mobile request:** 200, 74 KB HTML.
- **Gap:** pricing is tied to the exam cycle (validity until exam day), which supports R4 #3. Nothing visible about
  official keys (inference).

**Toppers Exam**
- **Free:** two free full mocks (Paper I and II, 120 questions, 120 minutes, 250 marks each) [S36].
- **Paid:**
  - Online series: ₹121 (10 papers) or ₹151 (20 papers).
  - Question packs: ₹101–₹151.
  - Printed or PDF sets: ₹61–₹560.
  - Combos: ₹201–₹801 [S36].
- **Exam-mode claims:** mixed. The FAQ mentions CBT, while the printed combos ship an OMR sheet; negative marking is not
  mentioned [S36].
- **Internal links:** quick links to papers, mock, notes, vacancy and syllabus [S36].
- **Mobile request:** 200, 199 KB HTML.
- **Gap:** low price but thin explanations, and no visible source for the keys (inference).

**Prepp (prepp.in)**
- **Structure:** a tabbed CMS hub (Overview, Answer Key, Previous Year Papers, Question Paper 2026, subject papers,
  Eligibility, Syllabus, Pattern, Application, Cutoff, Mock Tests, Admit Card, News) [S37].
- **Content:** 2026 Paper I and II with answer-key PDFs dated Aug 02, 2026. The meta description still says 2019–2014
  [S37].
- **Price:** ₹349 a year for all exams [S37].
- **Mobile request:** 200, 854 KB HTML. WebFetch was refused (403) but curl worked.
- **Gap:** PDFs rather than interactive or explained questions; heavy pages (inference).

**Testbook**
- **Structure:** a CMS hub with subpages under `/upsc-cms/` (eligibility, syllabus and pattern, result, admit card,
  previous papers, answer key, salary and job profile). Sibling exams use `/upsc-*` [S38].
- **Conversion:**
  - Super Pass Live: ₹1 for a 2-day trial, then ₹599 for 90 days, recurring [S38].
  - PDF downloads redirect to login [S38].
  - "Report an error" form [S38].
- **Accuracy:** the page contradicts itself on Category I vacancies (854 vs 864), Paper I timing and the notification
  date [S38]. Its meta description says the official answer key came out on 5 Aug 2026; not verified against UPSC.
- **Mobile request:** 200, 1,323 KB HTML: the heaviest page measured.
- **Gap:** volume over accuracy. A sourced, consistent fact page beats it on trust (inference).

**CollegeDekho**
- **Structure:** tabs (Overview, Dates, Eligibility, Application, Pattern, Syllabus, Books, How to Prepare, Mock Test)
  and dropdowns for PYQs 2021–2024 and cut-offs 2022–2024 [S39].
- **Accuracy:**
  - The page is titled for 2025 but has no 2025 figures.
  - Its two unlabelled tables conflict with its own FAQ.
  - No official PDF is linked [S39].
- **Conversion:** "Set Alert", "Request a callback" and counselling forms asking for name, mobile and e-mail [S39].
- **Mobile request:** 200, 133 KB HTML.
- **Gap:** lead capture first, data second.

**Physics Wallah (pw.live)**
- **CMS pages:** information articles under `/neet-pg/exams/` covering notification, eligibility and results [S40].
- **ESIC IMO 2026 article:** summarises 225 posts, selection from the CMSE-2024 list and offline application, and links
  the official ESIC PDF [S41].
- **Gap:** news-style pages with no practice layer.

### Government recruitment portals

**UPSC (upsc.gov.in)**
- **Structure:**
  - The Examination menu has Calendar, Active, Forthcoming, Previous Question Papers, Cut-off Marks, Answer Keys,
    Marks Information, Marks of Recommended Candidates, Specimen QCAB, Revised Syllabus, Representation on Question
    Papers and Demo Files [S42].
  - A "What's New" feed links PDFs; on 2026-11-14 it included the CMS 2026 interview schedule [S42].
- **Facts:**
  - 2027 calendar (as on 20.05.2026): CMS notification 03.03.2027, last date 23.03.2027, examination 18.07.2027, one
    day [S43].
  - CMS 2026 interview notice (25.09.2026, 61 pages): written result 01.09.2026; interviews from 12.10.2026;
    train-fare reimbursement rules [S44].
  - The cut-off page lists CMS 2025 and CMS 2024 [S45]. The 2025 PDF is a scanned image with no text [S46]. The 2024
    PDF has text: two categories, PwBD rows, a reserve list of 128, and tie-break rules (older candidate first, then
    earlier internship completion) [S47].
  - The CBT demo page was last updated 27 Jun 2019 [S48].
  - The first page of the previous-papers listing had no CMS row (Civil Services medical optional papers only); the
    listing could not be filtered by URL [S49].
- **Applying:** at upsconline.nic.in, behind a login [S50].
- **Alerts:** none seen in the HTML [S42].
- **Mobile request:** 200, 104 KB HTML.
- **Gap:**
  - Authoritative but document-centric: no topic pages, no alerts, an image-only PDF.
  - Third parties restate it inaccurately (see Key findings 3).

**ESIC (esic.gov.in/recruitments)**
- **Structure:** one list of PDF notices from many hospitals. It mixes super-speciality faculty adverts, senior-resident
  walk-ins, junior-resident results and staff for research projects. There is a vacancy dashboard but no filters or
  alerts were seen [S51].
- **IMO Grade-II 2026 [S52]:**
  - Applicants had to be CMSE-2024 candidates on UPSC's Pratibha Setu list.
  - 225 posts; Level-10 pay (₹56,100–1,77,500) plus NPA; upper age limit 35.
  - Postal application only; closing 17.02.2026.
- **Mobile request:** 200, 83 KB HTML.
- **Gap:** CMS candidates rarely know this route (inference from [K] demand and the absence of CrackCMS coverage).

**National Health Mission (nhm.gov.in and state NHMs)**
- **National portal:** no recruitment link among the homepage links checked; the only MO item was a training-module
  PDF [S53]. Recruitment happens on state NHM sites (inference supported by [S54][S55]).
- **NHM Madhya Pradesh:** a Vacancy page, plus an HRMIS link for bonded PG doctors (gynaecology, paediatrics,
  anaesthesiology) to apply for designated FRUs [S54].
- **NHM Uttar Pradesh:** a district walk-in process notice for MBBS doctors (PDF) [S55].
- **Gap:** contractual MO hiring is scattered across 36 state and UT portals and walk-in PDFs (inference). The
  aggregators that rank carry closed listings [W7].

**State PSCs and medical recruitment boards**
- **MPPSC:** an advertisements list of PDFs. No MO advert was on the homepage on the fetch date [S56].
- **UPPSC:** notifications are rendered client-side; the raw HTML shows untranslated template keys [S57].
- **RPSC:** 201 PDF links on the homepage, plus a computer-based recruitment test and one-time-registration links [S58].
- **BPSC:** notices, including Assistant Professor posts in state medical colleges [S59].
- **HPSC:** "Recruitment" leads to instructions and an Advertisement/Corrigendum page [S60].
- **Tamil Nadu MRB:** a dedicated medical recruitment board [S61]. Its 2026 planner (updated 02.07.2026) lists [S62]:
  - Assistant Surgeon (General): 1,100 posts, provisional selection list published 11.03.2026.
  - Assistant Surgeon (General) with speciality qualifications: 299 posts, provisional selection list 05.03.2026.
  - A special qualifying examination: 127 posts.
- **Mobile requests:** MPPSC, RPSC and MRB answered 200 with 51–225 KB of HTML. UPPSC, BPSC and HPSC were fetched
  only with a desktop user agent.
- **Gap:**
  - Large state MO intakes, published as PDFs with no cross-state view.
  - Autocomplete shows exam-date, syllabus, salary and past-paper queries for MPPSC, UPPSC, RPSC, BPSC, HPSC, KPSC
    and MRB [K].

## Prices side by side (as displayed on 2026-11-14)

| Provider | Product | Price | Source |
|---|---|---|---|
| Toppers Exam | CMS online mock series | ₹121 (10 papers) / ₹151 (20 papers); combos ₹201–₹801 | [S36] |
| Prepp | test series, all exams | ₹349 a year | [S37] |
| Testbook | Super Pass Live | ₹1 two-day trial, then ₹599 for 90 days | [S38] |
| CrackCMS | subscriptions | ₹129 (1 mo), ₹449 (3 mo), ₹1,999 (1 yr) | R3 (`backend/accounts/models.py`) |
| Oncourse AI | Pro / Max | ₹2,499 a year / ₹7,499 a year or ₹1,199 a month | [S34] |
| EaseToLearn | PRO / ACE (UPSC CMS) | ₹3,571 / ₹7,358, valid until 18-07-2027 | [S35] |
| DBMCI One | Essential (NEET PG) | ₹7,999 (3 mo) to ₹22,999 (24 mo) | [S13] |
| Cerebellum | Hyperrevision (NEET PG / INI-CET) | ₹7,999 to ₹26,996 (page inconsistent) | [S10] |
| PrepLadder | PRO / ELITE (NEET PG) | from ₹11,899 / from ₹22,499 | [S4] |
| Marrow | First Year / NEET SS | ₹15,999 / ₹54,900 (12 months) | [S2] |
| BMJ Best Practice | Student Essential / Complete | £93 / £117 a year | [S21] |
| BMJ OnExamination | per exam | £11.99 (Finals, 3 mo) to £139.99 | [S22] |
| AMBOSS | Student monthly | $19.99 a month | [S23] |
| Osmosis | DO plan | † $49 a month, $249 a year | [S26] |
| MSD Manuals | everything | free | [S18] |

## Gaps CrackCMS can exploit

| Gap | Evidence | Who is underserved | Suggested CrackCMS response |
|---|---|---|---|
| No big brand sells a current CMS course | Marrow NEET PG/SS only [S2]; PrepLadder CMS page from 2017 [S5]; DAMS, Cerebellum, DBMCI list no CMS product [S8][S9][S13] | CMS-only aspirants (graduates, interns) | Stay CMS-first and say so plainly, with verifiable claims only (R3 notes the CCPA coaching-advertising guidelines). |
| CMS fact pages on third-party sites conflict and do not cite UPSC | CollegeDekho [S39], Testbook [S38], Prepp meta [S37], PrepLadder [S5]; search summaries lagging UPSC [W12] vs [S44] | First-time applicants checking dates and rules | A "UPSC CMS official facts" page: each date and number links to the UPSC PDF, with a "last checked" date and a change log. |
| CMS 2025 cut-off is image-only, and CrackCMS has no 2025 cut-off | [S46]; `frontend/src/lib/cutoffData.ts` (2022–2024, empty 2026) | CMS 2027 planners; screen-reader users | Add 2025 as a hand-checked text table linking UPSC's PDF; keep the 2024 tie-break and reserve-list notes [S47]. |
| Pratibha Setu / ESIC IMO route unexplained | ESIC notice [S52]; † 451 IMOs earlier [S63]; autocomplete "pratibha setu upsc cms", "esic imo through cms portal" [K]; 0 CrackCMS files | Non-recommended CMS candidates | Explainer page plus a listing whenever an employer recruits from the Pratibha Setu list (verified sources only). |
| Interview season is now (from 12.10.2026) and guidance is old | [S44]; † a PrepLadder personality-test tips page dated May 27, 2017 in the result list [W8]; autocomplete "dress code", "location", "interview questions", "daf filling" [K] | CMS 2026 interviewees | DAF and personality-test hub now, using the notice's facts; no claims about panels. |
| 2027 dates are public but missing on CrackCMS | UPSC calendar [S43]; repo has no 18.07.2027 date (grep) | CMS 2027 aspirants | A CMS 2027 page with countdown, a notification reminder for 03.03.2027, and "tentative" labels until the notice. |
| Recruitment portals: PDF lists, no filters, no alerts | [S42][S51]–[S62]; RPSC 201 PDFs [S58]; MRB link rot [S62] | Doctors seeking MO / SR jobs across states | Structured, verified openings (shipped in 4.0) plus alerts (R4 #23); extract fields from notices with human checks. |
| State MO intakes are large but fragmented | MRB planner: 1,100 + 299 Assistant Surgeon posts [S62]; autocomplete for 7 state commissions [K] | State-exam aspirants (TN, MP, UP, RJ, BR, HR, KA) | State MO pages in the order of demand seen in autocomplete (R4 #13). |
| Free CMS practice elsewhere is generous | Oncourse "20,000+" without an account [S32]; Toppers 2 free full mocks [S36]; CrackCMS free tier 20 questions (R3) | Price-sensitive aspirants | A wider free set of official-key PYQs (R4 #1) and one free full mock per paper. |
| Trust signals rare on Indian CMS pages | MSD [S18], NHS review dates [S31], Cleveland review date and references [S29] vs [S36]–[S39] | All readers | Show "last reviewed / next review due" and sources on fact pages and articles (the 4.0 workflow already records reviews). |
| Global calculators lack Indian context | Medscape has no India edition [S16]; [W4] results for Asian-Indian BMI were papers and news, not tools | Indian students and doctors | Keep Indian defaults (Asian-Indian BMI, Indian units) and link every tool to its PYQs. |
| Exam-mode confusion across the web | UPSC CBT page dated 2019 [S48]; mixed third-party claims [S36][S38][S39]; autocomplete "online or offline" [K] | 2027 candidates | After the owner confirms the mode from the notice, publish one sourced exam-day page and fix the site's 21 files together (R4 §2). |
| Daily-habit features exist abroad, not in Indian CMS products seen | OnExamination daily question at a chosen time [S22]; MSD clinical pearl [S17] | Self-studiers | Daily question by e-mail or push at a chosen time (R4 #8 / #41), once sending is approved. |
| Big-brand NEET PG pricing excludes CMS-only buyers | ₹11,899–₹54,900 [S2][S4] vs ₹121–₹7,499 CMS offers [S34]–[S38] | CMS-only aspirants | Keep CMS pricing low; test an exam-cycle pass valid to 18.07.2027 (R4 #3). EaseToLearn already sells to that date [S35]. |

## Access notes

| Target | Result |
|---|---|
| marrow.com (home, `/plans`) | HTTP 403 to WebFetch and curl; used the App Store listing [S2] |
| medscape.com | HTTP 402 to WebFetch, challenge page to curl; the calculator directory on reference.medscape.com worked with curl only (WebFetch 402) |
| osmosis.org (home, pricing, `/plans/md`) | HTTP 403 challenge; used Elsevier's support page [S25] and search text † [S26] |
| mayoclinic.org | HTTP 403; search text only † [S28]; the newsletter link returned HTTP 500 |
| prepp.in | WebFetch 403; curl worked [S37] |
| damsdelhi.com, egurukulapp.com | JavaScript shells (titles only); used the App Store and DBMCI pages |
| msdmanuals.com calculators | client-rendered; the fetcher saw "(0)" calculators [S19] |
| apps.apple.com | curl and the first WebFetch attempt got HTTP 429; later WebFetch requests worked |
| reddit.com | blocked to scripted search (HTTP 403) and refused by the WebSearch tool; no Reddit evidence used |
| PageSpeed Insights API | HTTP 429 (keyless daily quota exhausted); no Lighthouse or CrUX data |
| upsc.gov.in | reachable with curl today (earlier sessions found it blocked); PDFs parsed locally; listing pagination ignored `?page=` |
| esic.gov.in | listing pagination ignored `?page=`; the IMO PDF was opened directly from the PW link [S41][S52] |
| CMS 2025 cut-off PDF | image-only, no text to extract (no OCR used) [S46] |
| MRB planner | one URL variant 404; the space-encoded URL worked [S62] |
| NCBI, PubMed, NICE | not attempted (reported blocked earlier the same day) |

## Sources (all accessed 2026-11-14)

- [S1] https://www.marrow.com/ (blocked, HTTP 403)
- [S2] https://apps.apple.com/in/app/marrow-for-neet-pg-next/id1226886654
- [S3] https://www.prepladder.com/
- [S4] https://www.prepladder.com/courses/medical-pg/plan
- [S5] https://www.prepladder.com/neet-pg-study-material/preparation-strategy/your-ticket-to-upsc-cms-success
- [S6] https://www.prepladder.com/neet-pg-study-material
- [S7] https://www.damsdelhi.com/ and https://www.damsdelhi.com/courses
- [S8] https://apps.apple.com/in/app/emedicoz/id1263112084
- [S9] https://www.cerebellumacademy.com/
- [S10] https://www.cerebellumacademy.com/20th-course/
- [S11] https://www.cerebellumacademy.com/upsc-july-2025-recall-obstetrics-gynaecology-detailed-discussion-with-dr-raina-chawla/
- [S12] https://egurukulapp.com/
- [S13] https://dbmci.one/plans
- [S14] https://help.dbmci.one/support/solutions/articles/1060000088463-what-are-the-plans-offered-for-both-neet-pg-and-fmge-courses-
- [S15] https://www.medscape.com/ (blocked)
- [S16] https://reference.medscape.com/guide/medical-calculators
- [S17] https://www.msdmanuals.com/professional
- [S18] https://www.msdmanuals.com/en-sg/professional/resourcespages/about-the-msd-manuals
- [S19] https://www.msdmanuals.com/professional/pages-with-widgets/clinical-calculators
- [S20] https://bestpractice.bmj.com/info/
- [S21] https://bestpractice.bmj.com/info/subscribe/
- [S22] https://www.onexamination.com/
- [S23] https://www.amboss.com/us/pricing
- [S24] https://www.osmosis.org/, https://www.osmosis.org/pricing, https://osmosis.org/plans/md (blocked)
- [S25] https://www.elsevier.support/osmosis/answer/pricing
- [S26] † https://osmosis.org/plans/do (search-result text only)
- [S27] https://www.mayoclinic.org/diseases-conditions (blocked)
- [S28] † https://www.mayoclinic.org/site-help/site-map.html, https://newslettersignup.mayoclinic.com, https://links.e.response.mayoclinic.org/LP=97 (search-result text; the last returned HTTP 500)
- [S29] https://my.clevelandclinic.org/health/diseases/6424-asthma
- [S30] https://www.nhs.uk/conditions/
- [S31] https://www.nhs.uk/conditions/asthma/
- [S32] https://getoncourse.ai/questions/upsc-cms/
- [S33] https://getoncourse.ai/previous-year-papers/upsc-cms/ and https://getoncourse.ai/previous-year-papers/upsc-cms/2024/
- [S34] https://getoncourse.ai/pricing/
- [S35] https://www.easetolearn.com/pricing/upsc-cms
- [S36] https://toppersexam.com/upsc-exams/upsc-cms-mock-test
- [S37] https://prepp.in/upsc-cms-exam/practice-papers
- [S38] https://testbook.com/upsc-cms
- [S39] https://www.collegedekho.com/exam/upsc-cms/cutoff
- [S40] https://www.pw.live/upsc/exams/upsc-cms-previous-year-question-paper (redirected to https://www.pw.live/neet-pg/exams/upsc-cms)
- [S41] https://www.pw.live/neet-pg/exams/esic-imo-recruitment-2026
- [S42] https://www.upsc.gov.in/
- [S43] https://www.upsc.gov.in/sites/default/files/Calendar-Year-2027-Engl-200526_0.pdf
- [S44] https://www.upsc.gov.in/sites/default/files/Intv-CMSE-2026-Engl-250926.pdf
- [S45] https://www.upsc.gov.in/examinations/cutoff-marks--
- [S46] https://www.upsc.gov.in/sites/default/files/CMSE_2025_CutOffMks_Eng_26122025.pdf
- [S47] https://www.upsc.gov.in/sites/default/files/CutOff-CMSE-24-Engl-211124.pdf
- [S48] https://www.upsc.gov.in/examinations/demo-files-computer-based-combined-medical-service-examination
- [S49] https://www.upsc.gov.in/examinations/previous-question-papers
- [S50] https://upsconline.nic.in/ (redirects to the candidate login)
- [S51] https://esic.gov.in/recruitments
- [S52] https://esic.gov.in/attachments/recruitmentfile/Advertisement_for_Recruitment_of_Insurance_Medical_Officers_Grade_II_IMO_Gr_II_in_ESI_Corporation_English_1768300965.pdf
- [S53] https://nhm.gov.in/
- [S54] https://www.nhmmp.gov.in/
- [S55] https://nhm.up.gov.in/ (redirect from upnrhm.gov.in)
- [S56] https://mppsc.mp.gov.in/
- [S57] https://uppsc.up.nic.in/
- [S58] https://rpsc.rajasthan.gov.in/
- [S59] https://bpsc.bihar.gov.in/
- [S60] https://hpsc.gov.in/en-us/
- [S61] https://www.mrb.tn.gov.in/
- [S62] https://www.mrb.tn.gov.in/uploads/tami_800/subpage_files/Updated%20Annual_Planner%2002.07.2026.pdf
- [S63] † https://theprint.in/india/upsc-pratibha-setu-portal-helps-esic-recruit-451-insurance-medical-officers/2693823 (search-result text only)
- [K] https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=in&q=… (exact returns are in keywords.json)
- **[W] WebSearch result lists** (the tool's results, not Google's ranking):
  - W1 "UPSC CMS preparation platform PYQ with explanation mock test"
  - W2 "upsc cms previous year question papers with answers"
  - W3 "upsc cms cut off 2025 category wise"
  - W4 "bmi calculator asian indian cut off 23"
  - W5 "esic imo recruitment 2026 notification"
  - W6 "national immunization schedule 2026 india pdf"
  - W7 "nhm medical officer recruitment 2026"
  - W8 "UPSC CMS interview experience questions asked medical officer"
  - W9 "upsc cms eligibility for fmge students"
  - W10 "UPSC CMS which service … " (quora.com only)
  - W11 "upsc cms 2027 exam date notification"
  - W12 "upsc cms 2026 final result date interview"
  - W13 "pratibha setu upsc cms 2024 candidates esic"
