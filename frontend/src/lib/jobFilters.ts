/**
 * Filters of the public verified-openings list (/government-doctor-jobs/openings): pure functions over the openings
 * the page already has, so the list stays server-rendered and the filters run in the browser. Tested in
 * tests/unit/public-jobs.test.ts.
 */
import type { PublicJob } from './publicJobs';

export interface OpeningFilters {
    /** Words to find in the title, organisation, location or description. */
    q: string;
    location: string;
    organisation: string;
    category: string;
    /** Only openings whose deadline is within this many days (0: any). */
    closingWithinDays: number;
}

export const NO_FILTERS: OpeningFilters = { q: '', location: '', organisation: '', category: '', closingWithinDays: 0 };

const DAY_MS = 24 * 60 * 60 * 1000;

/** The public page of one opening. */
export const jobPath = (job: Pick<PublicJob, 'id'>) => `/government-doctor-jobs/openings/${job.id}`;

/** The distinct non-empty values of a field, sorted, for a filter's options. */
export function optionsOf(jobs: PublicJob[], field: 'location' | 'organisation' | 'category'): string[] {
    return [...new Set(jobs.map((j) => j[field].trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en-IN'));
}

export function filterOpenings(jobs: PublicJob[], f: OpeningFilters, now: Date = new Date()): PublicJob[] {
    const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
    return jobs.filter((job) => {
        if (f.location && job.location !== f.location) return false;
        if (f.organisation && job.organisation !== f.organisation) return false;
        if (f.category && job.category !== f.category) return false;
        if (f.closingWithinDays > 0) {
            const deadline = job.expiresAt ? Date.parse(job.expiresAt) : NaN;
            if (Number.isNaN(deadline) || deadline - now.getTime() > f.closingWithinDays * DAY_MS) return false;
        }
        if (words.length) {
            const text = `${job.title} ${job.organisation} ${job.location} ${job.description}`.toLowerCase();
            if (!words.every((w) => text.includes(w))) return false;
        }
        return true;
    });
}
