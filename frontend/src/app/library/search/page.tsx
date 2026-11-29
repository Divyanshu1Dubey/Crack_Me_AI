import type { Metadata } from 'next';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import AutoSubmitForm from '@/components/library/AutoSubmitForm';
import { ResourceGrid } from '@/components/library/ResourceCard';
import { buildCanonical } from '@/lib/metadata';
import {
    ACCESS_INFO, CATEGORY_LABELS, EXAM_LABELS, LIBRARY_SUBJECTS, LIBRARY_SUBJECT_BY_SLUG, librarySearchHref,
    type LibraryAccess, type LibraryCategory,
} from '@/lib/libraryShared';
import { loadLibraryFacets, loadLibraryList } from '@/lib/libraryServer';

export const metadata: Metadata = {
    title: 'Search the library',
    description: 'Search free medical books, guidelines and review articles by subject, exam, type, year and licence.',
    alternates: { canonical: buildCanonical('/library/search') },
    // Result pages are endless filter combinations: crawl the records, do not index the lists.
    robots: { index: false, follow: true },
};

const PARAMS = ['q', 'subject', 'category', 'exam', 'access', 'format', 'level', 'language', 'year_from', 'year_to',
    'author', 'publisher', 'downloadable', 'source', 'sort', 'page'] as const;
type Param = typeof PARAMS[number];

const SORTS: { value: string; label: string }[] = [
    { value: 'relevance', label: 'Best match' },
    { value: 'year', label: 'Newest publication' },
    { value: 'recent', label: 'Recently added' },
    { value: 'popular', label: 'Most read' },
    { value: 'title', label: 'Title A–Z' },
];
const PAGE_SIZE = 24;

function pick(raw: Record<string, string | string[] | undefined>): Partial<Record<Param, string>> {
    const out: Partial<Record<Param, string>> = {};
    for (const key of PARAMS) {
        const value = raw[key];
        const text = (Array.isArray(value) ? value[0] : value || '').trim().slice(0, 200);
        if (text) out[key] = text;
    }
    return out;
}

const selectClass = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm';

export default async function LibrarySearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const params = pick(await searchParams);
    const page = Math.max(1, Number.parseInt(params.page || '1', 10) || 1);
    const query: Record<string, string> = { ...params, page: String(page), page_size: String(PAGE_SIZE) } as Record<string, string>;
    const { page: _page, sort: _sort, ...facetQuery } = params;
    void _page; void _sort;
    const [list, facets] = await Promise.all([
        loadLibraryList(query, { cached: false }),
        loadLibraryFacets(facetQuery as Record<string, string>, { cached: false }),
    ]);

    const active: { key: Param; label: string }[] = [];
    if (params.q) active.push({ key: 'q', label: `“${params.q}”` });
    if (params.subject) active.push({ key: 'subject', label: LIBRARY_SUBJECT_BY_SLUG[params.subject]?.name || params.subject });
    if (params.category) active.push({ key: 'category', label: params.category.split(',').map((c) => CATEGORY_LABELS[c as LibraryCategory] || c).join(' or ') });
    if (params.exam) active.push({ key: 'exam', label: EXAM_LABELS[params.exam] || params.exam });
    if (params.access) active.push({ key: 'access', label: params.access.split(',').map((a) => ACCESS_INFO[a as LibraryAccess]?.label || a).join(' or ') });
    if (params.year_from || params.year_to) active.push({ key: 'year_from', label: `${params.year_from || '…'}–${params.year_to || '…'}` });
    if (params.downloadable) active.push({ key: 'downloadable', label: 'Downloadable' });
    if (params.author) active.push({ key: 'author', label: `Author: ${params.author}` });
    if (params.publisher) active.push({ key: 'publisher', label: `Publisher: ${params.publisher}` });
    if (params.source) active.push({ key: 'source', label: `Source: ${params.source}` });

    const without = (key: Param) => {
        const next: Record<string, string> = { ...params } as Record<string, string>;
        delete next[key];
        if (key === 'year_from') delete next.year_to;
        delete next.page;
        return librarySearchHref(next);
    };
    const pageHref = (n: number) => librarySearchHref({ ...params, page: n > 1 ? n : undefined });

    return (
        <div className="min-h-screen bg-background text-foreground">
            <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
                <Breadcrumbs items={[{ name: 'Library', path: '/library' }, { name: 'Search', path: '/library/search' }]} />
            </div>
            <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">
                <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Search the library</h1>

                <AutoSubmitForm action="/library/search" className="mt-4 space-y-3">
                    <div className="flex gap-2" role="search">
                        <label htmlFor="q" className="sr-only">Search words</label>
                        <input id="q" name="q" type="search" defaultValue={params.q || ''} placeholder="Title, topic or author"
                            className="h-11 w-full rounded-xl border border-border bg-background px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
                        <button type="submit" className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground hover:opacity-90">
                            <Search className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Search</span>
                        </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-7">
                        <label className="text-xs text-muted-foreground">Subject
                            <select name="subject" defaultValue={params.subject || ''} className={selectClass}>
                                <option value="">All subjects</option>
                                {LIBRARY_SUBJECTS.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
                            </select>
                        </label>
                        <label className="text-xs text-muted-foreground">Type
                            <select name="category" defaultValue={params.category || ''} className={selectClass}>
                                <option value="">All types</option>
                                <option value="book,chapter">Books and chapters</option>
                                {(['guideline', 'review', 'article', 'study_material', 'syllabus', 'web'] as LibraryCategory[]).map((c) => (
                                    <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
                                ))}
                            </select>
                        </label>
                        <label className="text-xs text-muted-foreground">Exam
                            <select name="exam" defaultValue={params.exam || ''} className={selectClass}>
                                <option value="">All exams</option>
                                {Object.entries(EXAM_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                        </label>
                        <label className="text-xs text-muted-foreground">Licence
                            <select name="access" defaultValue={params.access || ''} className={selectClass}>
                                <option value="">Any licence</option>
                                <option value="download,public_domain">Open licence (may share)</option>
                                <option value="open_access">Free to read (non-commercial)</option>
                                <option value="external">Free at the source</option>
                            </select>
                        </label>
                        <label className="text-xs text-muted-foreground">From year
                            <input name="year_from" type="number" inputMode="numeric" min={1900} max={2100} defaultValue={params.year_from || ''} className={selectClass} />
                        </label>
                        <label className="text-xs text-muted-foreground">To year
                            <input name="year_to" type="number" inputMode="numeric" min={1900} max={2100} defaultValue={params.year_to || ''} className={selectClass} />
                        </label>
                        <label className="text-xs text-muted-foreground">Sort
                            <select name="sort" defaultValue={params.sort || 'relevance'} className={selectClass}>
                                {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                            </select>
                        </label>
                    </div>
                    <label className="inline-flex items-center gap-2 text-sm">
                        <input type="checkbox" name="downloadable" value="1" defaultChecked={Boolean(params.downloadable)} className="h-4 w-4" />
                        Only items we can offer as a download
                    </label>
                </AutoSubmitForm>

                {active.length ? (
                    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Active filters">
                        {active.map((a) => (
                            <li key={a.key}>
                                <Link href={without(a.key)} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-sm text-primary hover:bg-primary/15">
                                    {a.label} <X className="h-3.5 w-3.5" aria-label="Remove filter" />
                                </Link>
                            </li>
                        ))}
                        <li><Link href="/library/search" className="inline-flex px-2 py-1 text-sm text-muted-foreground underline">Clear all</Link></li>
                    </ul>
                ) : null}

                <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_220px]">
                    <section aria-label="Results">
                        {!list ? (
                            <p className="rounded-2xl border border-border p-6 text-muted-foreground">Search is not available just now. Please try again in a minute.</p>
                        ) : list.count === 0 ? (
                            <div className="rounded-2xl border border-border p-6">
                                <p className="font-medium">Nothing matches these filters.</p>
                                <p className="mt-1 text-sm text-muted-foreground">Try fewer words, another spelling (anaemia or anemia), or remove a filter.</p>
                            </div>
                        ) : (
                            <>
                                <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
                                    {list.count.toLocaleString('en-IN')} {list.count === 1 ? 'record' : 'records'}
                                    {list.pages > 1 ? ` · page ${list.page} of ${list.pages.toLocaleString('en-IN')}` : ''}
                                </p>
                                <ResourceGrid items={list.results} />
                                {list.pages > 1 ? (
                                    <nav aria-label="Pages" className="mt-6 flex items-center justify-between gap-2">
                                        {page > 1 ? <Link href={pageHref(page - 1)} rel="prev" className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50">← Previous</Link> : <span />}
                                        {page < list.pages ? <Link href={pageHref(page + 1)} rel="next" className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50">Next →</Link> : <span />}
                                    </nav>
                                ) : null}
                            </>
                        )}
                    </section>

                    {facets && facets.total > 0 ? (
                        <aside aria-label="Refine" className="space-y-5 text-sm">
                            {[
                                { title: 'Type', key: 'category' as const, items: facets.category },
                                { title: 'Licence', key: 'access' as const, items: facets.access },
                                { title: 'Subject', key: 'subject' as const, items: facets.subject.slice(0, 12) },
                            ].map((group) => group.items.length ? (
                                <div key={group.title}>
                                    <h2 className="font-semibold">{group.title}</h2>
                                    <ul className="mt-1.5 space-y-1">
                                        {group.items.map((item) => (
                                            <li key={item.value}>
                                                <Link href={librarySearchHref({ ...params, [group.key]: item.value, page: undefined })}
                                                    className="flex justify-between gap-2 rounded px-1 py-0.5 hover:bg-muted/50">
                                                    <span>{group.key === 'access' ? ACCESS_INFO[item.value as LibraryAccess]?.label || item.label : item.label}</span>
                                                    <span className="text-muted-foreground">{item.count.toLocaleString('en-IN')}</span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ) : null)}
                        </aside>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
