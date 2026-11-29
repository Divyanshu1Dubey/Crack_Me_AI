import type { Metadata } from 'next';
import Link from 'next/link';
import { Calculator, CheckCircle2, ClipboardList, FlaskConical, GraduationCap, Timer } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildGuideMetadata } from '@/components/GuideLayout';
import { jsonLdString } from '@/lib/metadata';
import { siteName, siteUrl } from '@/lib/seo';

// The BCBR track (questions/exam_catalog.py 'bcbr'): original practice questions (backend/fixtures/original/bcbr/).
// Course facts from ICMR-NIE's own course page (checked 29 Nov 2026, docs/strategy/crack-cms-8/
// expansion_exams_and_fields.md section 3.2); the final exam's length is not published there, so none is claimed.
const TITLE = 'BCBR (Basic Course in Biomedical Research) preparation';
const DESCRIPTION = 'Practise for the ICMR-NIE Basic Course in Biomedical Research that Indian medical postgraduates must pass: original questions for every module, a practice final and biostatistics calculators.';
const COURSE_URL = 'https://nie.gov.in/pages/basic-course-in-biomedical-research';

export const metadata: Metadata = {
    ...buildGuideMetadata({ title: TITLE, description: DESCRIPTION, slug: 'bcbr', path: '/bcbr' }),
    keywords: ['BCBR', 'basic course in biomedical research', 'BCBR exam questions', 'BCBR NPTEL', 'research methodology for PG', 'ICMR NIE course'],
};

const MODULES = [
    'Research question and hypothesis', 'Literature review and referencing', 'Measures of disease frequency and association',
    'Descriptive and cross-sectional studies', 'Case-control and cohort studies', 'Experimental studies and clinical trials',
    'Bias, confounding and validity', 'Sampling, sample size and power', 'Data management and biostatistics',
    'Research ethics', 'Protocol, publication and grant writing',
];

const COURSE_FACTS = [
    'Run by ICMR–National Institute of Epidemiology (Chennai), on NPTEL.',
    'Required of medical postgraduates (MD, MS, MCh, DM) admitted from the 2019–20 academic year, and of DNB and DrNB trainees.',
    '23 lectures with assignments. Scoring 50% in every assignment unlocks the final proctored exam; 50% or more in it earns the certificate.',
    'Exam fee ₹1,000, half waived for SC/ST candidates and persons with more than 40% disability.',
];

const FEATURES = [
    { icon: ClipboardList, title: 'Practice questions for every module', text: 'Original single-best-answer questions with worked calculations and explanations, across 11 module groups.' },
    { icon: Timer, title: 'A practice final', text: 'A timed 50-question practice paper across the modules (practice, not the official format).' },
    { icon: Calculator, title: 'Biostatistics calculators', text: 'Sample size, confidence intervals, sensitivity and specificity, odds and risk ratios, with sources.' },
    { icon: GraduationCap, title: 'An AI tutor for research methods', text: 'Ask about study designs, bias, statistics tests or ethics: answers framed for BCBR.' },
];

const FAQS = [
    { q: 'Are these the NPTEL assignment questions?', a: 'No. They are original questions written for CrackCMS from the course syllabus; nothing is copied from NPTEL or ICMR-NIE.' },
    { q: 'Who checks the questions?', a: 'Each question was drafted with AI and checked one by one by a separate checker against standard epidemiology and biostatistics; questions that failed were fixed or left out. Every question shows that it is AI-drafted.' },
    { q: 'How long is the official final exam?', a: 'The course page on the ICMR-NIE website gives the registration dates and exam details; our practice final is timed at 1.2 minutes a question and is not the official format.' },
    { q: 'Is it free?', a: 'You can try free questions with a free account. Every question, the practice final and more AI tutor use come with the same plan that covers every exam on the site.' },
];

export default function BcbrPage() {
    const url = `${siteUrl}/bcbr`;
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
                  { '@type': 'ListItem', position: 2, name: 'BCBR', item: url },
              ] },
        ],
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'BCBR', path: '/bcbr' }]} />
                </div>

                <header className="mx-auto max-w-5xl px-4 pb-6 pt-8 sm:px-6">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                        <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" /> For PG doctors
                    </p>
                    <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{TITLE}</h1>
                    <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
                        The research-methods course every MD, MS and DNB student must pass. Practise each module with original
                        questions, take a timed practice final, and use the biostatistics calculators.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                        <Link href="/register" className="inline-flex items-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                            Start practising free
                        </Link>
                        <Link href="/tools" className="inline-flex items-center rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted/50">
                            Biostatistics calculators
                        </Link>
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">After signing up, choose <strong>BCBR</strong> as your exam.</p>
                </header>

                <main className="mx-auto max-w-5xl space-y-12 px-4 pb-16 sm:px-6">
                    <section aria-labelledby="course-title" className="rounded-2xl border border-border p-6">
                        <h2 id="course-title" className="text-2xl font-bold">About the course</h2>
                        <ul className="mt-4 space-y-2">
                            {COURSE_FACTS.map((fact) => (
                                <li key={fact} className="flex items-start gap-2 text-sm">
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" /> {fact}
                                </li>
                            ))}
                        </ul>
                        <p className="mt-4 text-xs text-muted-foreground">
                            Source: <a href={COURSE_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">ICMR-NIE course page</a>{' '}
                            (checked 29 November 2026). Register and take the exam there.
                        </p>
                    </section>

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

                    <section aria-labelledby="modules-title">
                        <h2 id="modules-title" className="text-2xl font-bold">Modules covered</h2>
                        <ul className="mt-4 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                            {MODULES.map((m) => (
                                <li key={m} className="flex items-center gap-2 text-sm">
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" /> {m}
                                </li>
                            ))}
                        </ul>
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
                </main>
            </div>
        </>
    );
}
