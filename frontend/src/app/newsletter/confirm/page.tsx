import type { Metadata } from 'next';
import { Suspense } from 'react';
import NewsletterTokenAction from '@/components/blog/NewsletterTokenAction';

export const metadata: Metadata = {
    title: 'Confirm your newsletter subscription',
    robots: { index: false, follow: false },
};

export default function NewsletterConfirmPage() {
    return (
        <main className="mx-auto min-h-[60vh] max-w-xl px-4 py-16 sm:px-6">
            <h1 className="text-3xl font-black tracking-tight">Confirm your subscription</h1>
            <p className="mt-3 mb-6 text-muted-foreground">One click and you will start receiving the CrackCMS newsletter.</p>
            <Suspense fallback={null}>
                <NewsletterTokenAction action="confirm" />
            </Suspense>
        </main>
    );
}
