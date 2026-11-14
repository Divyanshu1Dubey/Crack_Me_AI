'use client';

import { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import {
    SAVED_ARTICLES_EVENT,
    readSavedArticles,
    toggleSavedArticle,
    writeSavedArticles,
} from '@/lib/savedArticles';

/** Save this article for later (this browser only; the list is at /blog/saved). */
export default function SaveArticleButton({ slug, title }: { slug: string; title: string }) {
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        const sync = () => setSaved(readSavedArticles().some((a) => a.slug === slug));
        sync();
        window.addEventListener(SAVED_ARTICLES_EVENT, sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener(SAVED_ARTICLES_EVENT, sync);
            window.removeEventListener('storage', sync);
        };
    }, [slug]);

    const toggle = () => {
        const next = !saved;
        writeSavedArticles(toggleSavedArticle(readSavedArticles(), { slug, title, savedAt: new Date().toISOString() }, next));
        setSaved(next);
    };

    const Icon = saved ? BookmarkCheck : Bookmark;
    return (
        <button type="button" onClick={toggle} aria-pressed={saved} className="blog-share-btn" data-blog-save={saved ? 'saved' : 'save'}>
            <Icon aria-hidden="true" /> {saved ? 'Saved' : 'Save for later'}
        </button>
    );
}
