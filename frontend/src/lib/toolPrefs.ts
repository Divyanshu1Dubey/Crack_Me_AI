/**
 * A reader's saved ("My tools") and recently used tools on /tools, kept in this browser only (localStorage): there is
 * no account copy and nothing is sent to the server. Reads survive blocked or corrupt storage (private windows,
 * cleared site data) by returning empty lists; writes notify the other components on the page.
 *
 * The list logic is pure (parseToolList, toggleTool, pushRecent) and tested in tests/unit/tool-prefs.test.ts.
 */
import { useMemo, useSyncExternalStore } from 'react';

export const FAVOURITES_KEY = 'crackcms.tools.favourites.v1';
export const RECENT_KEY = 'crackcms.tools.recent.v1';
export const MAX_FAVOURITES = 30;
export const MAX_RECENT = 6;
const CHANGE_EVENT = 'crackcms:tool-prefs';
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** A stored list: valid slugs only, each once, at most `max`; anything unreadable gives []. */
export function parseToolList(raw: string | null | undefined, max = MAX_FAVOURITES): string[] {
    if (!raw) return [];
    try {
        const list: unknown = JSON.parse(raw);
        if (!Array.isArray(list)) return [];
        const out: string[] = [];
        for (const item of list) {
            if (typeof item === 'string' && item.length <= 80 && SLUG.test(item) && !out.includes(item)) out.push(item);
            if (out.length >= max) break;
        }
        return out;
    } catch {
        return [];
    }
}

/** Add `slug` to the favourites (newest first) or remove it; the list never grows beyond `max`. */
export function toggleTool(list: string[], slug: string, max = MAX_FAVOURITES): string[] {
    if (list.includes(slug)) return list.filter((s) => s !== slug);
    return [slug, ...list].slice(0, max);
}

/** Move `slug` to the front of the recently used list. */
export function pushRecent(list: string[], slug: string, max = MAX_RECENT): string[] {
    return [slug, ...list.filter((s) => s !== slug)].slice(0, max);
}

function rawItem(key: string): string {
    try {
        return window.localStorage.getItem(key) ?? '';
    } catch {
        return '';
    }
}

function store(key: string, list: string[]): void {
    try {
        window.localStorage.setItem(key, JSON.stringify(list));
    } catch {
        // Storage blocked or full: the page keeps working without remembering.
    }
    try {
        window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
        // No window (server): nothing to notify.
    }
}

/** Save or unsave a tool; returns whether it is saved afterwards. */
export function toggleFavourite(slug: string): boolean {
    if (!SLUG.test(slug)) return false;
    const next = toggleTool(parseToolList(rawItem(FAVOURITES_KEY)), slug);
    store(FAVOURITES_KEY, next);
    return next.includes(slug);
}

/** Note that the reader opened a tool. */
export function recordRecent(slug: string): void {
    if (!SLUG.test(slug)) return;
    store(RECENT_KEY, pushRecent(parseToolList(rawItem(RECENT_KEY), MAX_RECENT), slug));
}

function subscribe(onChange: () => void): () => void {
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener('storage', onChange); // other tabs
    return () => {
        window.removeEventListener(CHANGE_EVENT, onChange);
        window.removeEventListener('storage', onChange);
    };
}

/**
 * The stored list, kept in sync. The server render (and the first client render) sees an empty list, so saved tools
 * appear after hydration without a mismatch.
 */
function useStoredList(key: string, max: number): string[] {
    const raw = useSyncExternalStore(subscribe, () => rawItem(key), () => '');
    return useMemo(() => parseToolList(raw, max), [raw, max]);
}

export const useFavouriteTools = () => useStoredList(FAVOURITES_KEY, MAX_FAVOURITES);
export const useRecentTools = () => useStoredList(RECENT_KEY, MAX_RECENT);
