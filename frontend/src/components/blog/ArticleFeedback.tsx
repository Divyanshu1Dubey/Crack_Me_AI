'use client';

import { useState } from 'react';
import { Flag, ThumbsDown, ThumbsUp } from 'lucide-react';
import { extractApiErrorMessage } from '@/lib/api';
import { FEEDBACK_COMMENT_MAX, FEEDBACK_REASONS } from '@/lib/blogEditorial';
import { sendArticleFeedback, sendToolFeedback } from '@/lib/blogFeedbackAPI';

type Step = 'ask' | 'details' | 'sending' | 'sent' | 'error';

/**
 * "Was this article helpful?" with a "Report an error" path (reason + comment). Answers are anonymous and go to
 * the editors at /admin/blog (feedback); a reported error is corrected and noted in the revision history.
 * `kind="tool"` asks the same about a /tools page.
 */
export default function ArticleFeedback({ slug, kind = 'article' }: { slug: string; kind?: 'article' | 'tool' }) {
    const sendFeedback = kind === 'tool' ? sendToolFeedback : sendArticleFeedback;
    const sectionId = kind === 'tool' ? 'tool-feedback' : 'article-feedback';
    const [step, setStep] = useState<Step>('ask');
    const [helpful, setHelpful] = useState<boolean | null>(null);
    const [reason, setReason] = useState('');
    const [comment, setComment] = useState('');
    const [website, setWebsite] = useState(''); // honeypot: people never see or fill it
    const [message, setMessage] = useState('');

    const send = async (answer: boolean, why = '', text = '') => {
        setStep('sending');
        try {
            await sendFeedback({ slug, helpful: answer, reason: why, comment: text, website });
            setStep('sent');
        } catch (err) {
            setMessage(extractApiErrorMessage(err) || 'Could not send your answer right now. Please try again.');
            setStep('error');
        }
    };

    const chooseNo = (why = '') => {
        setHelpful(false);
        setReason(why);
        setStep('details');
    };

    return (
        <section id={sectionId} className="mt-10 scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-6"
                 aria-labelledby={`${sectionId}-heading`} data-blog-feedback={step}>
            <h2 id={`${sectionId}-heading`} className="text-base font-bold text-foreground">Was this {kind} helpful?</h2>
            {step === 'sent' ? (
                <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-300" role="status">
                    Thank you. {helpful === false ? 'The editors read every report and correct what is wrong.' : 'It helps us decide what to write next.'}
                </p>
            ) : step === 'details' || (step === 'sending' && helpful === false) || (step === 'error' && helpful === false) ? (
                <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); void send(false, reason, comment); }}>
                    <fieldset className="space-y-1.5 text-sm">
                        <legend className="mb-1 text-sm text-muted-foreground">What could be better?</legend>
                        {FEEDBACK_REASONS.map((r) => (
                            <label key={r.value} className="flex items-center gap-2">
                                <input type="radio" name={`feedback-reason-${slug}`} className="accent-primary" value={r.value}
                                       checked={reason === r.value} onChange={() => setReason(r.value)} />
                                {r.label}
                            </label>
                        ))}
                    </fieldset>
                    <label className="block text-sm">
                        <span className="text-muted-foreground">Details (optional; please do not include personal information)</span>
                        <textarea value={comment} onChange={(e) => setComment(e.target.value.slice(0, FEEDBACK_COMMENT_MAX))} rows={3}
                                  maxLength={FEEDBACK_COMMENT_MAX}
                                  placeholder={reason === 'inaccurate' ? 'Which statement is wrong, and what does your source say?' : ''}
                                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                    </label>
                    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                        <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button type="submit" disabled={step === 'sending'}
                                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                            {step === 'sending' ? 'Sending…' : 'Send'}
                        </button>
                        <button type="button" onClick={() => setStep('ask')} className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-foreground">
                            Cancel
                        </button>
                    </div>
                    {step === 'error' && <p className="text-sm text-rose-600" role="alert">{message}</p>}
                </form>
            ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button type="button" disabled={step === 'sending'} onClick={() => { setHelpful(true); void send(true); }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60">
                        <ThumbsUp className="h-4 w-4" aria-hidden="true" /> Yes
                    </button>
                    <button type="button" disabled={step === 'sending'} onClick={() => chooseNo()}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60">
                        <ThumbsDown className="h-4 w-4" aria-hidden="true" /> No
                    </button>
                    <button type="button" disabled={step === 'sending'} onClick={() => chooseNo('inaccurate')}
                            className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
                            data-blog-feedback-action="report-error">
                        <Flag className="h-4 w-4" aria-hidden="true" /> Report an error
                    </button>
                    {step === 'error' && <p className="w-full text-sm text-rose-600" role="alert">{message}</p>}
                </div>
            )}
        </section>
    );
}
