/**
 * Server-side reads of the digital library API for the public pages (cached by Next; null when the API cannot be
 * reached, so a page shows its empty state instead of failing).
 */
import { blogApiBaseUrl } from '@/lib/blog';
import type { LibraryDetail, LibraryFacets, LibraryHome, LibraryListResponse } from '@/lib/libraryShared';

export const LIBRARY_REVALIDATE_SECONDS = 900;
const TIMEOUT_MS = 10_000;

async function get<T>(path: string, revalidate: number | false = LIBRARY_REVALIDATE_SECONDS): Promise<T | null> {
    if ((process.env.BLOG_SOURCE || '').trim().toLowerCase() === 'static') return null;
    try {
        const res = await fetch(`${blogApiBaseUrl()}${path}`, {
            headers: { Accept: 'application/json', 'User-Agent': 'cracklabs-web-library (Next.js server)' },
            signal: AbortSignal.timeout(TIMEOUT_MS),
            ...(revalidate === false ? { cache: 'no-store' } : { next: { revalidate, tags: ['library'] } }),
        } as RequestInit);
        if (!res.ok) return null;
        return (await res.json()) as T;
    } catch {
        return null;
    }
}

export function loadLibraryHome() {
    return get<LibraryHome>('/library/home/');
}

export function loadLibraryResource(id: number) {
    if (!Number.isInteger(id) || id <= 0) return Promise.resolve(null);
    return get<LibraryDetail>(`/library/resources/${id}/`);
}

/** A list page (search results are per request; subject pages are cached). */
export function loadLibraryList(params: Record<string, string>, { cached = true } = {}) {
    const query = new URLSearchParams(params).toString();
    return get<LibraryListResponse>(`/library/resources/?${query}`, cached ? LIBRARY_REVALIDATE_SECONDS : false);
}

export function loadLibraryFacets(params: Record<string, string>, { cached = true } = {}) {
    const query = new URLSearchParams(params).toString();
    return get<LibraryFacets>(`/library/facets/?${query}`, cached ? LIBRARY_REVALIDATE_SECONDS : false);
}

export async function loadLibrarySitemap(): Promise<{ id: number; title: string; updated_at: string }[]> {
    const data = await get<{ results: { id: number; title: string; updated_at: string }[] }>('/library/sitemap/', 3600);
    return Array.isArray(data?.results) ? data.results : [];
}
