/** Browser calls to the digital library API (/api/library/), through the shared client (auth, session, failover). */
import api from '@/lib/api';
import type {
    LibraryCard, LibraryCollection, LibraryDetail, LibraryFacets, LibraryListResponse, LibraryNote,
} from '@/lib/libraryShared';

export interface LibraryMe {
    bookmarks: LibraryCard[];
    history: (LibraryCard & { last_page: number | null; page_count: number | null; last_opened_at: string })[];
    collections: LibraryCollection[];
}

export interface LibrarySummaryResult {
    summary: string;
    citation: string;
    charged: boolean;
    ai_generated: boolean;
    offline?: boolean;
}

export interface LibraryImportRun {
    id: number;
    source: string;
    source_key: string;
    mode: string;
    status: 'running' | 'succeeded' | 'partial' | 'failed';
    counts: Record<string, number>;
    error: string;
    params: Record<string, unknown>;
    started_at: string;
    finished_at: string | null;
    logs?: { id: number; record_id: string; outcome: string; message: string; resource: number | null }[];
}

export interface LibraryAdminStats {
    total: number;
    by_status: Record<string, number>;
    by_access: Record<string, number>;
    hosted_files: number;
    external_only: number;
    pending_verification: number;
    licence_verified: number;
    broken_links: number;
    duplicates_skipped: number;
    sources: {
        id: number; key: string; name: string; adapter: string; count: number; allow_file_hosting: boolean;
        is_active: boolean; last_synced_at: string | null; terms_url: string;
    }[];
}

export type LibraryAdminRow = LibraryCard & {
    status: 'published' | 'pending' | 'rejected' | 'broken';
    source_url: string;
    licence_verified: boolean;
    metadata_origin: string;
};

const R = '/library';

export const libraryAPI = {
    list: (params: Record<string, string | number>) => api.get<LibraryListResponse>(`${R}/resources/`, { params }),
    facets: (params: Record<string, string | number>) => api.get<LibraryFacets>(`${R}/facets/`, { params }),
    detail: (id: number) => api.get<LibraryDetail>(`${R}/resources/${id}/`),
    view: (id: number) => api.post(`${R}/resources/${id}/view/`),
    bookmark: (id: number) => api.post<{ bookmarked: boolean }>(`${R}/resources/${id}/bookmark/`),
    unbookmark: (id: number) => api.delete<{ bookmarked: boolean }>(`${R}/resources/${id}/bookmark/`),
    progress: (id: number, page: number, pageCount?: number) =>
        api.post<{ last_page: number | null; page_count: number | null }>(`${R}/resources/${id}/progress/`,
            { page, page_count: pageCount }),
    notes: (id: number) => api.get<LibraryNote[]>(`${R}/resources/${id}/notes/`),
    addNote: (id: number, text: string, page?: number | null) =>
        api.post<LibraryNote>(`${R}/resources/${id}/notes/`, { text, page: page || undefined }),
    updateNote: (noteId: number, text: string) => api.patch<LibraryNote>(`${R}/notes/${noteId}/`, { text }),
    deleteNote: (noteId: number) => api.delete(`${R}/notes/${noteId}/`),
    summary: (id: number) => api.post<LibrarySummaryResult>(`${R}/resources/${id}/summary/`),
    me: () => api.get<LibraryMe>(`${R}/me/`),
    collections: () => api.get<LibraryCollection[]>(`${R}/collections/`),
    createCollection: (name: string, description = '') =>
        api.post<LibraryCollection>(`${R}/collections/`, { name, description }),
    collection: (id: number) => api.get<LibraryCollection & { items: LibraryCard[] }>(`${R}/collections/${id}/`),
    updateCollection: (id: number, data: { name?: string; description?: string }) =>
        api.patch<LibraryCollection>(`${R}/collections/${id}/`, data),
    deleteCollection: (id: number) => api.delete(`${R}/collections/${id}/`),
    addToCollection: (collectionId: number, resourceId: number) =>
        api.post(`${R}/collections/${collectionId}/items/`, { resource: resourceId }),
    removeFromCollection: (collectionId: number, resourceId: number) =>
        api.delete(`${R}/collections/${collectionId}/items/${resourceId}/`),
    /** The hosted file's URL on the API (public: only licences that allow redistribution have one). */
    fileUrl: (id: number, download = false) => {
        const base = String(api.defaults.baseURL || '').replace(/\/+$/, '');
        return `${base}${R}/resources/${id}/file/${download ? '?download=1' : ''}`;
    },
    admin: {
        stats: () => api.get<LibraryAdminStats>(`${R}/admin/stats/`),
        runs: () => api.get<LibraryImportRun[]>(`${R}/admin/runs/`),
        run: (id: number) => api.get<LibraryImportRun>(`${R}/admin/runs/${id}/`),
        retry: (id: number) => api.post<LibraryImportRun>(`${R}/admin/runs/${id}/retry/`),
        importUrl: (url: string) =>
            api.post<{ run: LibraryImportRun; resource: LibraryCard | null }>(`${R}/admin/import-url/`, { url }),
        resources: (params: Record<string, string | number>) =>
            api.get<{ count: number; results: LibraryAdminRow[] }>(`${R}/admin/resources/`, { params }),
        bulk: (ids: number[], action: string) => api.post<{ updated: number }>(`${R}/admin/resources/bulk/`, { ids, action }),
        updateSource: (id: number, data: { allow_file_hosting?: boolean; is_active?: boolean }) =>
            api.patch(`${R}/admin/sources/${id}/`, data),
    },
};
