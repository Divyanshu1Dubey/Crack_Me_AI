'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Loader2, MessageSquareWarning, RefreshCw, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { blogEditorialAPI, type BlogFeedbackReport } from '@/lib/blogAPI';
import { FEEDBACK_REASONS } from '@/lib/blogEditorial';
import { describeBlogError } from '../blogForm';

type Summary = { post: number; slug: string; title: string; yes: number; no: number; open: number };
const FILTERS = [
    { value: 'open', label: 'Open reports' },
    { value: 'no', label: 'Not helpful' },
    { value: 'yes', label: 'Helpful' },
    { value: 'all', label: 'All' },
] as const;

/** Readers' "Was this helpful?" answers and error reports (anonymous: no account, IP or e-mail is stored). */
export default function BlogFeedbackPage() {
    const router = useRouter();
    const { user, loading: authLoading, isAuthenticated } = useAuth();
    const isAdmin = !!user && (user.role === 'admin' || !!user.is_admin);
    const [filter, setFilter] = useState<(typeof FILTERS)[number]['value']>('open');
    const [items, setItems] = useState<BlogFeedbackReport[]>([]);
    const [summary, setSummary] = useState<Summary[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = filter === 'open' ? { resolved: 'false', helpful: 'false' }
                : filter === 'no' ? { helpful: 'false' } : filter === 'yes' ? { helpful: 'true' } : {};
            const [list, totals] = await Promise.all([blogEditorialAPI.feedback(params), blogEditorialAPI.feedbackSummary()]);
            const data = list.data;
            setItems(Array.isArray(data) ? data : data?.results ?? []);
            setSummary(totals.data ?? []);
        } catch (err) {
            setError(describeBlogError(err, 'loading reader feedback'));
        } finally {
            setLoading(false);
        }
    }, [filter]);

    useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

    const resolve = async (id: number) => {
        try {
            await blogEditorialAPI.resolveFeedback(id);
            await load();
        } catch (err) {
            setError(describeBlogError(err, 'marking the report handled'));
        }
    };

    if (authLoading) return <p className="p-6 [.page-container_&]:px-0 text-muted-foreground">Checking access…</p>;
    if (!isAuthenticated || !isAdmin) {
        return (
            <div className="mx-auto max-w-5xl px-4 py-12 [.page-container_&]:px-0 text-center text-foreground">
                <p className="mb-3 text-muted-foreground">You need admin access to view this page.</p>
                <Button onClick={() => router.push('/login?next=' + encodeURIComponent('/admin/blog/feedback'))}>Sign in</Button>
            </div>
        );
    }
    const reasonLabel = (value: string) => FEEDBACK_REASONS.find((r) => r.value === value)?.label ?? '';

    return (
        <div className="mx-auto max-w-7xl px-4 py-6 [.page-container_&]:p-0 text-foreground">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <MessageSquareWarning className="h-5 w-5 text-primary" aria-hidden="true" />
                    <h1 className="text-xl font-semibold">Reader feedback</h1>
                </div>
                <div className="flex gap-2">
                    <Link href="/admin/blog" className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent">
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Blog posts
                    </Link>
                    <Button variant="outline" size="sm" onClick={() => load()}><RefreshCw className="h-4 w-4" /> Refresh</Button>
                </div>
            </div>
            <p className="mb-4 text-xs text-muted-foreground">
                Answers to &quot;Was this article helpful?&quot; and &quot;Report an error&quot;. Fix what is wrong in the post
                (mark the history line as a Correction), then mark the report handled.
            </p>
            <div className="mb-3 flex flex-wrap gap-1.5">
                {FILTERS.map((f) => (
                    <button key={f.value} type="button" aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}
                        className={`rounded-full border px-3 py-1 text-xs ${filter === f.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent'}`}>
                        {f.label}
                    </button>
                ))}
            </div>
            {error ? <p className="mb-3 text-sm text-destructive" role="alert">{error}</p> : null}
            <div className="grid gap-4 lg:grid-cols-12">
                <ul className="space-y-2 lg:col-span-8">
                    {loading && items.length === 0 ? (
                        <li className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</li>
                    ) : items.length === 0 ? (
                        <li className="rounded-lg border border-border p-4 text-sm text-muted-foreground">Nothing here.</li>
                    ) : items.map((item) => (
                        <li key={item.id} className="rounded-lg border border-border p-3 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Link href={`/blog/${item.post_slug}`} target="_blank" className="font-semibold hover:underline">{item.post_title}</Link>
                                <span className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString('en-IN')}</span>
                            </div>
                            <p className="mt-1 flex flex-wrap items-center gap-1.5">
                                {item.helpful ? <Badge variant="success"><ThumbsUp className="mr-1 h-3 w-3" />Helpful</Badge>
                                    : <Badge variant="warning"><ThumbsDown className="mr-1 h-3 w-3" />Not helpful</Badge>}
                                {item.reason ? <Badge variant="outline">{reasonLabel(item.reason)}</Badge> : null}
                                {item.resolved ? <Badge variant="secondary">handled</Badge> : null}
                            </p>
                            {item.comment ? <p className="mt-2 whitespace-pre-line text-foreground/90">{item.comment}</p> : null}
                            {!item.resolved && (!item.helpful || item.comment) ? (
                                <div className="mt-2 flex flex-wrap gap-2">
                                    <Link href={`/admin/blog?edit=${encodeURIComponent(item.post_slug)}`} className="rounded-md border border-border px-2.5 py-1 text-xs hover:bg-accent">Edit post</Link>
                                    <Button size="sm" variant="outline" onClick={() => resolve(item.id)}><Check className="h-3.5 w-3.5" /> Mark handled</Button>
                                </div>
                            ) : null}
                        </li>
                    ))}
                </ul>
                <aside className="lg:col-span-4">
                    <h2 className="mb-2 text-sm font-semibold">By article</h2>
                    <table className="w-full text-xs">
                        <thead><tr className="text-left text-muted-foreground"><th className="py-1">Article</th><th>Yes</th><th>No</th><th>Open</th></tr></thead>
                        <tbody>
                            {summary.map((row) => (
                                <tr key={row.post} className="border-t border-border">
                                    <td className="py-1 pr-2"><Link href={`/blog/${row.slug}`} target="_blank" className="hover:underline">{row.title}</Link></td>
                                    <td>{row.yes}</td><td>{row.no}</td><td>{row.open}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </aside>
            </div>
        </div>
    );
}
