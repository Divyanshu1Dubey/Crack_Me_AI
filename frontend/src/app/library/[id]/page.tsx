import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExternalLink, FileDown, ShieldCheck, ShieldQuestion } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import ResourceActions from '@/components/library/ResourceActions';
import { AccessBadge, ResourceGrid } from '@/components/library/ResourceCard';
import { buildCanonical, jsonLdString } from '@/lib/metadata';
import { defaultOgImage, siteName, siteUrl } from '@/lib/seo';
import {
    ACCESS_INFO, EXAM_LABELS, formatAuthors, libraryResourcePath, librarySearchHref, librarySubjectPath, parseResourceId,
    type LibraryDetail,
} from '@/lib/libraryShared';
import { loadLibraryResource } from '@/lib/libraryServer';

export const revalidate = 900;
export const dynamicParams = true;

export async function generateStaticParams() {
    return []; // rendered on first request, then cached (thousands of records)
}

interface PageProps { params: Promise<{ id: string }> }

const FREE_ACCESS = new Set(['download', 'public_domain', 'open_access', 'external']);

function describe(r: LibraryDetail): string {
    if (r.snippet) return r.snippet.slice(0, 158);
    const who = formatAuthors(r.authors, r.author_count, 2);
    const parts = [`${r.category_label}${who ? ` by ${who}` : ''}`, r.publisher, r.publication_year].filter(Boolean).join(', ');
    return `${parts}. ${ACCESS_INFO[r.access_status]?.label || ''}${r.licence ? ` (${r.licence})` : ''}, from ${r.source.name}.`.slice(0, 160);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { id } = await params;
    const pk = parseResourceId(id);
    const r = pk ? await loadLibraryResource(pk) : null;
    if (!r) return { title: 'Library record not found', robots: { index: false, follow: true } };
    const canonical = buildCanonical(libraryResourcePath(r));
    const title = r.title.length > 60 ? `${r.title.slice(0, 57).replace(/\s+\S*$/, '')}…` : r.title;
    const description = describe(r);
    return {
        title,
        description,
        alternates: { canonical },
        openGraph: {
            type: 'article', url: canonical, title: r.title, description, siteName,
            images: [{ url: r.cover_url || defaultOgImage, alt: r.title }],
        },
        twitter: { card: 'summary', title: r.title, description },
        // Records with our own text (curated, editor-checked, books and guidelines) are indexed; the thousands of
        // article records with only an abstract found elsewhere (or no text) are crawlable but not indexed.
        robots: r.indexable ? { index: true, follow: true } : { index: false, follow: true },
    };
}

function schemaType(category: string): string {
    if (category === 'book') return 'Book';
    if (category === 'chapter') return 'Chapter';
    if (category === 'review' || category === 'article') return 'ScholarlyArticle';
    return 'CreativeWork';
}

export default async function LibraryResourcePage({ params }: PageProps) {
    const { id } = await params;
    const pk = parseResourceId(id);
    const r = pk ? await loadLibraryResource(pk) : null;
    if (!r) notFound();

    const path = libraryResourcePath(r);
    const url = `${siteUrl}${path}`;
    const primarySubject = r.subjects[0];
    const access = ACCESS_INFO[r.access_status] || ACCESS_INFO.unverified;
    const isAbstract = r.category === 'review' || r.category === 'article';

    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': schemaType(r.category),
                name: r.title,
                url,
                sameAs: r.source_url || undefined,
                author: r.authors.slice(0, 20).map((name) => ({ '@type': 'Person', name })),
                publisher: r.publisher ? { '@type': 'Organization', name: r.publisher } : undefined,
                datePublished: r.publication_year ? String(r.publication_year) : undefined,
                inLanguage: r.language || 'en',
                license: r.licence_url || undefined,
                isAccessibleForFree: FREE_ACCESS.has(r.access_status) || undefined,
                identifier: [r.doi && `https://doi.org/${r.doi}`, r.isbn && `ISBN ${r.isbn}`].filter(Boolean),
                isbn: r.category === 'book' && r.isbn ? r.isbn : undefined,
                keywords: r.keywords.length ? r.keywords.join(', ') : undefined,
                abstract: isAbstract && r.description ? r.description.slice(0, 2000) : undefined,
                description: !isAbstract && r.description ? r.description.slice(0, 2000) : undefined,
                about: r.subjects.map((s) => ({ '@type': 'Thing', name: s.name })),
            },
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                    { '@type': 'ListItem', position: 2, name: 'Library', item: `${siteUrl}/library` },
                    ...(primarySubject ? [{ '@type': 'ListItem', position: 3, name: primarySubject.name, item: `${siteUrl}${librarySubjectPath(primarySubject.slug)}` }] : []),
                    { '@type': 'ListItem', position: primarySubject ? 4 : 3, name: r.title, item: url },
                ],
            },
        ],
    };

    const sourceHost = (() => {
        try { return new URL(r.source_url).hostname.replace(/^www\./, ''); } catch { return r.source.name; }
    })();

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[
                        { name: 'Library', path: '/library' },
                        ...(primarySubject ? [{ name: primarySubject.name, path: librarySubjectPath(primarySubject.slug) }] : []),
                        { name: r.title.length > 48 ? `${r.title.slice(0, 45)}…` : r.title, path },
                    ]} />
                </div>

                <article className="mx-auto grid max-w-5xl gap-8 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[1fr_320px]">
                    <div className="min-w-0 space-y-6">
                        <header>
                            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                                {r.category_label}{r.source.name ? ` · ${r.source.name}` : ''}
                            </p>
                            <h1 className="mt-2 text-2xl font-black leading-tight tracking-tight sm:text-3xl">{r.title}</h1>
                            {r.subtitle ? <p className="mt-1 text-lg text-muted-foreground">{r.subtitle}</p> : null}
                            {r.authors.length ? (
                                <p className="mt-3 text-sm">
                                    {r.authors.slice(0, 12).join(', ')}{r.authors.length > 12 ? ` and ${r.authors.length - 12} more` : ''}
                                </p>
                            ) : null}
                            <p className="mt-1 text-sm text-muted-foreground">
                                {[r.publisher, r.publication_year].filter(Boolean).join(' · ')}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                <AccessBadge access={r.access_status} licence={r.licence} />
                                {r.subjects.map((s) => (
                                    <Link key={s.slug} href={librarySubjectPath(s.slug)} className="rounded-full border border-border px-2.5 py-0.5 text-xs hover:bg-muted/50">{s.name}</Link>
                                ))}
                                {r.exams.map((e) => (
                                    <Link key={e} href={librarySearchHref({ exam: e })} className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-muted/50">{EXAM_LABELS[e] || e}</Link>
                                ))}
                            </div>
                        </header>

                        <div className="flex flex-wrap gap-2">
                            {r.source_url ? (
                                <a href={r.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted/50">
                                    <ExternalLink className="h-4 w-4" aria-hidden="true" /> Read at {sourceHost}
                                </a>
                            ) : null}
                            {r.source_pdf_url && !r.has_file ? (
                                <a href={r.source_pdf_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted/50">
                                    <FileDown className="h-4 w-4" aria-hidden="true" /> PDF at the source
                                </a>
                            ) : null}
                        </div>

                        <section aria-labelledby="licence-title" className="rounded-2xl border border-border p-4 sm:p-5">
                            <h2 id="licence-title" className="flex items-center gap-2 font-semibold">
                                {r.licence_verified ? <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" /> : <ShieldQuestion className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
                                What you may do with it
                            </h2>
                            <p className="mt-2 text-sm">{access.explain}</p>
                            <p className="mt-2 text-xs text-muted-foreground">
                                {r.licence ? <>Licence: {r.licence_url ? <a href={r.licence_url} target="_blank" rel="noopener noreferrer license" className="underline">{r.licence}</a> : r.licence}. </> : null}
                                {r.licence_verified ? 'Licence checked by our editors against the source.' : `Licence as stated by ${r.source.name}; our editors have not checked it yet.`}
                                {r.source.terms_url ? <> <a href={r.source.terms_url} target="_blank" rel="noopener noreferrer" className="underline">Source terms</a>.</> : null}
                            </p>
                            {r.attribution ? <p className="mt-2 text-xs text-muted-foreground">Credit: {r.attribution}</p> : null}
                        </section>

                        {r.description ? (
                            <section aria-labelledby="about-title">
                                <h2 id="about-title" className="text-lg font-bold">{isAbstract ? 'Abstract' : 'About this resource'}</h2>
                                <div className="mt-2 whitespace-pre-line text-[15px] leading-relaxed">{r.description}</div>
                                {isAbstract ? <p className="mt-2 text-xs text-muted-foreground">Abstract reproduced under its {r.licence || 'open'} licence.</p> : null}
                            </section>
                        ) : (
                            <p className="rounded-xl bg-muted/30 p-4 text-sm text-muted-foreground">
                                {r.access_status === 'metadata' ? 'Only the bibliographic details are listed here.' : `The ${isAbstract ? 'abstract and full text are' : 'full text is'} free to read at ${sourceHost}.`}
                            </p>
                        )}

                        {r.keywords.length ? (
                            <section aria-labelledby="keywords-title">
                                <h2 id="keywords-title" className="text-sm font-semibold">Keywords</h2>
                                <ul className="mt-2 flex flex-wrap gap-1.5">
                                    {r.keywords.map((k) => (
                                        <li key={k}><Link href={librarySearchHref({ q: k })} className="rounded-full bg-muted/50 px-2.5 py-0.5 text-xs hover:bg-muted">{k}</Link></li>
                                    ))}
                                </ul>
                            </section>
                        ) : null}

                        <dl className="grid gap-2 text-sm sm:grid-cols-2">
                            {r.doi ? <div><dt className="text-xs text-muted-foreground">DOI</dt><dd><a href={`https://doi.org/${r.doi}`} target="_blank" rel="noopener noreferrer" className="break-all underline">{r.doi}</a></dd></div> : null}
                            {r.pmid ? <div><dt className="text-xs text-muted-foreground">PubMed</dt><dd><a href={`https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/`} target="_blank" rel="noopener noreferrer" className="underline">{r.pmid}</a></dd></div> : null}
                            {r.pmcid ? <div><dt className="text-xs text-muted-foreground">PMC</dt><dd>{r.pmcid}</dd></div> : null}
                            {r.isbn ? <div><dt className="text-xs text-muted-foreground">ISBN</dt><dd>{r.isbn}</dd></div> : null}
                        </dl>
                    </div>

                    <aside className="space-y-6">
                        <ResourceActions
                            id={r.id}
                            path={path}
                            hasFile={r.has_file}
                            fileSize={r.file?.size ?? null}
                            filePages={r.file?.pages ?? null}
                            citation={r.citation}
                            aiSummary={r.ai_summary}
                            aiSummaryAllowed={r.ai_summary_allowed}
                        />
                    </aside>

                    {r.related.length ? (
                        <section aria-labelledby="related-title" className="lg:col-span-2">
                            <h2 id="related-title" className="text-xl font-bold">Related in the library</h2>
                            <div className="mt-4"><ResourceGrid items={r.related} /></div>
                        </section>
                    ) : null}
                </article>
            </div>
        </>
    );
}
