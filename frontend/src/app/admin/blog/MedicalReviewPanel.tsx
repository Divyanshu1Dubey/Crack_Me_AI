'use client';

import { useEffect, useState } from 'react';
import { Loader2, Stethoscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { blogEditorialAPI, type BlogPostAdmin, type MedicalReviewerAdmin } from '@/lib/blogAPI';
import { describeBlogError, todayIso } from './blogForm';

const STATE_TEXT: Record<string, string> = {
    none: 'No medical review recorded. The article says it has not been reviewed by a named doctor.',
    current: 'Current: the article shows this review.',
    out_of_date: 'Out of date: the article changed after the review, so it is not shown. Record it again once the doctor has read the new version.',
    hidden: 'Hidden: the reviewer is not verified, has not agreed to be named, or is inactive (Django admin, Medical reviewers).',
};

/**
 * Record a doctor's review of the post's SAVED text (POST /api/blog/posts/<id>/medical-review/). Only reviewers
 * whose identity and registration were checked and who agreed to be named can be chosen; the review stops showing
 * when the article changes. `dirty`: unsaved edits, which the review would not cover.
 */
export default function MedicalReviewPanel({ postId, post, dirty, onChanged }: {
    postId: number;
    post: Pick<BlogPostAdmin, 'medical_review' | 'medical_review_state'> | null;
    dirty: boolean;
    onChanged: () => void;
}) {
    const [reviewers, setReviewers] = useState<MedicalReviewerAdmin[] | null>(null);
    const [reviewer, setReviewer] = useState('');
    const [date, setDate] = useState(todayIso());
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string | null>(null);

    useEffect(() => {
        let current = true;
        blogEditorialAPI.reviewers()
            .then((res) => { if (current) setReviewers(Array.isArray(res.data) ? res.data : []); })
            .catch(() => { if (current) setReviewers([]); });
        return () => { current = false; };
    }, []);

    const state = post?.medical_review_state ?? 'none';
    const shown = post?.medical_review as { name?: string; reviewed_on?: string } | null | undefined;
    const usable = (reviewers ?? []).filter((r) => r.is_public);

    const run = async (action: () => Promise<unknown>, done: string) => {
        setBusy(true);
        setMessage(null);
        try {
            await action();
            setMessage(done);
            setConfirm(false);
            onChanged();
        } catch (err) {
            setMessage(describeBlogError(err, 'recording the review'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <section className="min-w-0 rounded-xl border border-border bg-card p-4" aria-labelledby={`review-${postId}`}>
            <h2 id={`review-${postId}`} className="flex items-center gap-2 text-base font-semibold">
                <Stethoscope className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Medical review
            </h2>
            <p className="mt-1 text-xs text-muted-foreground" data-review-state={state}>
                {STATE_TEXT[state] ?? STATE_TEXT.none}
                {state === 'current' && shown?.name ? ` Reviewed by ${shown.name} on ${shown.reviewed_on}.` : ''}
            </p>
            {reviewers === null ? (
                <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading reviewers…</p>
            ) : usable.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                    No verified reviewers yet. Add a doctor in Django admin (Blog engine, Medical reviewers) only after checking
                    their identity, qualifications and registration, and with their consent to be named.
                </p>
            ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="text-xs text-muted-foreground">
                        Reviewer
                        <select value={reviewer} onChange={(e) => setReviewer(e.target.value)}
                            className="mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground">
                            <option value="">Choose a verified reviewer</option>
                            {(reviewers ?? []).map((r) => (
                                <option key={r.id} value={String(r.id)} disabled={!r.is_public}>
                                    {r.name} ({r.qualifications}){r.is_public ? '' : ': not verified or no consent'}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="text-xs text-muted-foreground">
                        Review date
                        <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)}
                            className="mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground" />
                    </label>
                    <label className="flex items-start gap-2 text-sm sm:col-span-2">
                        <input type="checkbox" className="mt-1 accent-primary" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
                        <span>This doctor read the saved version of this article and approved it on this date.</span>
                    </label>
                    {dirty ? <p className="text-xs text-amber-700 dark:text-amber-400 sm:col-span-2">Save your changes first: a review covers the saved text.</p> : null}
                    <div className="flex flex-wrap gap-2 sm:col-span-2">
                        <Button type="button" size="sm" disabled={busy || dirty || !confirm || !reviewer}
                            onClick={() => run(() => blogEditorialAPI.recordReview(postId, { reviewer: Number(reviewer), reviewed_on: date, confirm: true }), 'Review recorded.')}>
                            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Record review
                        </Button>
                        {state !== 'none' ? (
                            <Button type="button" size="sm" variant="outline" disabled={busy}
                                onClick={() => run(() => blogEditorialAPI.removeReview(postId), 'Review removed.')}>
                                Remove review
                            </Button>
                        ) : null}
                    </div>
                </div>
            )}
            {message ? <p className="mt-2 text-xs" role="status">{message}</p> : null}
        </section>
    );
}
