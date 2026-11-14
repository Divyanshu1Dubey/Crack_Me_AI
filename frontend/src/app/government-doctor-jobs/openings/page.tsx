import type { Metadata } from 'next';
import Link from 'next/link';
import { Building2, CalendarClock, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { breadcrumbSchema, buildPageMetadata, jsonLdString } from '@/lib/metadata';
import { formatPostDate } from '@/lib/blog';
import { jobPath, loadVerifiedJobs } from '@/lib/publicJobs';

// Openings follow the verified listings in the database (/admin/jobs); an expired one drops out within the hour.
export const revalidate = 3600;

const PATH = '/government-doctor-jobs/openings';

export const metadata: Metadata = buildPageMetadata({
    title: 'Verified government doctor jobs in India (from official notifications)',
    description: 'Openings for MBBS doctors checked against the official recruitment notification, with the deadline and the official apply link.',
    path: PATH,
});

/**
 * Public, server-rendered list of verified openings (lib/publicJobs.ts). Each opening links to its own page, which
 * carries the JobPosting structured data; this list page carries none (Google reads jobs from their own pages).
 */
export default async function VerifiedOpeningsPage() {
    const jobs = await loadVerifiedJobs();
    const crumbs = [{ name: 'Government doctor jobs', path: '/government-doctor-jobs' }, { name: 'Verified openings', path: PATH }];
    return (
        <div className="min-h-screen bg-background text-foreground">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbSchema(crumbs)) }} />
            <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
                <Breadcrumbs items={crumbs} />
                <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Verified government doctor openings</h1>
                <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
                    Every opening here was checked by the CrackCMS team against its official recruitment notification, and
                    stays listed only while that check is recent and the deadline has not passed. Always read the official
                    notification before applying: it is the only authority on eligibility, dates and fees.
                </p>

                {jobs.length === 0 ? (
                    <div className="mt-8 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground" data-jobs="none">
                        <p className="font-semibold text-foreground">No verified openings are listed right now.</p>
                        <p className="mt-2">
                            We add an opening only after checking it against the official notification. Meanwhile, recruitment notices are
                            published on <a href="https://upsc.gov.in" className="underline" target="_blank" rel="noopener noreferrer">upsc.gov.in</a> (UPSC CMS),
                            on state public service commission sites, and on the National Health Mission site <a href="https://nhm.gov.in" className="underline" target="_blank" rel="noopener noreferrer">nhm.gov.in</a>.
                        </p>
                    </div>
                ) : (
                    <ul className="mt-8 space-y-3" data-jobs={jobs.length}>
                        {jobs.map((job) => (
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

                <p className="mt-8 text-xs text-muted-foreground">
                    Signed-in students can bookmark openings and filter them by exam on the <Link href="/jobs" className="underline">Jobs page</Link>.
                    Preparing for the central Medical Officer exam? Start with <Link href="/cms" className="underline">UPSC CMS</Link>.
                </p>
            </div>
        </div>
    );
}
