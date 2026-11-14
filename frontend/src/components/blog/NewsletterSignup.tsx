'use client';

import { useState } from 'react';
import { Mail } from 'lucide-react';
import { extractApiErrorMessage } from '@/lib/api';
import { NEWSLETTER_CONSENT, NEWSLETTER_TOPICS, type NewsletterTopic, subscribeNewsletter } from '@/lib/newsletterAPI';

/** Newsletter sign-up (double opt-in): an e-mail, topics, and the consent line the backend stores. */
export default function NewsletterSignup({ source, compact = false, defaultTopics = ['cms', 'articles'], title, blurb }: {
    source: string;
    compact?: boolean;
    /** Topics ticked at first (the reader can change them). */
    defaultTopics?: NewsletterTopic[];
    title?: string;
    blurb?: string;
}) {
    const [email, setEmail] = useState('');
    const [topics, setTopics] = useState<NewsletterTopic[]>(defaultTopics);
    const [website, setWebsite] = useState(''); // honeypot: people never see or fill it
    const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
    const [message, setMessage] = useState('');

    const toggle = (id: NewsletterTopic) =>
        setTopics((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setState('sending');
        try {
            setMessage(await subscribeNewsletter({ email, topics, source, website }));
            setState('sent');
        } catch (err) {
            setMessage(extractApiErrorMessage(err) || 'Could not subscribe right now. Please try again.');
            setState('error');
        }
    };

    return (
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6" aria-labelledby={`newsletter-${source}`}>
            <h2 id={`newsletter-${source}`} className="flex items-center gap-2 text-lg font-bold">
                <Mail className="h-5 w-5 text-primary" aria-hidden="true" /> {title ?? 'Get the CrackCMS newsletter'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
                {blurb ?? 'New articles, UPSC CMS updates and verified government medical jobs. No spam; unsubscribe with one click.'}
            </p>
            {state === 'sent' ? (
                <p className="mt-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300" role="status">{message}</p>
            ) : (
                <form onSubmit={submit} className="mt-4 space-y-3" data-blog-newsletter="form">
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <label htmlFor={`newsletter-email-${source}`} className="sr-only">E-mail address</label>
                        <input id={`newsletter-email-${source}`} type="email" required autoComplete="email" value={email}
                               onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
                               className="w-full flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                        <button type="submit" disabled={state === 'sending' || topics.length === 0}
                                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                            {state === 'sending' ? 'Sending…' : 'Subscribe'}
                        </button>
                    </div>
                    {!compact && (
                        <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                            <legend className="sr-only">Topics</legend>
                            {NEWSLETTER_TOPICS.map((t) => (
                                <label key={t.id} className="inline-flex items-center gap-1.5">
                                    <input type="checkbox" className="accent-primary" checked={topics.includes(t.id)} onChange={() => toggle(t.id)} />
                                    {t.label}
                                </label>
                            ))}
                        </fieldset>
                    )}
                    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                        <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        {NEWSLETTER_CONSENT} We send a confirmation link first. See the <a href="/privacy-policy" className="underline">privacy policy</a>.
                    </p>
                    {state === 'error' && <p className="text-sm text-rose-600" role="alert">{message}</p>}
                </form>
            )}
        </section>
    );
}
