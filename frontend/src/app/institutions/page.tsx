import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Building2, Code2, GraduationCap, Mail, ShieldCheck, Users } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildGuideMetadata } from '@/components/GuideLayout';
import EmbedSnippet from '@/components/tools/EmbedSnippet';
import { PARTNERSHIP_CONTACT_HREF } from '@/lib/audienceHubs';
import { CALCULATORS } from '@/lib/medcalc/registry';
import { jsonLdString } from '@/lib/metadata';
import { siteName, siteUrl } from '@/lib/seo';

const TITLE = 'For medical colleges, coaching institutes and hospitals';
const DESCRIPTION = 'Free embeds of our medical calculators and the UPSC CMS question of the day for teaching websites, and partnerships for group access.';

export const metadata: Metadata = {
    ...buildGuideMetadata({ title: TITLE, description: DESCRIPTION, slug: 'institutions', path: '/institutions' }),
    keywords: ['medical college resources', 'coaching institute partnership', 'embed medical calculator', 'question of the day widget', 'medical education partnership'],
};

const PARTNERSHIPS = [
    { icon: Users, title: 'Group access for a batch or department',
      text: 'Accounts for a batch of students or a department, with terms agreed with each institution. Tell us how many learners and which exams.' },
    { icon: ShieldCheck, title: 'Faculty as medical reviewers',
      text: 'Doctors who check our articles before they are marked as reviewed. Our review process and what a reviewer signs off are set out in the medical review policy.' },
    { icon: GraduationCap, title: 'Teaching material and events',
      text: 'Question sets, case discussions or a scholarship test for your students. Tell us what you have in mind.' },
];

const FAQS = [
    { q: 'Is embedding free?', a: 'Yes, for teaching websites and blogs, as long as the link under the embed stays in place.' },
    { q: 'Do we need an account to embed?', a: 'No. Copy the code from the tool page or below, and paste it into your page.' },
    { q: 'Can we change what an embed shows?', a: 'No. The calculator or question appears as it is on our site, with its sources; send corrections through the contact page.' },
];

export default function InstitutionsPage() {
    const url = `${siteUrl}/institutions`;
    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'WebPage',
                name: TITLE,
                description: DESCRIPTION,
                url,
                inLanguage: 'en-IN',
                publisher: { '@type': 'Organization', name: siteName, url: siteUrl },
            },
            {
                '@type': 'FAQPage',
                mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
            },
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                    { '@type': 'ListItem', position: 2, name: 'Institutions', item: url },
                ],
            },
        ],
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'Institutions', path: '/institutions' }]} />
                </div>

                <header className="mx-auto max-w-5xl px-4 pb-6 pt-8 sm:px-6">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                        <Building2 className="h-3.5 w-3.5" aria-hidden="true" /> For institutions
                    </p>
                    <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Bring our tools and questions to your students</h1>
                    <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
                        Medical colleges, coaching institutes and hospitals can show our calculators and the daily UPSC CMS question
                        on their own websites today, free. For group access, faculty review or events, write to us.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                        <Link href={PARTNERSHIP_CONTACT_HREF} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                            <Mail className="h-4 w-4" aria-hidden="true" /> Talk to us
                        </Link>
                        <Link href="/tools" className="inline-flex items-center gap-1.5 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted/50">
                            Browse the tools <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </div>
                </header>

                <main className="mx-auto max-w-5xl space-y-12 px-4 pb-16 sm:px-6">
                    <section aria-labelledby="embed-title">
                        <h2 id="embed-title" className="flex items-center gap-2 text-2xl font-bold">
                            <Code2 className="h-6 w-6 text-primary" aria-hidden="true" /> Free today: embeds
                        </h2>
                        <p className="mt-2 max-w-3xl text-muted-foreground">
                            Every one of our {CALCULATORS.length} calculators and the question of the day can be placed on your page with
                            a few lines of HTML. Each embed shows its sources and a link back to its full page.
                        </p>
                        <div className="mt-5 grid gap-4 md:grid-cols-2">
                            <div className="rounded-2xl border border-border p-5">
                                <h3 className="font-semibold">The UPSC CMS question of the day</h3>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    A question from a past UPSC CMS paper with UPSC&apos;s official answer, new every day.{' '}
                                    <Link href="/daily-question" className="font-medium text-primary hover:underline">See it</Link>.
                                </p>
                                <div className="mt-3">
                                    <EmbedSnippet slug="daily-question" title="UPSC CMS question of the day" siteUrl={siteUrl} fullPath="/daily-question"
                                        height={560} label="Embed the question of the day" what="the daily question" />
                                </div>
                            </div>
                            <div className="rounded-2xl border border-border p-5">
                                <h3 className="font-semibold">Any calculator, for example the Glasgow Coma Scale</h3>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Every tool page has its own embed code under &ldquo;Embed this calculator&rdquo;.{' '}
                                    <Link href="/tools" className="font-medium text-primary hover:underline">All tools</Link>.
                                </p>
                                <div className="mt-3">
                                    <EmbedSnippet slug="glasgow-coma-scale-calculator" title="Glasgow Coma Scale calculator" siteUrl={siteUrl} />
                                </div>
                            </div>
                        </div>
                        <p className="mt-4 text-sm text-muted-foreground">
                            Students can also start from the <Link href="/mbbs" className="font-medium text-primary hover:underline">MBBS subject hub</Link>{' '}
                            or the <Link href="/interns" className="font-medium text-primary hover:underline">calculators for interns and residents</Link>.
                        </p>
                    </section>

                    <section aria-labelledby="partner-title">
                        <h2 id="partner-title" className="text-2xl font-bold">Partner with us</h2>
                        <ul className="mt-5 grid gap-4 md:grid-cols-3">
                            {PARTNERSHIPS.map(({ icon: Icon, title, text }) => (
                                <li key={title} className="rounded-2xl border border-border p-5">
                                    <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                                    <h3 className="mt-2 font-semibold">{title}</h3>
                                    <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                                </li>
                            ))}
                        </ul>
                        <p className="mt-4 text-sm text-muted-foreground">
                            Read the <Link href="/medical-review-policy" className="font-medium text-primary hover:underline">medical review policy</Link> and
                            the <Link href="/editorial-policy" className="font-medium text-primary hover:underline">editorial policy</Link>.
                        </p>
                        <Link href={PARTNERSHIP_CONTACT_HREF} className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                            <Mail className="h-4 w-4" aria-hidden="true" /> Write to us about a partnership
                        </Link>
                    </section>

                    <section aria-labelledby="faq-title">
                        <h2 id="faq-title" className="text-2xl font-bold">Questions</h2>
                        <div className="mt-3 divide-y divide-border rounded-xl border border-border">
                            {FAQS.map((f) => (
                                <details key={f.q} className="px-4 py-3">
                                    <summary className="cursor-pointer list-none font-semibold marker:hidden">{f.q}</summary>
                                    <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
                                </details>
                            ))}
                        </div>
                    </section>
                </main>
            </div>
        </>
    );
}
