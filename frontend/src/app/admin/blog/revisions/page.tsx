'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, ExternalLink, GitCompare, Loader2, RefreshCw, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BlogArticle } from '@/components/blog/BlogArticle';
import { useAuth } from '@/lib/auth';
import {
    blogAPI,
    blogApiOrigin,
    blogEditorialAPI,
    type BlogRevisionDetail,
    type BlogRevisionRow,
    type RevisionContent,
    type RevisionStatus,
} from '@/lib/blogAPI';
import { defaultApplyNote } from '@/lib/blogEditorial';
import { describeBlogError } from '../blogForm';

const FILTERS: { value: RevisionStatus | ''; label: string }[] = [
    { value: 'proposed', label: 'Proposed' },
    { value: 'applied', label: 'Applied' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'reverted', label: 'Reverted' },
    { value: '', label: 'All' },
];
type RevisionKind = '' | 'new' | 'rewrite';
const KINDS: { value: RevisionKind; label: string }[] = [
    { value: '', label: 'All kinds' },
    { value: 'new', label: 'New articles' },
    { value: 'rewrite', label: 'Rewrites' },
];

function rowsOf<T>(data: { results: T[] } | T[] | undefined): T[] {
    return Array.isArray(data) ? data : data?.results ?? [];
}

/**
 * Proposed revisions of blog articles (blog_engine.editorial): the bundled research rewrites and editors'
 * proposals. Nothing reaches readers until an admin reads one here and applies it; applying keeps the previous
 * text (Revert) and adds a public revision-history line.
 */
export default function BlogRevisionsPage() {
    const router = useRouter();
    const { user, loading: authLoading, isAuthenticated } = useAuth();
    const isAdmin = !!user && (user.role === 'admin' || !!user.is_admin);

    const [filter, setFilter] = useState<RevisionStatus | ''>('proposed');
    const [kind, setKind] = useState<RevisionKind>('');
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [rows, setRows] = useState<BlogRevisionRow[]>([]);
    const [count, setCount] = useState(0);
    const [counts, setCounts] = useState<Partial<Record<RevisionStatus, number>>>({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [selected, setSelected] = useState<number | null>(null);
    const [detail, setDetail] = useState<BlogRevisionDetail | null>(null);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [view, setView] = useState<'proposed' | 'current'>('proposed');
    const [note, setNote] = useState('');
    const [confirmRead, setConfirmRead] = useState(false);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const seq = useRef(0);

    const loadList = useCallback(async () => {
        const mine = ++seq.current;
        setLoading(true);
        setError(null);
        try {
            const [list, totals] = await Promise.all([
                blogEditorialAPI.revisions({ status: filter || undefined, search: search || undefined, kind: kind || undefined }),
                blogEditorialAPI.revisionCounts(),
            ]);
            if (mine !== seq.current) return;
            const data = list.data;
            const results = rowsOf(data);
            setRows(results);
            setCount(Array.isArray(data) ? data.length : Number(data?.count ?? results.length));
            setCounts(totals.data ?? {});
        } catch (err) {
            if (mine === seq.current) setError(describeBlogError(err, 'loading the revisions'));
        } finally {
            if (mine === seq.current) setLoading(false);
        }
    }, [filter, search, kind]);

    useEffect(() => { if (isAdmin) loadList(); }, [isAdmin, loadList]);
    useEffect(() => {
        const t = window.setTimeout(() => setSearch(searchInput.trim()), 350);
        return () => window.clearTimeout(t);
    }, [searchInput]);

    useEffect(() => {
        if (selected === null) { setDetail(null); return; }
        let current = true;
        setDetailError(null);
        setDetail(null);
        setConfirmRead(false);
        setView('proposed');
        blogEditorialAPI.revision(selected)
            .then((res) => {
                if (!current) return;
                setDetail(res.data);
                setNote(res.data.status === 'proposed' ? defaultApplyNote(res.data) : '');
            })
            .catch((err) => { if (current) setDetailError(describeBlogError(err, 'opening the revision')); });
        return () => { current = false; };
    }, [selected]);

    const decide = async (action: 'apply' | 'reject' | 'revert') => {
        if (!detail) return;
        setBusy(true);
        setNotice(null);
        try {
            const res = await blogEditorialAPI[action](detail.id, note.trim());
            let refreshed = false;
            if (action !== 'reject') {
                try { await blogAPI.revalidate([res.data.post_slug]); refreshed = true; } catch { /* follows within ~10 min */ }
            }
            const done = { apply: 'Applied', reject: 'Rejected', revert: 'Reverted' }[action];
            const followUp = action === 'reject' ? ''
                : !res.data.post_is_published ? ' The post is still an unpublished draft: publish it from Blog posts after its review.'
                    : refreshed ? ' The live article shows it now.' : ' The live article follows within about 10 minutes.';
            setNotice(`${done}: “${res.data.post_title}”.${followUp}`);
            // Move on to the next proposal in the list.
            const index = rows.findIndex((r) => r.id === detail.id);
            const next = rows.slice(index + 1).find((r) => r.status === 'proposed') ?? rows.find((r) => r.status === 'proposed' && r.id !== detail.id);
            await loadList();
            setSelected(filter === 'proposed' ? next?.id ?? null : detail.id);
        } catch (err) {
            setNotice(describeBlogError(err, `${action === 'apply' ? 'applying' : action === 'reject' ? 'rejecting' : 'reverting'} the revision`));
        } finally {
            setBusy(false);
        }
    };

    if (authLoading) return <p className="p-6 [.page-container_&]:px-0 text-muted-foreground">Checking access…</p>;
    if (!isAuthenticated || !isAdmin) {
        return (
            <div className="mx-auto max-w-5xl px-4 py-12 [.page-container_&]:px-0 text-center text-foreground">
                <p className="mb-3 text-muted-foreground">You need admin access to view this page.</p>
                <Button onClick={() => router.push('/login?next=' + encodeURIComponent('/admin/blog/revisions'))}>Sign in</Button>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-7xl px-4 py-6 [.page-container_&]:p-0 text-foreground">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                    <GitCompare className="h-5 w-5 text-primary" aria-hidden="true" />
                    <h1 className="text-xl font-semibold">Proposed revisions</h1>
                    <span className="text-xs text-muted-foreground">
                        {counts.proposed ?? 0} proposed · {counts.applied ?? 0} applied · {counts.rejected ?? 0} rejected
                    </span>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link href="/admin/blog" className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent">
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Blog posts
                    </Link>
                    <Button variant="outline" size="sm" onClick={() => loadList()} aria-label="Refresh">
                        <RefreshCw className="h-4 w-4" /> Refresh
                    </Button>
                </div>
            </div>
            <p className="mb-4 text-xs text-muted-foreground">
                Rewrites of existing articles and the text of new articles wait here; nothing changes on the site until you
                apply one. Read the proposed article, open its sources and check the writer&apos;s notes first. Applying keeps
                the current text (you can revert while nobody has edited the article since) and adds your note to the
                article&apos;s public revision history. A new article lands in its unpublished draft: publish it from Blog
                posts once it has been reviewed. A doctor&apos;s review is recorded separately, per article, and only after a
                real review.
            </p>
            {notice ? <p className="mb-3 rounded-md border border-border bg-muted px-3 py-2 text-sm" role="status">{notice}</p> : null}

            <div className="mb-3 flex flex-wrap items-center gap-1.5">
                {FILTERS.map((f) => (
                    <button key={f.value || 'all'} type="button" aria-pressed={filter === f.value} onClick={() => { setFilter(f.value); setSelected(null); }}
                        className={`rounded-full border px-3 py-1 text-xs ${filter === f.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent'}`}>
                        {f.label}{f.value && typeof counts[f.value] === 'number' ? <span className="opacity-75"> {counts[f.value]}</span> : null}
                    </button>
                ))}
                <label className="text-xs">
                    <span className="sr-only">Kind of revision</span>
                    <select value={kind} onChange={(e) => { setKind(e.target.value as RevisionKind); setSelected(null); }}
                        className="rounded-md border border-border bg-background px-2 py-1.5 text-xs" data-revision-kind>
                        {KINDS.map((k) => <option key={k.value || 'all'} value={k.value}>{k.label}</option>)}
                    </select>
                </label>
                <label className="ml-auto min-w-[12rem] flex-1 sm:max-w-xs">
                    <span className="sr-only">Search revisions</span>
                    <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search title or slug"
                        className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm" />
                </label>
            </div>
            {error ? <p className="mb-3 text-sm text-destructive" role="alert">{error}</p> : null}

            <div className="grid gap-4 lg:grid-cols-12">
                <ol className="space-y-2 lg:col-span-4" aria-label="Revisions" data-revisions={count}>
                    {loading && rows.length === 0 ? (
                        <li className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</li>
                    ) : rows.length === 0 ? (
                        <li className="rounded-lg border border-border p-4 text-sm text-muted-foreground">No revisions here.</li>
                    ) : rows.map((row) => (
                        <li key={row.id}>
                            <button type="button" onClick={() => setSelected(row.id)} aria-current={selected === row.id}
                                className={`w-full rounded-lg border p-3 text-left text-sm ${selected === row.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-accent'}`}>
                                <span className="block font-semibold text-foreground">{row.title}</span>
                                <span className="mt-1 block text-xs text-muted-foreground">
                                    {row.post_category} · {row.post_word_count} → {row.word_count} words · {row.references_count} references
                                </span>
                                <span className="mt-1 flex flex-wrap gap-1">
                                    <Badge variant={row.status === 'proposed' ? 'warning' : row.status === 'applied' ? 'success' : 'secondary'}>{row.status}</Badge>
                                    {row.is_new_article ? <Badge variant="default">new article</Badge> : null}
                                    {row.ai_assisted ? <Badge variant="outline">AI-assisted</Badge> : null}
                                    {!row.post_is_published ? <Badge variant="secondary">draft post</Badge> : null}
                                </span>
                            </button>
                        </li>
                    ))}
                </ol>

                <section className="min-w-0 lg:col-span-8" aria-label="Revision">
                    {selected === null ? (
                        <p className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">Choose a revision to read it.</p>
                    ) : detailError ? (
                        <p className="text-sm text-destructive" role="alert">{detailError}</p>
                    ) : !detail ? (
                        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Opening…</p>
                    ) : (
                        <RevisionDetail detail={detail} view={view} setView={setView} note={note} setNote={setNote}
                            confirmRead={confirmRead} setConfirmRead={setConfirmRead} busy={busy} decide={decide} />
                    )}
                </section>
            </div>
        </div>
    );
}

function Field({ label, current, proposed }: { label: string; current: string; proposed: string }) {
    const changed = current.trim() !== proposed.trim();
    return (
        <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-md border border-border bg-muted/30 p-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}: now</p>
                <p className="mt-1 text-sm">{current || <em className="text-muted-foreground">empty</em>}</p>
            </div>
            <div className={`rounded-md border p-2 ${changed ? 'border-primary/40 bg-primary/5' : 'border-border bg-muted/30'}`}>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}: proposed{changed ? '' : ' (unchanged)'}</p>
                <p className="mt-1 text-sm">{proposed}</p>
            </div>
        </div>
    );
}

function ArticleView({ content }: { content: RevisionContent }) {
    return (
        <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
            <h2 className="text-2xl font-black tracking-tight">{content.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{content.excerpt}</p>
            <div className="mt-6">
                <BlogArticle markdown={content.body} imageOrigin={blogApiOrigin()} />
            </div>
            {content.faqs.length > 0 ? (
                <div className="mt-8">
                    <h3 className="text-lg font-bold">FAQs ({content.faqs.length})</h3>
                    <dl className="mt-2 space-y-3 text-sm">
                        {content.faqs.map((f, i) => (
                            <div key={i}><dt className="font-semibold">{f.q}</dt><dd className="text-muted-foreground">{f.a}</dd></div>
                        ))}
                    </dl>
                </div>
            ) : null}
            <div className="mt-8">
                <h3 className="text-lg font-bold">References ({content.references.length})</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                    {content.references.map((r, i) => (
                        <li key={i}>{r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{r.label}</a> : r.label}</li>
                    ))}
                </ol>
            </div>
        </div>
    );
}

interface DetailProps {
    detail: BlogRevisionDetail;
    view: 'proposed' | 'current';
    setView: (v: 'proposed' | 'current') => void;
    note: string;
    setNote: (v: string) => void;
    confirmRead: boolean;
    setConfirmRead: (v: boolean) => void;
    busy: boolean;
    decide: (action: 'apply' | 'reject' | 'revert') => void;
}

function RevisionDetail({ detail, view, setView, note, setNote, confirmRead, setConfirmRead, busy, decide }: DetailProps) {
    const proposed = detail.content;
    const current = detail.current;
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">/blog/{detail.post_slug} · {detail.source || 'editor'} · proposed {new Date(detail.created_at).toLocaleDateString('en-IN')}</p>
                    <p className="text-sm">{detail.post_word_count} words now → <strong>{detail.word_count}</strong> proposed · {detail.references_count} references · {detail.faqs_count} FAQs</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {detail.post_is_published ? (
                        <a href={`/blog/${detail.post_slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-accent">
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Live article
                        </a>
                    ) : (
                        <span className="inline-flex items-center rounded-md border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground">Unpublished draft</span>
                    )}
                    <Link href={`/admin/blog?edit=${encodeURIComponent(detail.post_slug)}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-accent">
                        Edit post
                    </Link>
                </div>
            </div>

            {detail.ai_assisted ? (
                <p className="flex items-start gap-2 rounded-md border border-violet-500/30 bg-violet-500/5 p-3 text-xs text-muted-foreground">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" aria-hidden="true" />
                    Drafted with AI-assisted research from the sources below. After you apply it the article says
                    &quot;AI-assisted research, edited by the CrackCMS team&quot;. Check facts that guidelines revise (doses, cut-offs, schedules).
                </p>
            ) : null}
            {detail.notes ? (
                <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">Writer&apos;s notes: check before applying</p>
                    <p className="mt-1 whitespace-pre-line">{detail.notes}</p>
                </div>
            ) : null}
            {detail.sources_checked.length > 0 ? (
                <details className="rounded-md border border-border p-3 text-sm">
                    <summary className="cursor-pointer font-semibold">Sources the writer opened ({detail.sources_checked.length})</summary>
                    <ul className="mt-2 space-y-1 break-all text-xs">
                        {detail.sources_checked.map((url) => (
                            <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{url}</a></li>
                        ))}
                    </ul>
                </details>
            ) : null}

            <Field label="Title" current={current.title} proposed={proposed.title} />
            <Field label="Description" current={current.description} proposed={proposed.description} />
            <Field label="Excerpt" current={current.excerpt} proposed={proposed.excerpt} />

            <div className="flex gap-1.5" role="tablist" aria-label="Article version">
                {(['proposed', 'current'] as const).map((v) => (
                    <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}
                        className={`rounded-full border px-3 py-1 text-xs ${view === v ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent'}`}>
                        {v === 'proposed' ? `Proposed article (${detail.word_count} words)` : `Current article (${detail.post_word_count} words)`}
                    </button>
                ))}
            </div>
            <ArticleView content={view === 'proposed' ? proposed : current} />

            <div className="rounded-xl border border-border bg-card p-4">
                {detail.status === 'proposed' ? (
                    <>
                        <label className="block text-sm">
                            <span className="font-semibold">Revision-history note</span>
                            <span className="block text-xs text-muted-foreground">Shown on the article when you apply; kept with the revision when you reject.</span>
                            <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} rows={2}
                                className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
                        </label>
                        <label className="mt-3 flex items-start gap-2 text-sm">
                            <input type="checkbox" className="mt-1 accent-primary" checked={confirmRead} onChange={(e) => setConfirmRead(e.target.checked)} />
                            <span>I have read the proposed article and checked that its references support it. (This is not a medical review.)</span>
                        </label>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <Button onClick={() => decide('apply')} disabled={busy || !confirmRead} data-revision-action="apply">
                                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Apply to the article
                            </Button>
                            <Button variant="outline" onClick={() => decide('reject')} disabled={busy} data-revision-action="reject">
                                <XCircle className="h-4 w-4" /> Reject
                            </Button>
                        </div>
                    </>
                ) : (
                    <>
                        <p className="text-sm">
                            <strong className="capitalize">{detail.status}</strong>
                            {detail.decided_at ? ` on ${new Date(detail.decided_at).toLocaleString('en-IN')}` : ''}
                            {detail.decided_by_name ? ` by ${detail.decided_by_name}` : ''}
                            {detail.decision_note ? ` · “${detail.decision_note}”` : ''}
                        </p>
                        {detail.status === 'applied' ? (
                            <div className="mt-3 flex flex-wrap items-end gap-2">
                                <label className="min-w-0 flex-1 text-sm">
                                    <span className="text-xs text-muted-foreground">Revert note (shown in the revision history)</span>
                                    <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} placeholder="Reverted to the previous version of the article."
                                        className="mt-1 w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm" />
                                </label>
                                <Button variant="outline" onClick={() => decide('revert')} disabled={busy} data-revision-action="revert">
                                    <RotateCcw className="h-4 w-4" /> Revert
                                </Button>
                            </div>
                        ) : null}
                    </>
                )}
            </div>
        </div>
    );
}
