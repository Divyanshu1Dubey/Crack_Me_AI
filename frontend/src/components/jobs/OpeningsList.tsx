'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Building2, CalendarClock, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { formatPostDate } from '@/lib/blogText';
import { NO_FILTERS, filterOpenings, jobPath, optionsOf, type OpeningFilters } from '@/lib/jobFilters';
import type { PublicJob } from '@/lib/publicJobs';

const fieldClass = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40';

/**
 * The verified openings with filters (location, organisation, category, closing soon, words). The server renders
 * every opening; the filters only hide some in the browser, so search engines and readers without JavaScript see
 * the full list.
 */
export default function OpeningsList({ jobs }: { jobs: PublicJob[] }) {
    const [filters, setFilters] = useState<OpeningFilters>(NO_FILTERS);
    const shown = useMemo(() => filterOpenings(jobs, filters), [jobs, filters]);
    const set = <K extends keyof OpeningFilters>(key: K, value: OpeningFilters[K]) => setFilters((f) => ({ ...f, [key]: value }));
    const filtered = shown.length !== jobs.length;
    const selects: { key: 'location' | 'organisation' | 'category'; label: string }[] = [
        { key: 'location', label: 'Location' }, { key: 'organisation', label: 'Organisation' }, { key: 'category', label: 'Type of post' },
    ];

    return (
        <div className="mt-8">
            {jobs.length > 1 && (
                <form role="search" aria-label="Filter openings" className="grid gap-3 rounded-2xl border border-border bg-muted/20 p-4 sm:grid-cols-2 lg:grid-cols-3"
                      onSubmit={(e) => e.preventDefault()}>
                    <label className="text-sm sm:col-span-2 lg:col-span-3">
                        <span className="mb-1 block font-medium">Search</span>
                        <input type="search" value={filters.q} onChange={(e) => set('q', e.target.value)} placeholder="e.g. medical officer, AIIMS, Delhi" className={fieldClass} />
                    </label>
                    {selects.map(({ key, label }) => {
                        const options = optionsOf(jobs, key);
                        if (options.length < 2) return null;
                        return (
                            <label key={key} className="text-sm">
                                <span className="mb-1 block font-medium">{label}</span>
                                <select value={filters[key]} onChange={(e) => set(key, e.target.value)} className={fieldClass}>
                                    <option value="">All</option>
                                    {options.map((o) => <option key={o} value={o}>{o}</option>)}
                                </select>
                            </label>
                        );
                    })}
                    <label className="flex items-center gap-2 self-end text-sm">
                        <input type="checkbox" className="h-4 w-4 accent-primary" checked={filters.closingWithinDays > 0}
                               onChange={(e) => set('closingWithinDays', e.target.checked ? 14 : 0)} />
                        Closing in the next 14 days
                    </label>
                    <p className="flex items-center justify-between gap-2 text-xs text-muted-foreground sm:col-span-2 lg:col-span-3" role="status">
                        <span>Showing {shown.length} of {jobs.length} openings</span>
                        {filtered && <button type="button" onClick={() => setFilters(NO_FILTERS)} className="font-medium text-primary hover:underline">Clear filters</button>}
                    </p>
                </form>
            )}

            {shown.length === 0 ? (
                <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">No opening matches these filters.</p>
            ) : (
                <ul className="mt-6 space-y-3" data-jobs={jobs.length}>
                    {shown.map((job) => (
                        <li key={job.id} className="rounded-2xl border border-border bg-card p-5">
                            <Link href={jobPath(job)} className="text-lg font-bold text-foreground hover:underline">{job.title}</Link>
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                {job.organisation ? <span className="inline-flex items-center gap-1"><Building2 className="h-3.5 w-3.5" aria-hidden="true" />{job.organisation}</span> : null}
                                {job.location ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{job.location}</span> : null}
                                {job.expiresAt ? <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />Apply by {formatPostDate(job.expiresAt)}</span> : null}
                                {job.verifiedAt ? <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />Checked {formatPostDate(job.verifiedAt)}</span> : null}
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2 text-sm">
                                <Link href={jobPath(job)} className="rounded-lg border border-border px-3 py-1.5 font-semibold hover:bg-muted">Details</Link>
                                <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 hover:bg-muted">
                                    Official notification <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
