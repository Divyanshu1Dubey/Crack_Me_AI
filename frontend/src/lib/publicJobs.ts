/**
 * Verified government doctor openings for the public, server-rendered pages /government-doctor-jobs/openings
 * (list) and /government-doctor-jobs/openings/<id> (one opening, with JobPosting structured data).
 *
 * The API (backend jobs.views.JobViewSet, list / retrieve, no sign-in) returns only listings an admin checked
 * against the official notification and approved, verified recently and not past their deadline
 * (jobs.official_sources.public_filter). Nothing here creates or guesses a vacancy: an empty API is an empty page.
 * A failed read is an empty list / a 404, never a build failure; pages revalidate hourly, so an expired or
 * withdrawn opening drops out within the hour.
 */
import { blogApiBaseUrl } from '@/lib/blog';
import { siteUrl } from '@/lib/seo';

export const JOBS_REVALIDATE_SECONDS = 3600;
const TIMEOUT_MS = 10_000;

export interface PublicJob {
    id: number;
    title: string;
    organisation: string;
    location: string;
    category: string;
    description: string;
    eligibility: string;
    salary: string;
    applyLink: string;
    sourceUrl: string;
    postedAt: string;
    expiresAt: string | null;
    verifiedAt: string | null;
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const https = (v: unknown) => (/^https:\/\/[^\s]+$/i.test(text(v)) ? text(v) : '');
const isoOrNull = (v: unknown) => {
    const s = text(v);
    return s && !Number.isNaN(Date.parse(s)) ? s : null;
};

/** A public opening from an API record, or null when it lacks what the page needs (title, official links). */
export function jobFromRecord(input: unknown): PublicJob | null {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
    const r = input as Record<string, unknown>;
    const id = typeof r.id === 'number' && Number.isInteger(r.id) ? r.id : NaN;
    const title = text(r.title);
    const applyLink = https(r.apply_link);
    const sourceUrl = https(r.source_url);
    const postedAt = isoOrNull(r.posted_at);
    if (!Number.isFinite(id) || !title || !applyLink || !sourceUrl || !postedAt) return null;
    return {
        id,
        title,
        organisation: text(r.hospital),
        location: text(r.location),
        category: text(r.category_name),
        description: text(r.description),
        eligibility: text(r.eligibility_summary),
        salary: text(r.salary),
        applyLink,
        sourceUrl,
        postedAt,
        expiresAt: isoOrNull(r.expires_at),
        verifiedAt: isoOrNull(r.last_verified_at),
    };
}

async function apiGet(path: string): Promise<{ status: number; data: unknown }> {
    const res = await fetch(`${blogApiBaseUrl()}${path}`, {
        headers: { Accept: 'application/json', 'User-Agent': 'cracklabs-web-jobs (Next.js server)' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        next: { revalidate: JOBS_REVALIDATE_SECONDS, tags: ['jobs'] },
    } as RequestInit);
    if (res.status === 404) return { status: 404, data: null };
    if (!res.ok) throw new Error(`the jobs API answered ${res.status}`);
    return { status: res.status, data: await res.json() };
}

/** The verified openings, newest first ([] when there are none or the API cannot be reached). */
export async function loadVerifiedJobs(): Promise<PublicJob[]> {
    if ((process.env.BLOG_SOURCE || '').trim().toLowerCase() === 'static') return [];
    try {
        const { data } = await apiGet('/jobs/?page_size=100&ordering=-posted_at');
        const rows = Array.isArray(data) ? data : (data as { results?: unknown[] } | null)?.results;
        return Array.isArray(rows) ? rows.map(jobFromRecord).filter((j): j is PublicJob => j !== null) : [];
    } catch {
        return [];
    }
}

/** One verified opening, or null (unknown, expired, withdrawn, or the API cannot be reached). */
export async function loadVerifiedJob(id: number): Promise<PublicJob | null> {
    if (!Number.isInteger(id) || id <= 0) return null;
    if ((process.env.BLOG_SOURCE || '').trim().toLowerCase() === 'static') return null;
    try {
        const { status, data } = await apiGet(`/jobs/${id}/`);
        return status === 404 ? null : jobFromRecord(data);
    } catch {
        return null;
    }
}

export const jobPath = (job: Pick<PublicJob, 'id'>) => `/government-doctor-jobs/openings/${job.id}`;

function escapeHtml(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * schema.org JobPosting for one opening's page (Google reads it from the job's own page, not from lists).
 * Only facts the listing has: no salary object (the listing's pay is free text), no employment type.
 */
export function jobPostingSchema(job: PublicJob) {
    const paragraphs = [job.description, job.eligibility ? `Eligibility: ${job.eligibility}` : '']
        .filter(Boolean)
        .flatMap((block) => block.split(/\n{2,}/))
        .map((p) => `<p>${escapeHtml(p.trim()).replace(/\n/g, '<br>')}</p>`);
    return {
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        title: job.title,
        description: paragraphs.join('') || `<p>${escapeHtml(job.title)}</p>`,
        datePosted: job.postedAt.slice(0, 10),
        ...(job.expiresAt ? { validThrough: job.expiresAt } : {}),
        hiringOrganization: { '@type': 'Organization', name: job.organisation || 'Government of India' },
        jobLocation: {
            '@type': 'Place',
            address: { '@type': 'PostalAddress', ...(job.location ? { addressLocality: job.location } : {}), addressCountry: 'IN' },
        },
        directApply: false,
        url: `${siteUrl}${jobPath(job)}`,
    };
}
