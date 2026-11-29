import type { Metadata } from 'next';
import Link from 'next/link';
import { siteName, siteUrl } from '@/lib/seo';
import { jsonLdString, pageTitle, DEFAULT_OG_IMAGES } from '@/lib/metadata';
import Breadcrumbs from '@/components/Breadcrumbs';
import { ArrowLeft, CalendarDays, FileText, ShieldCheck } from 'lucide-react';

interface LegalLayoutProps {
    title: string;
    description: string;
    lastUpdated: string;
    effectiveDate?: string;
    canonical: string;
    children: React.ReactNode;
    /** Schema.org @type — e.g. PrivacyPolicy, TermsOfService, MedicalWebPage */
    schemaType?: string;
    /** Hero pill text. Defaults to "Legal & Policy"; /about passes its own. */
    badge?: string;
    /** Rendered after the prose body, outside `.legal-content`, so buttons
     *  and cards there are not restyled by the prose link rules. */
    after?: React.ReactNode;
}

const RELATED_LINKS = [
    { href: '/about', label: 'About CrackCMS →' },
    { href: '/contact', label: 'Contact support →' },
    { href: '/subscription', label: 'Premium plans →' },
    { href: '/register', label: 'Create a free account →' },
];

/**
 * Shared layout for legal/policy pages. Renders an SEO-optimised article
 * with breadcrumb, last-updated timestamp, and inline JSON-LD Article
 * schema so each policy page ranks for its target query.
 */
export function buildLegalMetadata({
    title,
    description,
    canonical,
}: Pick<LegalLayoutProps, 'title' | 'description' | 'canonical'>): Metadata {
    return {
        // The root template appends " | CrackCMS": an own suffix is dropped, a title that names the brand renders once.
        title: pageTitle(title),
        description,
        alternates: {
            canonical,
            languages: {
                'en-IN': canonical,
                'x-default': canonical,
            },
        },
        openGraph: {
            images: DEFAULT_OG_IMAGES,
            type: 'article',
            url: canonical,
            title,
            description,
            siteName,
        },
        twitter: {
            card: 'summary',
            title,
            description,
        },
        robots: {
            index: true,
            follow: true,
            googleBot: { index: true, follow: true, 'max-snippet': -1, 'max-image-preview': 'large' },
        },
    };
}

export function LegalLayout({
    title,
    description,
    lastUpdated,
    effectiveDate,
    canonical,
    children,
    schemaType = 'WebPage',
    badge = 'Legal & Policy',
    after,
}: LegalLayoutProps) {
    const articleSchema = {
        '@context': 'https://schema.org',
        '@type': schemaType,
        headline: title,
        description,
        url: `${siteUrl}${canonical}`,
        inLanguage: 'en-IN',
        datePublished: effectiveDate || lastUpdated,
        dateModified: lastUpdated,
        author: { '@type': 'Organization', name: siteName, url: siteUrl },
        publisher: {
            '@type': 'Organization',
            name: siteName,
            url: siteUrl,
            logo: { '@type': 'ImageObject', url: `${siteUrl}/cms-circle-logo.png` },
        },
        mainEntityOfPage: { '@type': 'WebPage', '@id': `${siteUrl}${canonical}` },
        breadcrumb: {
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                { '@type': 'ListItem', position: 2, name: title, item: `${siteUrl}${canonical}` },
            ],
        },
    };

    return (
        <div className="min-h-screen bg-background text-foreground">
            <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">
                {/* Breadcrumbs adds the "Home" crumb itself. */}
                <Breadcrumbs items={[
                    { name: title.replace(/ — .*/, ''), path: canonical },
                ]} />
            </div>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(articleSchema) }} />

            {/* Hero */}
            <section className="border-b border-border bg-linear-to-br from-primary/8 via-background to-accent/10">
                <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
                    {/* flex + w-fit (not inline-flex) so the pill drops to its own
                        line and mb-6 actually separates them. */}
                    <Link
                        href="/"
                        className="flex w-fit items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground mb-6"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" /> Back to home
                    </Link>
                    <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                        <ShieldCheck className="h-3.5 w-3.5" /> {badge}
                    </div>
                    <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl md:text-5xl">
                        {title}
                    </h1>
                    <p className="mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
                        {description}
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="h-3.5 w-3.5" /> Last updated: <strong className="text-foreground">{lastUpdated}</strong>
                        </span>
                        {effectiveDate && (
                            <span className="inline-flex items-center gap-1.5">
                                <FileText className="h-3.5 w-3.5" /> Effective: <strong className="text-foreground">{effectiveDate}</strong>
                            </span>
                        )}
                    </div>
                </div>
            </section>

            {/* Body */}
            <article className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
                <div className="prose prose-slate max-w-none dark:prose-invert legal-content">
                    {children}
                </div>

                {after}

                {/* Related links — internal linking for SEO (never the page itself) */}
                <aside className="mt-16 rounded-2xl border border-border bg-card p-6 sm:p-8">
                    <h2 className="text-lg font-bold">Related resources</h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Continue exploring CrackCMS — a free study desk for MBBS graduates sitting UPSC CMS, NEET PG and similar exams.
                    </p>
                    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                        {RELATED_LINKS.filter((l) => l.href !== canonical).map((l) => (
                            <li key={l.href}>
                                <Link href={l.href} className="text-sm font-semibold text-primary hover:underline">{l.label}</Link>
                            </li>
                        ))}
                    </ul>
                </aside>
            </article>
        </div>
    );
}
