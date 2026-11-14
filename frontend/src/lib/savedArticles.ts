/**
 * Articles a reader saved for later (the "Save" button on a post, /blog/saved). Kept in this browser only
 * (localStorage); nothing is sent to the server.
 */

export interface SavedArticle {
    slug: string;
    title: string;
    savedAt: string;
}

export const SAVED_ARTICLES_KEY = 'crackcms.savedArticles';
export const SAVED_ARTICLES_EVENT = 'crackcms:saved-articles';
export const MAX_SAVED_ARTICLES = 200;

/** The saved list from a stored value; malformed entries are dropped. */
export function parseSavedArticles(raw: string | null): SavedArticle[] {
    if (!raw) return [];
    try {
        const value: unknown = JSON.parse(raw);
        if (!Array.isArray(value)) return [];
        return value
            .filter((v): v is Record<string, unknown> => !!v && typeof v === 'object')
            .map((v) => ({ slug: String(v.slug ?? ''), title: String(v.title ?? ''), savedAt: String(v.savedAt ?? '') }))
            .filter((v) => /^[a-z0-9-]{1,200}$/.test(v.slug) && v.title);
    } catch {
        return [];
    }
}

/** The list with `article` added at the front (or removed when `saved` is false); newest first, de-duplicated. */
export function toggleSavedArticle(list: SavedArticle[], article: SavedArticle, saved: boolean): SavedArticle[] {
    const rest = list.filter((a) => a.slug !== article.slug);
    return (saved ? [article, ...rest] : rest).slice(0, MAX_SAVED_ARTICLES);
}

export function readSavedArticles(): SavedArticle[] {
    try {
        return parseSavedArticles(window.localStorage.getItem(SAVED_ARTICLES_KEY));
    } catch {
        return [];
    }
}

export function writeSavedArticles(list: SavedArticle[]): void {
    try {
        window.localStorage.setItem(SAVED_ARTICLES_KEY, JSON.stringify(list));
        window.dispatchEvent(new Event(SAVED_ARTICLES_EVENT));
    } catch {
        // Private mode or storage full: the button simply does not remember.
    }
}
