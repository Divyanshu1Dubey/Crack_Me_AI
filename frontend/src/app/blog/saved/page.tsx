import type { Metadata } from 'next';
import SavedArticlesList from './SavedArticlesList';

export const metadata: Metadata = {
    // blog/layout.tsx's template adds " | CrackCMS".
    title: 'Saved articles',
    description: 'Articles you saved for later on this device.',
    robots: { index: false, follow: true },
    alternates: { canonical: '/blog/saved' },
};

/** Articles saved with "Save for later" on a post (this browser only: lib/savedArticles.ts). */
export default function SavedArticlesPage() {
    return (
        <div className="min-h-screen bg-background text-foreground">
            <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
                <h1 className="text-3xl font-black tracking-tight">Saved articles</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                    Saved on this device only; nothing is sent to CrackCMS. Clearing your browser data clears the list.
                </p>
                <SavedArticlesList />
            </div>
        </div>
    );
}
