# New career and exam articles: review sheet (2026-11-29)

These are the nine articles left unwritten in 7.0. They are bundled in `backend/blog_engine/seed_data/drafts/` and
arrive on deploy as **unpublished drafts**, each with its text as a proposal at `/admin/blog/revisions` (filter:
**New articles**). Nothing is published until an editor applies a proposal and publishes the post from
`/admin/blog`.

## How they were made

**Written** with AI-assisted research:

- Each writer read official web pages only: government, regulators, exam bodies.
- Writers opened no PDFs, so anything that exists only in a PDF notice is left out and named in the notes.
- No article gives a current vacancy, fee or exam date as fact; time-sensitive facts are dated "when checked in
  November 2026".

**Independently fact-checked (all nine):** a second agent:

- re-opened every reference;
- corrected what an official page contradicted;
- softened what nothing supported;
- recorded the result in a "Fact-check (November 2026)" paragraph in the notes.

No fee, date or number was found wrong. The corrections are wording, attribution and over-generalisation, for
example:

- "most" where no page gives a share;
- a CTRI rule taken from hidden page code;
- the current ICMJE wording.

**Checks:** `python -m blog_engine.draft_checks` passes on all nine with 0 errors. The one warning is deliberate:
NCDC's own planned date of 31 March 2027 in the public health article, worded as a plan.

**Review:** these are career and exam articles, not clinical ones. An editor re-checks the official pages; no
article needs a clinical reviewer.

## Totals

| | |
|---|---|
| Articles | 9 (Career 8, Exam Strategy 1) |
| Words | 22,733 (median 2,512) |
| References | 133, all official pages |
| FAQs | 64 |
| Independent fact-check | 9 of 9 |

## Articles

| Article | Category | Type | Words | Refs | FAQs | Independent fact-check | Review by |
|---|---|---|---|---|---|---|---|
| National Exit Test (NExT): What the NMC Act Says and Its Status (`national-exit-test-next-explained`) | Exam Strategy | exam guide | 2,150 | 15 | 7 | Done | Editor (official pages re-checked) |
| Medical Registration in India: NMC, State Councils and the NMR (`medical-registration-in-india-nmc-state-councils`) | Career | career guidance | 2,698 | 15 | 7 | Done | Editor (official pages re-checked) |
| AMC Exam for Indian Doctors: Steps to Registration in Australia (`amc-exam-australia-pathway-for-indian-doctors`) | Career | exam guide | 2,664 | 15 | 7 | Done | Editor (official pages re-checked) |
| Government Doctor Jobs: Official Websites and How to Spot Fakes (`official-websites-for-government-doctor-jobs`) | Career | career guidance | 2,426 | 15 | 7 | Done | Editor (official pages re-checked) |
| Army Medical Corps Short Service Commission for MBBS Doctors (`army-medical-corps-short-service-commission-doctors`) | Career | career guidance | 2,346 | 13 | 7 | Done | Editor (official pages re-checked) |
| Medical Officer Interview Preparation: UPSC CMS and State PSCs (`medical-officer-interview-preparation`) | Career | career guidance | 2,512 | 15 | 6 | Done | Editor (official pages re-checked) |
| How to Write a Doctor's CV in India: Template and UK Differences (`how-to-write-a-doctor-cv-india`) | Career | career guidance | 2,660 | 15 | 8 | Done | Editor (official pages re-checked) |
| Public Health Careers for Doctors in India: Routes After MBBS (`public-health-careers-for-doctors-in-india`) | Career | career guidance | 2,429 | 15 | 8 | Done | Editor (official pages re-checked) |
| Clinical Research Careers for Doctors in India: Roles and Rules (`clinical-research-careers-for-doctors-in-india`) | Career | career guidance | 2,848 | 15 | 7 | Done | Editor (official pages re-checked) |

## What the editor should check first

Each article's notes list everything that was dropped or left unverified. These are the points most likely to
need a human:

- **NExT:**
  - There is no official exam date or pattern: the last NMC notice on NExT is dated 8 February 2024.
  - The NExT Regulations 2023 and the 13 July 2023 deferral notice are PDFs; read them before publishing.
  - The 22 November 2026 draft amendment to the foreign-graduate licence rules is also a PDF.
  - Our own reading of the Act's three-year window is labelled as ours.
- **Medical registration:**
  - India Code did not load, so sections 30 and 31 of the NMC Act rest on PIB and NMC notice titles; add the India
    Code links.
  - The foreign-graduate (FMGL 2021) conditions come from the NMC FAQs as reproduced on Vikaspedia (a C-DAC
    portal); the NMC's own FAQs are PDFs.
- **AMC (Australia):**
  - The Medical Board and Ahpra pages were read through a summarising fetch tool: confirm the English score table,
    the fee rows and the timing lines in a browser.
  - ECFMG/Intealth blocked automated reading.
- **Official job websites:**
  - The CMS 2026 post list and every notice behind a list title are PDFs.
  - PIB Fact Check shows two different e-mail addresses, so none is given.
  - Check whether UPSC applications still go only to `upsconline.nic.in`.
- **Army Medical Corps:**
  - The current age limit, eligibility, fee, dates, selection and tenure exist only in the PDF notice on
    `join.afms.gov.in`, so the article sends readers there.
  - The Indian Army commission page looks like older text that is still published.
- **MO interview:**
  - The CMS personality-test marks are only in UPSC's PDF notice, so the article links `/cms/exam-pattern` instead.
  - The ethics case is a practice scenario and is labelled as one.
- **Doctor CV:**
  - NHS Health Careers was read only through the fetch tool; re-read it in a browser.
  - The "send a PDF" advice has no source and is the editor's call.
- **Public health:**
  - The DNB course name, the entry rules for CHS public health specialist posts, and which states have a public
    health cadre were not found on HTML pages.
  - PGIMER's MPH page still shows a 2020 cut-off, and the article says so.
- **Clinical research:**
  - ich.org could not be read, so no ICH E6 revision is named (EMA's page shows E6(R3)).
  - The descriptions of industry roles are general; ask someone who works in industry to check them.
