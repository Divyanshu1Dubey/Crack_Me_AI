'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { extractApiErrorMessage } from '@/lib/api';
import { confirmNewsletter, unsubscribeNewsletter } from '@/lib/newsletterAPI';

/**
 * The page an e-mailed newsletter link opens: the action runs on a click, never on page load, so a mail scanner
 * that follows links cannot confirm or unsubscribe anyone.
 */
export default function NewsletterTokenAction({ action }: { action: 'confirm' | 'unsubscribe' }) {
    const token = useSearchParams().get('token') ?? '';
    const [state, setState] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
    const [message, setMessage] = useState('');
    const label = action === 'confirm' ? 'Confirm my subscription' : 'Unsubscribe';

    const run = async () => {
        setState('working');
        try {
            setMessage(await (action === 'confirm' ? confirmNewsletter(token) : unsubscribeNewsletter(token)));
            setState('done');
        } catch (err) {
            setMessage(extractApiErrorMessage(err) || 'This link is not valid any more.');
            setState('error');
        }
    };

    if (!token) return <p className="text-muted-foreground">This link is incomplete. Open it again from the e-mail.</p>;
    return (
        <div className="space-y-4">
            {state === 'done' ? (
                <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-emerald-700 dark:text-emerald-300" role="status">{message}</p>
            ) : (
                <button type="button" onClick={run} disabled={state === 'working'}
                        className="rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground disabled:opacity-60">
                    {state === 'working' ? 'One moment…' : label}
                </button>
            )}
            {state === 'error' && <p className="text-rose-600" role="alert">{message}</p>}
            <p className="text-sm"><Link href="/blog" className="text-primary underline">Back to the blog</Link></p>
        </div>
    );
}
