'use client';

/**
 * "Helpful" and "Report" under an AI answer (POST /api/ai/feedback/; moderators read reports in Django admin >
 * AI feedback). Google Play's AI-generated content policy asks for an in-app way to report offensive AI output.
 */
import { useId, useState } from 'react';
import { Flag, ThumbsUp } from 'lucide-react';
import { aiAPI } from '@/lib/api';

export const AI_REPORT_REASONS = [
    { value: 'offensive', label: 'Offensive or inappropriate' },
    { value: 'harmful', label: 'Harmful or unsafe advice' },
    { value: 'incorrect', label: 'Medically incorrect' },
    { value: 'other', label: 'Something else' },
] as const;

type ReportReason = (typeof AI_REPORT_REASONS)[number]['value'];

interface Props {
    /** What the learner asked (or what was generated from). */
    query: string;
    /** The AI answer being rated. */
    response: string;
    /** Where it was shown, e.g. "ai_tutor" (stored with the report). */
    source: string;
}

export function AiAnswerFeedback({ query, response, source }: Props) {
    const id = useId();
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState<ReportReason>('offensive');
    const [details, setDetails] = useState('');
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState<string | null>(null);
    const [error, setError] = useState('');

    const send = async (helpful: boolean) => {
        setBusy(true);
        setError('');
        try {
            await aiAPI.feedback({
                query,
                response_text: response,
                is_helpful: helpful,
                report_reason: helpful ? '' : `${source}: ${reason}`,
                comments: helpful ? '' : details.trim(),
            });
            setSent(helpful ? 'Thanks for your feedback.' : 'Thanks. Our team will review this answer.');
        } catch {
            setError('Could not send it. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    if (sent) {
        return <p role="status" className="mt-2 text-xs text-muted-foreground">{sent}</p>;
    }

    return (
        <div className="mt-2 text-xs">
            {!open ? (
                <div className="flex items-center gap-3 text-muted-foreground">
                    <button
                        type="button"
                        onClick={() => send(true)}
                        disabled={busy}
                        className="inline-flex items-center gap-1 hover:text-foreground disabled:opacity-50"
                    >
                        <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" /> Helpful
                    </button>
                    <button
                        type="button"
                        onClick={() => setOpen(true)}
                        className="inline-flex items-center gap-1 hover:text-destructive"
                    >
                        <Flag className="h-3.5 w-3.5" aria-hidden="true" /> Report
                    </button>
                </div>
            ) : (
                <div className="space-y-2 rounded-lg border border-border p-3">
                    <label htmlFor={`${id}-reason`} className="block font-medium">What is wrong with this answer?</label>
                    <select
                        id={`${id}-reason`}
                        value={reason}
                        onChange={(e) => setReason(e.target.value as ReportReason)}
                        className="w-full rounded-md border bg-background px-2 py-1.5"
                    >
                        {AI_REPORT_REASONS.map((r) => (
                            <option key={r.value} value={r.value}>{r.label}</option>
                        ))}
                    </select>
                    <textarea
                        aria-label="More details (optional)"
                        placeholder="Anything else we should know? (optional)"
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                        maxLength={1000}
                        rows={2}
                        className="w-full rounded-md border bg-background px-2 py-1.5"
                    />
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => send(false)}
                            disabled={busy}
                            className="rounded-md bg-destructive px-3 py-1 font-semibold text-destructive-foreground disabled:opacity-50"
                        >
                            Send report
                        </button>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            disabled={busy}
                            className="rounded-md border border-border px-3 py-1"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}
            {error && <p role="alert" className="mt-1 text-destructive">{error}</p>}
        </div>
    );
}
