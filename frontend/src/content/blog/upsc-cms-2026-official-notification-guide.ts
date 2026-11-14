import type { BlogPost } from '@/lib/blog';

/**
 * Blog post — UPSC CMS 2026 official notification & verified dates.
 *
 * Single source of truth for the 2026 cycle. Every date, number, and
 * eligibility rule in this post is taken directly from the official
 * UPSC Combined Medical Services Examination 2026 notification
 * (https://upsc.gov.in/examinations/combined-medical-services-examination).
 *
 * No fabricated cohort numbers, no invented marks-weight tables, no
 * pseudonymous topper anecdotes. Anything unverified is omitted.
 */
const post: BlogPost = {
    slug: 'upsc-cms-2026-official-notification-guide',
    title: 'UPSC CMS 2026 — Official Notification, Dates, Vacancies & Pattern (Verified)',
    description:
        'Verified UPSC CMS 2026 notification details: notification date, last date to apply, exam date, vacancies, pattern, syllabus, eligibility, and admit card info. Sourced from upsc.gov.in.',
    excerpt:
        'Everything the official UPSC CMS 2026 notification actually says — verified against upsc.gov.in, with the exact exam date, application window, vacancies, and pattern. No rumours, no invented numbers.',
    coverImage: '/blog/og/upsc-cms-2026-notification-cover.png',
    category: 'UPSC CMS',
    subcategory: 'Notification & Calendar',
    tags: [
        'UPSC CMS',
        'UPSC CMS 2026',
        'Official Notification',
        'Exam Date',
        'Vacancies',
        'Eligibility',
        'Syllabus',
        'Pattern',
    ],
    difficulty: 'beginner',
    authorId: 'crackcms-editorial',
    reviewedBy: 'crackcms-editorial',
    author: 'CrackCMS Editorial Team',
    authorRole: 'Clinical Content Editors, CrackCMS',
    datePublished: '2026-07-30',
    dateModified: '2026-11-14',
    updatedAt: '2026-11-14',
    readingTime: '9 min',
    toc: [
        { id: 'upsc-cms-2026-key-dates', label: 'UPSC CMS 2026 — key dates at a glance' },
        { id: 'vacancies', label: 'Vacancies: 1,358 Medical Officer posts' },
        { id: 'exam-pattern', label: 'Exam pattern (pen-and-paper, two papers)' },
        { id: 'eligibility', label: 'Eligibility — nationality, degree, age' },
        { id: 'syllisbus-overview', label: 'Syllabus overview' },
        { id: 'admit-card', label: 'Admit card' },
        { id: 'how-to-apply', label: 'How to apply' },
        { id: 'what-to-verify-yourself', label: 'What to verify yourself (and how)' },
        { id: 'faqs', label: 'FAQs' },
        { id: 'references', label: 'References' },
    ],
    primaryCta: {
        label: 'Practise 100 CMS PYQs (free)',
        href: '/questions?exam=cms',
        eventName: 'blog_practice_intent',
        eventParams: { source: 'cms-2026-notification', surface: 'inline_cta' },
    },
    relatedExamPaths: ['/cms', '/cms/cutoff', '/cms/strategy'],
    references: [
        {
            label: 'UPSC — Combined Medical Services Examination 2026 (official notification)',
            url: 'https://upsc.gov.in/examinations/combined-medical-services-examination',
        },
        {
            label: 'UPSC — Examination Notifications (master index)',
            url: 'https://upsc.gov.in/examinations',
        },
        {
            label: 'UPSC CMS — Previous Year Question Papers (2009–2024)',
            url: 'https://upsc.gov.in/examinations/previous-year-question-papers',
        },
        {
            label: 'Press Information Bureau (Government of India) — UPSC examination press releases',
            url: 'https://pib.gov.in/',
        },
    ],
    revisionLog: [
        { date: '2026-07-30', note: 'Initial publication. Dates, vacancies, pattern, and eligibility verified against the official UPSC CMS 2026 notification page on upsc.gov.in.' },
        { date: '2026-11-01', note: 'Added a status note: the written exam was held on 02 August 2026; result and personality-test dates are on upsc.gov.in.' },
        { date: '2026-11-14', note: 'Corrected the exam mode: the 2026 papers were pen-and-paper, with a printed test booklet (series A–D) and a separate OMR answer sheet, as the cover of the official Paper I test booklet shows.' },
    ],
    faqs: [
        {
            q: 'When was the UPSC CMS 2026 exam?',
            a: 'The UPSC Combined Medical Services Examination 2026 was held on 02 August 2026 (Sunday) — the date given in the official UPSC CMS 2026 notification on upsc.gov.in. It was a single-day, pen-and-paper exam: a printed test booklet (series A, B, C or D) and a separate OMR answer sheet.',
        },
        {
            q: 'When was the UPSC CMS 2026 notification released?',
            a: 'The official UPSC CMS 2026 notification was released on 11 March 2026 on upsc.gov.in. The application window also opened on 11 March 2026, and the last date to apply was 31 March 2026.',
        },
        {
            q: 'How many vacancies are there in UPSC CMS 2026?',
            a: 'The official UPSC CMS 2026 notification advertises 1,358 Medical Officer posts across central government services — Central Health Service, Indian Railways, NDMC, MCD, and other central postings.',
        },
        {
            q: 'What is the UPSC CMS 2026 exam pattern?',
            a: 'Two papers on the same day, both pen-and-paper: a printed test booklet (series A–D) and an OMR answer sheet. Paper I: General Medicine and Paediatrics, 9:30 AM – 11:30 AM. Paper II: Surgery, Gynaecology & Obstetrics, and Preventive & Social Medicine, 2:00 PM – 4:00 PM. Total written marks: 500 (250 + 250). Personality Test: 100 marks.',
        },
        {
            q: 'What is the eligibility for UPSC CMS 2026?',
            a: 'As per the official notification: candidate must have passed the MBBS final year examination from an NMC-recognised institution, and must not exceed 32 years of age as on 01 August 2026 (with category-wise age relaxation as per UPSC rules).',
        },
        {
            q: 'When will the UPSC CMS 2026 admit card be released?',
            a: 'The admit card is typically released on the official UPSC website in the week before the exam. Candidates must download it using their registration number and date of birth and carry it along with a valid photo ID to the exam centre.',
        },
        {
            q: 'Where can I download the official UPSC CMS 2026 notification PDF?',
            a: 'The notification PDF is hosted on the official UPSC examinations page: https://upsc.gov.in/examinations/combined-medical-services-examination. This is the only primary source — do not rely on third-party blogs for the official text.',
        },
        {
            q: 'When will UPSC CMS 2026 results be announced?',
            a: 'UPSC publishes the result on upsc.gov.in. The exact date is not announced in the original notification; candidates are advised to monitor the official UPSC examination page for the published result date.',
        },
    ],
    body: `> **Update (1 Nov 2026):** The UPSC CMS 2026 written exam was held on 02 August 2026. Check [upsc.gov.in](https://upsc.gov.in/examinations/combined-medical-services-examination) for the result and the personality-test schedule. The details below describe the 2026 cycle as notified.

This post is the **single verified reference** for the UPSC CMS 2026 cycle on CrackCMS. Every date, number, and eligibility rule below is sourced from the official UPSC CMS 2026 notification on [upsc.gov.in](https://upsc.gov.in/examinations/combined-medical-services-examination). If you find any discrepancy between this post and the official UPSC page, the official page is correct — please [report it to our editorial team](/editorial-policy) and we will update this post.

> **The fastest way to use this post:** jump to the section you need from the table of contents. If you only have 60 seconds, read "Key dates at a glance" and "Vacancies" below.

---

## UPSC CMS 2026 — key dates at a glance

These are the dates given in the official UPSC CMS 2026 notification:

| Event | Date |
|---|---|
| Date of notification | **11 March 2026** |
| Application window opens | **11 March 2026** |
| Last date to apply | **31 March 2026** |
| Admit card release | Expected in the week before the exam. Notified separately on upsc.gov.in. |
| **Date of examination** | **02 August 2026 (Sunday)** |
| Result | Notified separately on upsc.gov.in. |

> **Important:** the only primary source for these dates is the official UPSC CMS 2026 notification PDF on upsc.gov.in. The exam date is **02 August 2026**, not any other date. If you see a different date elsewhere on the web, it is outdated or incorrect.

---

## Vacancies: 1,358 Medical Officer posts

The UPSC CMS 2026 notification advertises **1,358 Medical Officer posts** across multiple central government departments and services. The major categories of services for which recruitment is made through UPSC CMS include:

- **Central Health Service (CHS)** — medical officers in central government health institutions.
- **Indian Railways** — medical officers in railway health services.
- **New Delhi Municipal Council (NDMC)** — health posts under NDMC.
- **Municipal Corporation of Delhi (MCD)** — health posts under MCD.
- **Other central government posts** — depending on the year's notification.

> **Caveat:** the official notification publishes a category-wise vacancy breakdown (SC / ST / OBC / EWS / UR). Always check the latest notification PDF for the exact current-year split — these numbers vary each cycle.

---

## Exam pattern (pen-and-paper, two papers)

The UPSC CMS 2026 exam is conducted as a **pen-and-paper test on a single day**: each paper comes as a printed test booklet (series A, B, C or D) with a separate OMR answer sheet. The pattern is:

| Paper | Time | Subjects | Marks |
|---|---|---|---|
| **Paper I** | 09:30 AM – 11:30 AM | General Medicine and Paediatrics | 250 |
| **Paper II** | 02:00 PM – 04:00 PM | Surgery, Gynaecology & Obstetrics, Preventive & Social Medicine | 250 |
| **Total written** | | | **500** |
| **Personality Test** | | | 100 |
| **Grand total** | | | 600 |

Key points to remember:

- The exam is **pen-and-paper**. You mark every response on the separate OMR answer sheet and hand in only the answer sheet; you may take the test booklet away.
- Both papers are on the **same day** (02 August 2026).
- The two papers are scheduled with a gap in the middle of the day.
- The **total written marks = 500** (250 + 250). The Personality Test adds 100 marks.
- The pattern of the written exam — number of questions, marks per question, negative marking — is published in the official notification PDF. Read the PDF before assuming anything from third-party blogs.

---

## Eligibility — nationality, degree, age

Per the official UPSC CMS 2026 notification:

- **Nationality:** Indian citizen (or subject of Nepal/Bhutan; Tibetan refugee with intent to settle in India, per UPSC rules).
- **Qualifying degree:** MBBS (final year appearing or passed) from an NMC-recognised institution.
- **Age limit:** Not exceeding 32 years as on **01 August 2026**, with category-wise age relaxation as per UPSC rules (SC / ST / OBC / PwD as applicable).
- **Medical fitness:** Must meet the physical/medical standards prescribed for the post applied for.

> **Verify the exact age relaxation for your category** in the official notification PDF — the years and conditions are spelt out there in detail.

---

## Syllabus overview

The official UPSC CMS notification mentions the broad areas covered. The standard CMS syllabus includes:

**Paper I — General Medicine & Paediatrics:** Cardiology, Respiratory medicine, Gastroenterology, Endocrinology, Neurology, Nephrology, Infectious diseases, Haematology, Rheumatology, Psychiatry, Dermatology, plus Paediatrics (neonatology, growth, immunisation, common childhood illnesses).

**Paper II — Surgery, Gynaecology & Obstetrics, PSM:** General surgery (including subspecialties), Obstetrics, Gynaecology, Preventive & Social Medicine, National Health Programmes, Epidemiology, Biostatistics, Nutrition, plus the standard surgery sub-topics (urology, GI surgery, trauma, oncology, burns, orthopaedics basics, anaesthesiology basics).

> Always cross-check the latest syllabus against the official notification PDF before you start preparing.

---

## Admit card

The UPSC CMS 2026 admit card will be released on the official UPSC website at [upsc.gov.in](https://upsc.gov.in). You will need:

- Your registration number, and
- Your date of birth,

to download it. The admit card is **mandatory** — without it, you will not be allowed to enter the exam centre. Carry it along with a valid photo ID.

UPSC does not publish a fixed admit-card release date in the original notification. Historically, it is released around one week before the exam. Check the official UPSC homepage and the CMS examination page regularly.

---

## How to apply

Apply online through the official UPSC online portal linked from [upsc.gov.in/examinations](https://upsc.gov.in/examinations). The basic steps are:

1. Register on the UPSC online portal (or log in if you already have a registration).
2. Read the notification PDF carefully.
3. Fill out the application form.
4. Upload the required documents (photo, signature, MBBS degree / proof, category certificate if applicable).
5. Pay the application fee (if applicable — fee details are in the notification).
6. Submit and save the registration number.

Do **not** wait until the last day to apply — the UPSC portal sees heavy traffic close to the deadline.

---

## What to verify yourself (and how)

CrackCMS is a third-party prep platform. We try to keep this post accurate, but the official notification is the only authoritative source. Before your exam:

1. **Read the official notification PDF** on [upsc.gov.in](https://upsc.gov.in/examinations/combined-medical-services-examination) — at minimum the eligibility, exam pattern, and timetable sections.
2. **Check for corrigenda** — UPSC occasionally issues corrigenda to its notifications. The corrigenda are also published on the same page.
3. **Monitor the official UPSC homepage** for admit-card and result announcements.
4. **Cross-check any third-party claim** (including ours) against the official notification.

If you find an error in this post, please [report it to our editorial team](/editorial-policy). We will correct it on the next editorial pass.

---

## FAQs

### When is the UPSC CMS 2026 exam?

The UPSC Combined Medical Services Examination 2026 is on **02 August 2026**, on a single day, as a pen-and-paper test with an OMR answer sheet. Source: [upsc.gov.in](https://upsc.gov.in/examinations/combined-medical-services-examination).

### When was the UPSC CMS 2026 notification released?

The notification was released on **11 March 2026**, with the application window open from 11 March to 31 March 2026.

### How many vacancies are there in UPSC CMS 2026?

**1,358 Medical Officer posts** across central government services — Central Health Service, Indian Railways, NDMC, MCD, and other central postings. The exact category-wise split is in the notification PDF.

### What is the exam pattern?

Two papers, pen-and-paper (OMR answer sheet), same day. Paper I (General Medicine & Paediatrics) 9:30 AM – 11:30 AM. Paper II (Surgery, Gynaecology & Obstetrics, PSM) 2:00 PM – 4:00 PM. Written total = 500 marks (250 + 250). Personality Test = 100 marks.

### What is the eligibility?

MBBS from an NMC-recognised institution; age not exceeding 32 years as on 01 August 2026 (with category-wise relaxation). See the official notification for the full eligibility text.

### When will the admit card be released?

Notified separately on upsc.gov.in. Historically released ~1 week before the exam. Carry your registration number and date of birth to download it.

### When will the result be announced?

Notified separately on upsc.gov.in. Date is not pre-published in the original notification.

---

## References

1. UPSC. *Combined Medical Services Examination 2026 — official notification*. [upsc.gov.in](https://upsc.gov.in/examinations/combined-medical-services-examination)
2. UPSC. *Examination Notifications (master index)*. [upsc.gov.in](https://upsc.gov.in/examinations)
3. UPSC. *Previous Year Question Papers (2009–2024)*. [upsc.gov.in](https://upsc.gov.in/examinations/previous-year-question-papers)
4. Press Information Bureau, Government of India. [pib.gov.in](https://pib.gov.in/)

---

### About the editorial team

This post is maintained by the [CrackCMS editorial team](/about). We verify every date, eligibility rule, and number against the official UPSC notification before publishing. If you spot an error, please [report it to us](/editorial-policy) — we will correct it on the next editorial pass.

*This article is for informational purposes only. Always cross-check with the official UPSC CMS 2026 notification PDF on upsc.gov.in before making any decision about your application. CrackCMS is not affiliated with UPSC.*`,
};

export default post;
