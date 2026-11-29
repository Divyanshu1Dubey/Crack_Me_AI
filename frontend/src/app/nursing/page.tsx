import type { Metadata } from 'next';
import Link from 'next/link';
import { Brain, CheckCircle2, ClipboardList, HeartPulse, Library, Timer } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildGuideMetadata } from '@/components/GuideLayout';
import { jsonLdString } from '@/lib/metadata';
import { siteName, siteUrl } from '@/lib/seo';

// The nursing track (questions/exam_catalog.py 'nursing'): an original bank written for the platform
// (backend/fixtures/original/nursing/), loaded on deploy by load_original_bank. No official exam pattern is
// claimed: NORCET's and the state exams' patterns were not verified (docs/strategy/crack-cms-8/).
const TITLE = 'Nursing officer exam preparation: NORCET, staff nurse and CHO';
const DESCRIPTION = 'Practise for AIIMS NORCET, staff-nurse, CHO and M.Sc Nursing entrance exams: an original 12-subject nursing question bank, timed tests and an AI tutor.';
// The page heading is TITLE; search results get a shorter title (65 characters with " | CrackCMS").
const META_TITLE = 'Nursing officer exam prep: NORCET, staff nurse and CHO';

export const metadata: Metadata = {
    ...buildGuideMetadata({ title: META_TITLE, description: DESCRIPTION, slug: 'nursing', path: '/nursing' }),
    keywords: ['NORCET preparation', 'nursing officer exam', 'staff nurse exam questions', 'CHO exam preparation', 'MSc nursing entrance', 'nursing MCQ'],
};

const SUBJECTS = [
    'Anatomy and Physiology', 'Microbiology', 'Pharmacology', 'Nutrition and Biochemistry', 'Fundamentals of Nursing',
    'Medical-Surgical Nursing', 'Child Health Nursing', 'Obstetric and Gynaecological Nursing', 'Mental Health Nursing',
    'Community Health Nursing', 'Nursing Research and Statistics', 'Nursing Management, Education and Ethics',
];

const EXAMS = [
    { name: 'AIIMS NORCET', text: 'The nursing officer recruitment exam for AIIMS and other central institutes; about 1 lakh candidates sat NORCET 11 Stage I in September 2026.', href: 'https://www.aiimsexams.ac.in' },
    { name: 'State staff-nurse and nursing officer exams', text: 'Recruitments by state boards and health departments. Each state sets its own pattern: read the notification before you plan.', href: null },
    { name: 'Community Health Officer (CHO)', text: 'NHM recruitments for Ayushman Arogya Mandir posts, where community health and national programmes carry weight.', href: null },
    { name: 'M.Sc Nursing entrances', text: 'Entrance tests for postgraduate nursing seats, which cover the whole B.Sc Nursing syllabus.', href: null },
];

const FEATURES = [
    { icon: ClipboardList, title: 'An original question bank', text: 'Single-best-answer questions across 12 subjects, each with an explanation and a reference you can look up.' },
    { icon: Timer, title: 'Timed practice tests', text: 'Two 100-question practice tests, plus quick tests by subject and mixed practice.' },
    { icon: Brain, title: 'An AI tutor for nurses', text: 'Ask about any topic: the tutor answers with assessment, nursing care and patient safety in mind.' },
    { icon: Library, title: 'Free textbooks', text: 'Links to free nursing textbooks (Open RN, OpenStax) and the national programme guidelines.' },
];

const FAQS = [
    { q: 'Are these NORCET previous-year questions?', a: 'No. They are original questions written for CrackCMS across the nursing syllabus, not copied from any exam, coaching material or question bank.' },
    { q: 'Who checks the questions?', a: 'Each question was drafted with AI and then checked one by one, against its reference, by a separate checker; questions that failed were fixed or left out. A review by a nurse educator is still to come, and every question shows that it is AI-drafted.' },
    { q: 'Is the practice test in the NORCET pattern?', a: 'No. The practice tests are timed at 1.2 minutes a question with no negative marking. Check the official notice of your exam for its pattern.' },
    { q: 'Is it free?', a: 'You can try free questions with a free account. Every question and explanation, the practice tests and more AI tutor use come with the same plan that covers every exam on the site.' },
];

export default function NursingPage() {
    const url = `${siteUrl}/nursing`;
    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            { '@type': 'WebPage', name: TITLE, description: DESCRIPTION, url, inLanguage: 'en-IN',
              publisher: { '@type': 'Organization', name: siteName, url: siteUrl } },
            { '@type': 'FAQPage',
              mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
            { '@type': 'BreadcrumbList',
              itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                  { '@type': 'ListItem', position: 2, name: 'Nursing', item: url },
              ] },
        ],
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'Nursing', path: '/nursing' }]} />
                </div>

                <header className="mx-auto max-w-5xl px-4 pb-6 pt-8 sm:px-6">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                        <HeartPulse className="h-3.5 w-3.5" aria-hidden="true" /> Nursing officer exams
                    </p>
                    <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{TITLE}</h1>
                    <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
                        An original nursing question bank across 12 subjects, timed practice tests and an AI tutor, for AIIMS NORCET,
                        state staff-nurse, CHO and M.Sc Nursing entrance preparation. One plan covers it and every other exam on the site.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                        <Link href="/register" className="inline-flex items-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                            Start practising free
                        </Link>
                        <Link href="/free-medical-books#nursing" className="inline-flex items-center rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted/50">
                            Free nursing textbooks
                        </Link>
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">After signing up, choose <strong>Nursing Officer</strong> as your exam.</p>
                </header>

                <div className="mx-auto max-w-5xl space-y-12 px-4 pb-16 sm:px-6">
                    <section aria-labelledby="features-title">
                        <h2 id="features-title" className="text-2xl font-bold">What you get</h2>
                        <div className="mt-5 grid gap-4 sm:grid-cols-2">
                            {FEATURES.map((f) => (
                                <div key={f.title} className="rounded-2xl border border-border p-5">
                                    <f.icon className="h-6 w-6 text-primary" aria-hidden="true" />
                                    <h3 className="mt-3 font-semibold">{f.title}</h3>
                                    <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section aria-labelledby="subjects-title">
                        <h2 id="subjects-title" className="text-2xl font-bold">The 12 subjects</h2>
                        <ul className="mt-4 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                            {SUBJECTS.map((s) => (
                                <li key={s} className="flex items-center gap-2 text-sm">
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" /> {s}
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section aria-labelledby="exams-title">
                        <h2 id="exams-title" className="text-2xl font-bold">Exams it helps with</h2>
                        <div className="mt-5 grid gap-4 md:grid-cols-2">
                            {EXAMS.map((e) => (
                                <div key={e.name} className="rounded-2xl border border-border p-5">
                                    <h3 className="font-semibold">{e.name}</h3>
                                    <p className="mt-1 text-sm text-muted-foreground">{e.text}</p>
                                    {e.href && (
                                        <a href={e.href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">
                                            Official website
                                        </a>
                                    )}
                                </div>
                            ))}
                        </div>
                    </section>

                    <section aria-labelledby="faq-title">
                        <h2 id="faq-title" className="text-2xl font-bold">Questions</h2>
                        <dl className="mt-4 space-y-4">
                            {FAQS.map((f) => (
                                <div key={f.q} className="rounded-2xl border border-border p-5">
                                    <dt className="font-semibold">{f.q}</dt>
                                    <dd className="mt-1 text-sm text-muted-foreground">{f.a}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                </div>
            </div>
        </>
    );
}
