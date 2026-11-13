/**
 * Newsletter double opt-in (backend blog_engine/newsletter.py):
 *
 *   subscribe    POST /api/blog/newsletter/subscribe/    {email, topics, source, website (honeypot: empty)}
 *   confirm      POST /api/blog/newsletter/confirm/      {token}   (from the e-mailed link)
 *   unsubscribe  POST /api/blog/newsletter/unsubscribe/  {token}
 *
 * The subscribe answer is the same for a new, pending or confirmed address.
 */
import api from './api';

export type NewsletterTopic = 'cms' | 'jobs' | 'articles';

export const NEWSLETTER_TOPICS: { id: NewsletterTopic; label: string }[] = [
    { id: 'cms', label: 'UPSC CMS updates and strategy' },
    { id: 'jobs', label: 'Verified government medical jobs' },
    { id: 'articles', label: 'New articles and tools' },
];

export const NEWSLETTER_CONSENT = 'I agree to receive the CrackCMS newsletter by e-mail. I can unsubscribe at any time.';

export async function subscribeNewsletter(body: { email: string; topics: NewsletterTopic[]; source: string; website: string }): Promise<string> {
    const { data } = await api.post('/blog/newsletter/subscribe/', body);
    return String(data?.detail ?? '');
}

export async function confirmNewsletter(token: string): Promise<string> {
    const { data } = await api.post('/blog/newsletter/confirm/', { token });
    return String(data?.detail ?? '');
}

export async function unsubscribeNewsletter(token: string): Promise<string> {
    const { data } = await api.post('/blog/newsletter/unsubscribe/', { token });
    return String(data?.detail ?? '');
}
