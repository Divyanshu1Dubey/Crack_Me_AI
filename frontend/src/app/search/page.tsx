import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { loadBlogCatalog, type BlogPost } from '@/lib/blog';
import { buildPageMetadata } from '@/lib/metadata';
import {
    MAX_QUERY_LENGTH,
    SITE_PAGES,
    articleDocs,
    diagramDocs,
    groupHits,
    searchSite,
    toolDocs,
} from '@/lib/siteSearch';

const PATH = '/search';

// Results pages are not indexed (thin, endless variants); the pages they point to are.
export const metadata: Metadata = buildPageMetadata({
    title: 'Search articles, tools and exam pages',
    description: 'Search CrackCMS articles, medical calculators, diagrams and exam pages for UPSC CMS, NEET PG, INI-CET and FMGE.',
    path: PATH,
    noindex: true,
});

const SUGGESTIONS = ['anion gap', 'UPSC CMS cut-off', 'sepsis', 'chi-square test', 'government doctor jobs', 'ECG', 'herd immunity', 'FMGE'];
const QUICK_LINKS = [
    { href: '/tools', label: 'All medical tools' },
    { href: '/blog', label: 'All articles' },
    { href: '/government-doctor-jobs/openings', label: 'Verified government doctor openings' },
    { href: '/daily-question', label: 'UPSC CMS question of the day' },
];

function queryOf(value: string | string[] | undefined): string {
    const raw = Array.isArray(value) ? value[0] : value;
    return (raw ?? '').slice(0, MAX_QUERY_LENGTH).trim();
}

/** Site search: published articles, tools, diagrams and the main pages (lib/siteSearch.ts). */
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
    const query = queryOf((await searchParams).q);
    let posts: BlogPost[] = [];
    if (query) {
        try {
            posts = await loadBlogCatalog();
        } catch {
            posts = [];   // articles are left out; tools and pages still answer
        }
    }
    const hits = query ? searchSite([...SITE_PAGES, ...toolDocs(), ...diagramDocs(), ...articleDocs(posts)], query) : [];
    const groups = groupHits(hits);
    const crumbs = [{ name: 'Search', path: PATH }];

    return (
        <div className="min-h-screen bg-background text-foreground">
            <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
                <Breadcrumbs items={crumbs} />
                <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Search CrackCMS</h1>
                <p className="mt-2 text-sm text-muted-foreground">Articles, medical calculators, diagrams and exam pages in one place.</p>

                <form role="search" action={PATH} method="get" className="mt-6 flex gap-2">
                    <label htmlFor="site-search" className="sr-only">Search</label>
                    <input id="site-search" type="search" name="q" defaultValue={query} maxLength={MAX_QUERY_LENGTH}
                        placeholder="e.g. anion gap, UPSC CMS cut-off, dengue"
                        className="min-w-0 flex-1 rounded-lg border border-border bg-background px-4 py-2.5 text-base" />
                    <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground">
                        <Search className="h-4 w-4" aria-hidden="true" /> Search
                    </button>
                </form>

                {query ? (
                    <p className="mt-4 text-sm text-muted-foreground" role="status">
                        {hits.length === 0 ? `No results for “${query}”.` : `${hits.length} result${hits.length === 1 ? '' : 's'} for “${query}”.`}
                    </p>
                ) : null}

                {groups.map((group) => (
                    <section key={group.kind} className="mt-8" aria-labelledby={`results-${group.kind}`}>
                        <h2 id={`results-${group.kind}`} className="text-lg font-bold">{group.label} <span className="text-sm font-normal text-muted-foreground">({group.hits.length})</span></h2>
                        <ul className="mt-3 space-y-3">
                            {group.hits.map((hit) => (
                                <li key={hit.href} className="rounded-xl border border-border bg-card p-4">
                                    <Link href={hit.href} className="font-semibold text-primary hover:underline">{hit.title}</Link>
                                    {hit.label ? <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{hit.label}</span> : null}
                                    {hit.description ? <p className="mt-1 text-sm text-muted-foreground">{hit.description}</p> : null}
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}

                {!query || hits.length === 0 ? (
                    <div className="mt-8 space-y-6 text-sm">
                        {query ? <p>Try fewer words, another spelling, or one of these searches:</p> : <p>Try one of these searches:</p>}
                        <ul className="flex flex-wrap gap-2">
                            {SUGGESTIONS.map((s) => (
                                <li key={s}>
                                    <Link href={`${PATH}?q=${encodeURIComponent(s)}`} className="inline-block rounded-full border border-border px-3 py-1 hover:bg-muted">{s}</Link>
                                </li>
                            ))}
                        </ul>
                        <ul className="space-y-1">
                            {QUICK_LINKS.map((l) => (
                                <li key={l.href}><Link href={l.href} className="font-medium text-primary underline">{l.label}</Link></li>
                            ))}
                        </ul>
                    </div>
                ) : null}
            </div>
        </div>
    );
}
