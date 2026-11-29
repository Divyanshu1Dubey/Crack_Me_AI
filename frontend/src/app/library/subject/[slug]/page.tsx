import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, ClipboardList, Library, Search } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildGuideMetadata } from '@/components/GuideLayout';
import { ResourceGrid } from '@/components/library/ResourceCard';
import { jsonLdString } from '@/lib/metadata';
import { siteName, siteUrl } from '@/lib/seo';
import { LIBRARY_SUBJECTS, LIBRARY_SUBJECT_BY_SLUG, libraryResourcePath, librarySearchHref, librarySubjectPath } from '@/lib/libraryShared';
import { loadLibraryList } from '@/lib/libraryServer';

export const revalidate = 900;
export const dynamicParams = false;

export function generateStaticParams() {
    return LIBRARY_SUBJECTS.map((s) => ({ slug: s.slug }));
}

interface PageProps { params: Promise<{ slug: string }> }

const SHORT: Record<string, string> = {
    'forensic-medicine': 'Forensic medicine',
    'community-medicine': 'Community medicine (PSM)',
    ent: 'ENT',
    'research-methods': 'Research methods',
    anaesthesia: 'Anaesthesia',
};

/** Where to practise questions on the subject. */
function practiceLink(slug: string): { href: string; label: string } {
    if (slug === 'nursing') return { href: '/nursing', label: 'Nursing exam practice' };
    if (slug === 'research-methods') return { href: '/bcbr', label: 'BCBR practice questions' };
    return { href: `/mbbs#${slug}`, label: 'Practice questions and tools for this subject' };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { slug } = await params;
    const subject = LIBRARY_SUBJECT_BY_SLUG[slug];
    if (!subject) return {};
    const title = `${SHORT[slug] || subject.name}: free books and reviews`;
    const description = `Free ${subject.name.toLowerCase()} books, guidelines and open-access reviews, with their licences. ${subject.intro}`.slice(0, 158);
    return buildGuideMetadata({ title, description, slug: `library-${slug}`, path: librarySubjectPath(slug) });
}

export default async function LibrarySubjectPage({ params }: PageProps) {
    const { slug } = await params;
    const subject = LIBRARY_SUBJECT_BY_SLUG[slug];
    if (!subject) notFound();

    const [core, reviews] = await Promise.all([
        loadLibraryList({ subject: slug, category: 'book,chapter,guideline,study_material,syllabus', page_size: '12' }),
        loadLibraryList({ subject: slug, category: 'review,article', page_size: '24' }),
    ]);
    const total = (core?.count || 0) + (reviews?.count || 0);
    const url = `${siteUrl}${librarySubjectPath(slug)}`;
    const practice = practiceLink(slug);
    const listed = [...(core?.results || []), ...(reviews?.results || [])].slice(0, 20);

    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'CollectionPage', name: `${subject.name}: free books, guidelines and reviews`, description: subject.intro,
                url, inLanguage: 'en-IN', about: { '@type': 'Thing', name: subject.name },
                isPartOf: { '@type': 'CollectionPage', name: 'CrackCMS Library', url: `${siteUrl}/library` },
                publisher: { '@type': 'Organization', name: siteName, url: siteUrl },
                mainEntity: listed.length ? {
                    '@type': 'ItemList',
                    numberOfItems: listed.length,
                    itemListElement: listed.map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: `${siteUrl}${libraryResourcePath(r)}`, name: r.title })),
                } : undefined,
            },
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                    { '@type': 'ListItem', position: 2, name: 'Library', item: `${siteUrl}/library` },
                    { '@type': 'ListItem', position: 3, name: subject.name, item: url },
                ],
            },
        ],
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'Library', path: '/library' }, { name: subject.name, path: librarySubjectPath(slug) }]} />
                </div>
                <header className="mx-auto max-w-6xl px-4 pb-6 pt-8 sm:px-6">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                        <Library className="h-3.5 w-3.5" aria-hidden="true" /> Library · subject
                    </p>
                    <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{subject.name}: free books, guidelines and reviews</h1>
                    <p className="mt-3 max-w-3xl text-lg text-muted-foreground">{subject.intro}</p>
                    <div className="mt-5 flex flex-wrap gap-2">
                        <form action="/library/search" method="get" role="search" className="flex min-w-0 flex-1 gap-2 sm:max-w-md">
                            <input type="hidden" name="subject" value={slug} />
                            <label htmlFor="subject-q" className="sr-only">Search {subject.name}</label>
                            <input id="subject-q" name="q" type="search" placeholder={`Search ${subject.name.toLowerCase()}…`}
                                className="h-11 w-full rounded-xl border border-border bg-background px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
                            <button type="submit" aria-label="Search" className="inline-flex h-11 shrink-0 items-center rounded-xl bg-primary px-4 text-primary-foreground hover:opacity-90">
                                <Search className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </form>
                        <Link href={practice.href} className="inline-flex h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium hover:bg-muted/50">
                            <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" /> {practice.label}
                        </Link>
                    </div>
                    {total ? <p className="mt-3 text-sm text-muted-foreground">{total.toLocaleString('en-IN')} records in this subject.</p> : null}
                </header>

                <div className="mx-auto max-w-6xl space-y-10 px-4 pb-16 sm:px-6">
                    {!core && !reviews ? (
                        <p className="rounded-2xl border border-border p-6 text-muted-foreground">This subject could not be loaded just now. Please try again in a minute.</p>
                    ) : null}
                    {core?.results.length ? (
                        <section aria-labelledby="core-title">
                            <div className="flex flex-wrap items-end justify-between gap-2">
                                <h2 id="core-title" className="text-xl font-bold sm:text-2xl">Books and guidelines</h2>
                                {core.count > core.results.length ? (
                                    <Link href={librarySearchHref({ subject: slug, category: 'book,chapter,guideline,study_material,syllabus' })} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                                        All {core.count.toLocaleString('en-IN')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                    </Link>
                                ) : null}
                            </div>
                            <div className="mt-4"><ResourceGrid items={core.results} /></div>
                        </section>
                    ) : null}
                    {reviews?.results.length ? (
                        <section aria-labelledby="reviews-title">
                            <div className="flex flex-wrap items-end justify-between gap-2">
                                <div>
                                    <h2 id="reviews-title" className="text-xl font-bold sm:text-2xl">Open-access review articles</h2>
                                    <p className="mt-1 text-sm text-muted-foreground">Peer-reviewed reviews that are free to read, chosen from Europe PMC by how often they are cited.</p>
                                </div>
                                {reviews.count > reviews.results.length ? (
                                    <Link href={librarySearchHref({ subject: slug, category: 'review,article' })} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                                        All {reviews.count.toLocaleString('en-IN')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                    </Link>
                                ) : null}
                            </div>
                            <div className="mt-4"><ResourceGrid items={reviews.results} /></div>
                        </section>
                    ) : null}

                    <nav aria-label="Other subjects" className="border-t border-border pt-6">
                        <h2 className="text-sm font-semibold">Other subjects</h2>
                        <ul className="mt-3 flex flex-wrap gap-2">
                            {LIBRARY_SUBJECTS.filter((s) => s.slug !== slug).map((s) => (
                                <li key={s.slug}><Link href={librarySubjectPath(s.slug)} className="inline-flex rounded-full border border-border px-3 py-1 text-sm hover:bg-muted/50">{s.name}</Link></li>
                            ))}
                        </ul>
                    </nav>
                </div>
            </div>
        </>
    );
}
