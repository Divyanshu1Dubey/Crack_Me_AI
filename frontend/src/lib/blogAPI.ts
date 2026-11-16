/**
 * blogAPI — blog management endpoints for /admin/blog.
 *
 * Base path: /api/blog/ (backend/blog_engine). The database is the source of
 * truth of the public blog: the /blog pages render the published posts
 * server-side (lib/blog.ts loadBlogCatalog / loadBlogPost, ISR), so a post
 * saved here shows on the site within about 2 × BLOG_REVALIDATE_SECONDS.
 *
 * Auth: reads of published posts are public; drafts and every write need an
 * admin (role 'admin', superuser, or a staff account).
 *
 *   list          GET    /api/blog/posts/            (?search, ?category, ?is_published, ?ordering, ?page, ?page_size)
 *   facets        GET    /api/blog/posts/facets/     (admin: totals + categories)
 *   get           GET    /api/blog/posts/:id/
 *   getBySlug     GET    /api/blog/posts/by-slug/:slug/
 *   create        POST   /api/blog/posts/
 *   update        PATCH  /api/blog/posts/:id/
 *   remove        DELETE /api/blog/posts/:id/
 *   togglePublish POST   /api/blog/posts/:id/toggle-publish/
 *   uploadImage   POST   /api/blog/images/           (multipart `file`; answers {src, width, height, ...})
 *   revalidate    POST   <this site>/api/blog-revalidate  (Next.js: refresh the public pages now)
 *
 * word_count / reading_time in every response are computed by the API from
 * the body (blog_engine.text_stats); is_thin: under THIN_POST_WORDS words.
 *
 * The public catalog (GET /api/blog/posts/catalog/) is read by the Next.js
 * server, not through this client.
 */
import api from './api';
import { API_BASE_URL } from './apiBase';
import type { BlogPostRecord } from './blog';

/** A post as the admin API returns it. */
export interface BlogPostAdmin extends BlogPostRecord {
    id: number;
    is_published: boolean;
    created_at: string;
    updated: string;
    /** Editorial workflow (absent from an older API): lib/blogEditorial.ts. */
    editorial_status?: string;
    article_type?: string;
    ai_assisted?: boolean;
    /** The doctor's review shown on the article, or null. */
    medical_review?: Record<string, unknown> | null;
    /** none | current | out_of_date | hidden (reviewer not verified, consenting and active). */
    medical_review_state?: 'none' | 'current' | 'out_of_date' | 'hidden';
}

/** GET /api/blog/reviewers/ as an admin: every reviewer, with whether articles may show them. */
export interface MedicalReviewerAdmin {
    id: number;
    slug: string;
    name: string;
    qualifications: string;
    specialty: string;
    identity_verified_on: string | null;
    is_public: boolean;
}

/** A row of the admin list (BlogPostListSerializer: no body or structured lists). */
export type BlogPostAdminRow = Pick<
    BlogPostAdmin,
    | 'id'
    | 'slug'
    | 'title'
    | 'description'
    | 'excerpt'
    | 'cover_image'
    | 'category'
    | 'subcategory'
    | 'tags'
    | 'difficulty'
    | 'author_id'
    | 'reviewed_by'
    | 'author'
    | 'author_role'
    | 'date_published'
    | 'date_modified'
    | 'updated_at'
    | 'reading_time'
    | 'word_count'
    | 'pinned'
    | 'trending'
    | 'is_published'
    | 'created_at'
    | 'updated'
> & {
    /** The body is empty or the old seed placeholder: never shown publicly. */
    is_stub: boolean;
    /** Under THIN_POST_WORDS words: a post to expand. */
    is_thin?: boolean;
    /** When the post is due for an editorial review (backend blog_engine.review_schedule); absent from an older API. */
    review_due_on?: string | null;
};

export interface BlogFacets {
    total: number;
    published: number;
    drafts: number;
    /** Posts under `thin_words` words (absent from an older API). */
    thin?: number;
    thin_words?: number;
    categories: { name: string; count: number }[];
    /** Editorial workflow totals (absent from an older API). */
    editorial_statuses?: Record<string, number>;
    article_types?: Record<string, number>;
    proposed_revisions?: number;
    medically_reviewed?: number;
    /** Published posts whose editorial review date has come (absent from an older API). */
    review_due?: number;
    feedback?: { yes: number; no: number; open: number };
}

export type RevisionStatus = 'proposed' | 'applied' | 'rejected' | 'superseded' | 'reverted';

/** The article text a revision replaces (blog_engine.editorial.REVISION_FIELDS). */
export interface RevisionContent {
    title: string;
    description: string;
    excerpt: string;
    body: string;
    faqs: { q: string; a: string }[];
    references: { label: string; url?: string; published?: string }[];
}

/** A row of GET /api/blog/revisions/. */
export interface BlogRevisionRow {
    id: number;
    post: number;
    post_slug: string;
    post_title: string;
    post_is_published: boolean;
    post_word_count: number;
    post_category: string;
    status: RevisionStatus;
    source: string;
    /** The first text of a new article (backend seed_data/drafts/), not a rewrite of an existing one. */
    is_new_article?: boolean;
    title: string;
    word_count: number;
    references_count: number;
    faqs_count: number;
    notes: string;
    ai_assisted: boolean;
    created_at: string;
    decided_at: string | null;
    decided_by_name: string;
    decision_note: string;
}

/** GET /api/blog/revisions/<id>/: the proposal with the post's current text. */
export interface BlogRevisionDetail extends BlogRevisionRow {
    content: RevisionContent;
    previous_content: Partial<RevisionContent> | null;
    sources_checked: string[];
    current: RevisionContent;
}

/** A row of GET /api/blog/feedback-reports/. */
export interface BlogFeedbackReport {
    id: number;
    post: number;
    post_slug: string;
    post_title: string;
    helpful: boolean;
    reason: string;
    comment: string;
    resolved: boolean;
    created_at: string;
}

/** A row of GET /api/blog/tool-feedback-reports/ (answers about a /tools page). */
export interface ToolFeedbackReport {
    id: number;
    tool_slug: string;
    helpful: boolean;
    reason: string;
    comment: string;
    resolved: boolean;
    created_at: string;
}

/**
 * Editorial workflow (backend blog_engine/editorial_views.py), blog admins only:
 *
 *   revisions        GET  /api/blog/revisions/            (?status, ?post, ?search, ?page)
 *   revision         GET  /api/blog/revisions/:id/
 *   revisionCounts   GET  /api/blog/revisions/counts/
 *   apply / reject / revert  POST /api/blog/revisions/:id/<action>/  {note}
 *   feedback         GET  /api/blog/feedback-reports/     (?helpful, ?resolved, ?page)
 *   feedbackSummary  GET  /api/blog/feedback-reports/summary/
 *   resolveFeedback  POST /api/blog/feedback-reports/:id/resolve/
 *   toolFeedback / toolFeedbackSummary / resolveToolFeedback: the same under /api/blog/tool-feedback-reports/
 */
export const blogEditorialAPI = {
    revisions: (params: { status?: string; post?: number; search?: string; page?: number; kind?: 'new' | 'rewrite' }) =>
        api.get<{ count: number; results: BlogRevisionRow[] } | BlogRevisionRow[]>('/blog/revisions/', { params }),
    revision: (id: number) => api.get<BlogRevisionDetail>(`/blog/revisions/${id}/`),
    revisionCounts: () => api.get<Partial<Record<RevisionStatus, number>>>('/blog/revisions/counts/'),
    apply: (id: number, note: string) => api.post<BlogRevisionDetail>(`/blog/revisions/${id}/apply/`, { note }),
    reject: (id: number, note: string) => api.post<BlogRevisionDetail>(`/blog/revisions/${id}/reject/`, { note }),
    revert: (id: number, note: string) => api.post<BlogRevisionDetail>(`/blog/revisions/${id}/revert/`, { note }),
    feedback: (params: { helpful?: string; resolved?: string; page?: number }) =>
        api.get<{ count: number; results: BlogFeedbackReport[] } | BlogFeedbackReport[]>('/blog/feedback-reports/', { params }),
    feedbackSummary: () =>
        api.get<{ post: number; slug: string; title: string; yes: number; no: number; open: number }[]>('/blog/feedback-reports/summary/'),
    resolveFeedback: (id: number) => api.post<BlogFeedbackReport>(`/blog/feedback-reports/${id}/resolve/`),
    toolFeedback: (params: { helpful?: string; resolved?: string; tool?: string; page?: number }) =>
        api.get<{ count: number; results: ToolFeedbackReport[] } | ToolFeedbackReport[]>('/blog/tool-feedback-reports/', { params }),
    toolFeedbackSummary: () =>
        api.get<{ tool: string; yes: number; no: number; open: number }[]>('/blog/tool-feedback-reports/summary/'),
    resolveToolFeedback: (id: number) => api.post<ToolFeedbackReport>(`/blog/tool-feedback-reports/${id}/resolve/`),
    reviewers: () => api.get<MedicalReviewerAdmin[]>('/blog/reviewers/'),
    /** Record that `reviewer` reviewed the post's saved text on `reviewed_on` (confirm must be true). */
    recordReview: (postId: number, body: { reviewer: number; reviewed_on: string; confirm: true }) =>
        api.post<BlogPostAdmin>(`/blog/posts/${postId}/medical-review/`, body),
    removeReview: (postId: number) => api.delete<BlogPostAdmin>(`/blog/posts/${postId}/medical-review/`),
};

export interface BlogListParams {
    page?: number;
    page_size?: number;
    search?: string;
    category?: string;
    difficulty?: string;
    is_published?: string;
    pinned?: string;
    thin?: string;
    ordering?: string;
}

/** POST /api/blog/images/ answer: `src` is the path to put in the post (on the API origin). */
export interface BlogImageUpload {
    src: string;
    width: number;
    height: number;
    bytes: number;
    mime: string;
}

/** The API's origin ('' when the API is reached through a relative proxy path). */
export function blogApiOrigin(base: string = API_BASE_URL): string {
    try {
        return /^https?:\/\//i.test(base) ? new URL(base).origin : '';
    } catch {
        return '';
    }
}

/** A stored /api/... media path as the browser loads it. */
export function blogMediaUrl(src: string, origin: string = blogApiOrigin()): string {
    return src.startsWith('/api/') && origin ? `${origin}${src}` : src;
}

export const blogAPI = {
    list: (params?: BlogListParams) =>
        api.get('/blog/posts/', { params }),

    facets: () =>
        api.get<BlogFacets>('/blog/posts/facets/'),

    get: (id: number) =>
        api.get<BlogPostAdmin>(`/blog/posts/${id}/`),

    getBySlug: (slug: string) =>
        api.get<BlogPostAdmin>(`/blog/posts/by-slug/${encodeURIComponent(slug)}/`),

    create: (data: Partial<BlogPostAdmin>) =>
        api.post<BlogPostAdmin>('/blog/posts/', data),

    update: (id: number, data: Partial<BlogPostAdmin>) =>
        api.patch<BlogPostAdmin>(`/blog/posts/${id}/`, data),

    remove: (id: number) =>
        api.delete(`/blog/posts/${id}/`),

    togglePublish: (id: number) =>
        api.post<{ id: number; is_published: boolean; message: string }>(`/blog/posts/${id}/toggle-publish/`),

    uploadImage: (file: File) => {
        const form = new FormData();
        form.append('file', file);
        // Content-Type undefined: the browser sets multipart/form-data with its boundary.
        return api.post<BlogImageUpload>('/blog/images/', form, { headers: { 'Content-Type': undefined } });
    },

    /**
     * Refresh the public blog pages now (this site's route handler checks the
     * caller is an admin with the API). Without it they update within ~10 min.
     */
    revalidate: (slugs: string[]) =>
        api.post<{ revalidated: boolean; slugs: string[] }>(
            `${typeof window === 'undefined' ? '' : window.location.origin}/api/blog-revalidate`,
            { slugs: slugs.filter(Boolean) },
        ),
};
