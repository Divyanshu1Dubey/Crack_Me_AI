import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Briefcase, Calculator, ExternalLink, GraduationCap } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildGuideMetadata } from '@/components/GuideLayout';
import { INTERN_SITUATIONS } from '@/lib/audienceHubs';
import { toolCard, type ToolCard } from '@/lib/medcalc/catalog';
import { CALCULATORS } from '@/lib/medcalc/registry';
import { jsonLdString } from '@/lib/metadata';
import { siteName, siteUrl } from '@/lib/seo';

const TITLE = 'Clinical calculators for interns and junior residents';
const DESCRIPTION = 'Clinical scores and decision rules for interns and junior residents, grouped by situation, each with its formula, limits and sources.';

export const metadata: Metadata = {
    ...buildGuideMetadata({ title: TITLE, description: DESCRIPTION, slug: 'interns', path: '/interns' }),
    keywords: ['medical intern', 'internship MBBS', 'junior resident', 'clinical calculators', 'medical scores', 'house officer'],
};

const NEXT_STEPS = [
    { href: '/neet-pg', label: 'NEET PG', text: 'The entrance for MD, MS and DNB seats.' },
    { href: '/ini-cet', label: 'INI-CET', text: 'Postgraduate seats at AIIMS, PGIMER, JIPMER and NIMHANS.' },
    { href: '/cms', label: 'UPSC CMS', text: 'Medical officer posts in central government services.' },
    { href: '/medical-officer', label: 'State medical officer exams', text: 'State PSC, NHM, ESIC and other recruitments.' },
    { href: '/government-doctor-jobs/openings', label: 'Verified government openings', text: 'Each checked against the official notification.' },
    { href: '/usmle', label: 'USMLE', text: 'The route to residency in the United States.' },
];

export default function InternsPage() {
    const url = `${siteUrl}/interns`;
    const clinicalCount = CALCULATORS.filter((c) => !['biostat', 'study'].includes(c.category)).length;
    const situations = INTERN_SITUATIONS.map((s) => ({
        ...s, cards: s.tools.map(toolCard).filter((t): t is ToolCard => Boolean(t)),
    }));
    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'CollectionPage',
                name: TITLE,
                description: DESCRIPTION,
                url,
                inLanguage: 'en-IN',
                isAccessibleForFree: true,
                publisher: { '@type': 'Organization', name: siteName, url: siteUrl },
            },
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                    { '@type': 'ListItem', position: 2, name: 'Interns and residents', item: url },
                ],
            },
        ],
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'Interns and residents', path: '/interns' }]} />
                </div>

                <header className="mx-auto max-w-5xl px-4 pb-6 pt-8 sm:px-6">
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">For interns and junior residents</p>
                    <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Clinical calculators, by the situation you meet them in</h1>
                    <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
                        {clinicalCount} free clinical and laboratory calculators, each with its published formula, how to read the
                        result, its limitations and its sources. Below, the ones used on the wards and in the emergency department
                        are grouped by situation.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                        <Link href="/tools" className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                            All tools <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        <Link href="/government-doctor-jobs/openings" className="inline-flex items-center gap-1.5 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted/50">
                            Government doctor openings
                        </Link>
                    </div>
                </header>

                <main className="mx-auto max-w-5xl space-y-12 px-4 pb-16 sm:px-6">
                    <aside className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-muted-foreground" aria-label="Disclaimer">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                        <p>
                            For learning and exam preparation. A score supports clinical judgement and your hospital&apos;s
                            protocols; it never replaces them, and no tool on this site gives drug doses.
                        </p>
                    </aside>

                    <nav aria-label="Situations" className="rounded-2xl border border-border p-5">
                        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Jump to a situation</h2>
                        <ul className="mt-3 flex flex-wrap gap-2">
                            {situations.map((s) => (
                                <li key={s.id}>
                                    <a href={`#${s.id}`} className="inline-block rounded-full border border-border px-3 py-1 text-sm hover:bg-muted/50">{s.title}</a>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    {situations.map((s) => (
                        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-24">
                            <h2 id={`${s.id}-title`} className="flex items-center gap-2 text-xl font-bold">
                                <Calculator className="h-5 w-5 text-primary" aria-hidden="true" /> {s.title}
                            </h2>
                            <p className="mt-1 text-muted-foreground">{s.blurb}</p>
                            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                                {s.cards.map((t) => (
                                    <li key={t.slug}>
                                        <Link href={t.href} className="block h-full rounded-xl border border-border p-4 hover:bg-muted/40">
                                            <span className="block font-semibold">{t.title}</span>
                                            <span className="mt-1 block text-sm text-muted-foreground">{t.summary}</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}

                    <section aria-labelledby="after-title" className="rounded-2xl border border-border bg-muted/30 p-6">
                        <h2 id="after-title" className="flex items-center gap-2 text-xl font-bold">
                            <GraduationCap className="h-5 w-5 text-primary" aria-hidden="true" /> After internship
                        </h2>
                        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                            {NEXT_STEPS.map((step) => (
                                <li key={step.href}>
                                    <Link href={step.href} className="block rounded-xl border border-border bg-background p-4 hover:bg-muted/40">
                                        <span className="block font-semibold">{step.label}</span>
                                        <span className="mt-0.5 block text-sm text-muted-foreground">{step.text}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <p className="mt-5 flex items-start gap-2 text-sm text-muted-foreground">
                            <Briefcase className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                                Registration to practise is with your State Medical Council; the National Medical Commission publishes
                                its notices and regulations on{' '}
                                <a href="https://www.nmc.org.in/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline">
                                    nmc.org.in <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>.
                            </span>
                        </p>
                    </section>

                    <section aria-labelledby="mbbs-title">
                        <h2 id="mbbs-title" className="text-xl font-bold">Revising a subject?</h2>
                        <p className="mt-2 text-muted-foreground">
                            The <Link href="/mbbs" className="font-medium text-primary hover:underline">MBBS subject hub</Link> links each of
                            the 19 subjects to its practice questions, calculators, diagrams and articles.
                        </p>
                    </section>
                </main>
            </div>
        </>
    );
}
