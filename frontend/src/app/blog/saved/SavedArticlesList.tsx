'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import {
    SAVED_ARTICLES_EVENT,
    type SavedArticle,
    readSavedArticles,
    toggleSavedArticle,
    writeSavedArticles,
} from '@/lib/savedArticles';

export default function SavedArticlesList() {
    const [articles, setArticles] = useState<SavedArticle[] | null>(null);

    useEffect(() => {
        const sync = () => setArticles(readSavedArticles());
        sync();
        window.addEventListener(SAVED_ARTICLES_EVENT, sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener(SAVED_ARTICLES_EVENT, sync);
            window.removeEventListener('storage', sync);
        };
    }, []);

    if (articles === null) return <p className="mt-8 text-sm text-muted-foreground">Loading…</p>;
    if (articles.length === 0) {
        return (
            <p className="mt-8 rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
                Nothing saved yet. Use <strong className="text-foreground">Save for later</strong> on any <Link href="/blog" className="underline">article</Link>.
            </p>
        );
    }
    return (
        <ul className="mt-8 space-y-2" data-saved-articles={articles.length}>
            {articles.map((article) => (
                <li key={article.slug} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-4">
                    <div className="min-w-0">
                        <Link href={`/blog/${article.slug}`} className="font-semibold text-foreground hover:underline">{article.title}</Link>
                        {article.savedAt ? (
                            <p className="mt-1 text-xs text-muted-foreground">Saved {new Date(article.savedAt).toLocaleDateString('en-IN')}</p>
                        ) : null}
                    </div>
                    <button type="button" aria-label={`Remove ${article.title}`}
                            onClick={() => writeSavedArticles(toggleSavedArticle(readSavedArticles(), article, false))}
                            className="shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground">
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                </li>
            ))}
        </ul>
    );
}
