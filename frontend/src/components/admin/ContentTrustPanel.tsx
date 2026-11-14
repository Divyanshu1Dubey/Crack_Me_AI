'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { analyticsAPI } from '@/lib/api';

/** GET /api/analytics/admin/content-metrics/ (backend analytics.content_metrics): counts only. */
export interface ContentMetrics {
    generated_at: string;
    articles: { published: number; drafts: number; thin_published: number; review_due: number; medically_reviewed: number; ai_assisted: number; corrections_logged: number };
    proposals: Record<'proposed' | 'applied' | 'rejected' | 'superseded' | 'reverted', number>;
    feedback: { articles: { yes: number; no: number; open: number }; tools: { yes: number; no: number; open: number } };
    newsletter: { confirmed: number; awaiting_confirmation: number; by_topic: Record<'cms' | 'jobs' | 'articles', number> };
    jobs: { public_openings: number; approved_needing_reverification: number; drafts: number; sources_watched: number; sources_needing_review: number; sources_with_errors: number };
    search_console: { connected: boolean; note: string };
}

function Stat({ label, value, href, warn = false }: { label: string; value: number; href?: string; warn?: boolean }) {
    const body = (
        <>
            <span className={`block text-xl font-black tabular-nums ${warn && value > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}>{value.toLocaleString('en-IN')}</span>
            <span className="block text-xs text-muted-foreground">{label}</span>
        </>
    );
    return href
        ? <Link href={href} className="rounded-lg border border-border p-3 hover:bg-muted/40">{body}</Link>
        : <div className="rounded-lg border border-border p-3">{body}</div>;
}

/**
 * "Content and trust" on /admin/analytics-dashboard: articles, proposals, reader feedback, newsletter sign-ups, jobs
 * and watched official sources, each a count from the database. Search Console is shown as not connected (no search
 * numbers are invented).
 */
export default function ContentTrustPanel() {
    const [data, setData] = useState<ContentMetrics | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let alive = true;
        analyticsAPI.getContentMetrics()
            .then((res) => { if (alive) setData(res.data as ContentMetrics); })
            .catch(() => { if (alive) setFailed(true); });
        return () => { alive = false; };
    }, []);

    return (
        <Card>
            <CardContent className="space-y-4 p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-sm font-bold">Content and trust (from the database)</h2>
                    {data && <span className="text-[10px] text-muted-foreground">as of {new Date(data.generated_at).toLocaleString('en-IN')}</span>}
                </div>
                {failed && <p className="text-sm text-muted-foreground" role="status">These counts could not be loaded.</p>}
                {!data && !failed && <p className="text-sm text-muted-foreground">Loading…</p>}
                {data && (
                    <>
                        <section aria-label="Articles">
                            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Articles</h3>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                                <Stat label="Published" value={data.articles.published} href="/admin/blog" />
                                <Stat label="Drafts" value={data.articles.drafts} href="/admin/blog" />
                                <Stat label="Rewrites to decide" value={data.proposals.proposed} href="/admin/blog/revisions" warn />
                                <Stat label="Review due" value={data.articles.review_due} href="/admin/blog" warn />
                                <Stat label="Thin (published)" value={data.articles.thin_published} warn />
                                <Stat label="Doctor-reviewed" value={data.articles.medically_reviewed} />
                                <Stat label="Corrections logged" value={data.articles.corrections_logged} href="/corrections" />
                            </div>
                        </section>
                        <section aria-label="Reader feedback and newsletter">
                            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Readers</h3>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                                <Stat label="Open article reports" value={data.feedback.articles.open} href="/admin/blog/feedback" warn />
                                <Stat label="Open tool reports" value={data.feedback.tools.open} href="/admin/blog/feedback" warn />
                                <Stat label="Helpful votes (articles + tools)" value={data.feedback.articles.yes + data.feedback.tools.yes} />
                                <Stat label="Confirmed newsletter sign-ups" value={data.newsletter.confirmed} />
                                <Stat label="… of them for jobs" value={data.newsletter.by_topic.jobs} />
                                <Stat label="Awaiting confirmation" value={data.newsletter.awaiting_confirmation} />
                            </div>
                        </section>
                        <section aria-label="Jobs">
                            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Jobs</h3>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                                <Stat label="Public verified openings" value={data.jobs.public_openings} href="/government-doctor-jobs/openings" />
                                <Stat label="Approved, check out of date" value={data.jobs.approved_needing_reverification} href="/admin/jobs" warn />
                                <Stat label="Draft listings" value={data.jobs.drafts} href="/admin/jobs" />
                                <Stat label="Official pages watched" value={data.jobs.sources_watched} />
                                <Stat label="Changed pages to read" value={data.jobs.sources_needing_review} warn />
                                <Stat label="Pages with errors" value={data.jobs.sources_with_errors} warn />
                            </div>
                        </section>
                        {!data.search_console.connected && (
                            <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground" data-search-console="not-connected">
                                <strong className="text-foreground">Search Console: not connected.</strong> {data.search_console.note}
                            </p>
                        )}
                    </>
                )}
            </CardContent>
        </Card>
    );
}
