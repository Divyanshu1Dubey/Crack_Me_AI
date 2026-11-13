import type { Metadata } from 'next';
import { Suspense } from 'react';
import NewsletterTokenAction from '@/components/blog/NewsletterTokenAction';

export const metadata: Metadata = {
    title: 'Unsubscribe from the newsletter',
    robots: { index: false, follow: false },
};

export default function NewsletterUnsubscribePage() {
    return (
        <main className="mx-auto min-h-[60vh] max-w-xl px-4 py-16 sm:px-6">
            <h1 className="text-3xl font-black tracking-tight">Unsubscribe</h1>
            <p className="mt-3 mb-6 text-muted-foreground">Stop receiving the CrackCMS newsletter at this address.</p>
            <Suspense fallback={null}>
                <NewsletterTokenAction action="unsubscribe" />
            </Suspense>
        </main>
    );
}
