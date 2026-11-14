import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Building2, CalendarClock, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { breadcrumbSchema, buildPageMetadata, graphSchema, jsonLdString } from '@/lib/metadata';
import { formatPostDate } from '@/lib/blog';
import { jobPath, jobPostingSchema, loadVerifiedJob } from '@/lib/publicJobs';

interface PageProps {
    params: Promise<{ id: string }>;
}

export const revalidate = 3600;
export const dynamicParams = true;

async function jobFor(params: PageProps['params']) {
    const { id } = await params;
    return /^\d{1,9}$/.test(id) ? loadVerifiedJob(Number(id)) : null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const job = await jobFor(params);
    if (!job) return { title: 'Opening not found', robots: { index: false } };
    const where = [job.organisation, job.location].filter(Boolean).join(', ');
    return buildPageMetadata({
        title: `${job.title}${where ? ` — ${where}` : ''}`,
        description: `${job.title}${where ? ` at ${where}` : ''}. Checked against the official notification${job.expiresAt ? `; apply by ${formatPostDate(job.expiresAt)}` : ''}.`.slice(0, 160),
        path: jobPath(job),
    });
}

/**
 * One verified opening with JobPosting structured data (lib/publicJobs.ts). The API answers 404 once the listing
 * expires, is withdrawn or its verification lapses, and so does this page.
 */
export default async function OpeningPage({ params }: PageProps) {
    const job = await jobFor(params);
    if (!job) notFound();
    const crumbs = [
        { name: 'Government doctor jobs', path: '/government-doctor-jobs' },
        { name: 'Verified openings', path: '/government-doctor-jobs/openings' },
        { name: job.title, path: jobPath(job) },
    ];
    return (
        <div className="min-h-screen bg-background text-foreground">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(graphSchema([jobPostingSchema(job), breadcrumbSchema(crumbs)])) }} />
            <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
                <Breadcrumbs items={crumbs} />
                <h1 className="mt-4 text-3xl font-black tracking-tight">{job.title}</h1>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {job.organisation ? <span className="inline-flex items-center gap-1"><Building2 className="h-4 w-4" aria-hidden="true" />{job.organisation}</span> : null}
                    {job.location ? <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden="true" />{job.location}</span> : null}
                    {job.expiresAt ? <span className="inline-flex items-center gap-1"><CalendarClock className="h-4 w-4" aria-hidden="true" />Apply by {formatPostDate(job.expiresAt)}</span> : null}
                </div>
                {job.verifiedAt ? (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-800 dark:text-emerald-200">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Checked against the official notification on {formatPostDate(job.verifiedAt)}
                    </p>
                ) : null}

                {job.description ? <div className="mt-6 whitespace-pre-line text-sm leading-relaxed text-foreground/90">{job.description}</div> : null}
                {job.eligibility ? (
                    <section className="mt-6 rounded-2xl border border-border bg-card p-5" aria-labelledby="eligibility">
                        <h2 id="eligibility" className="text-base font-bold">Eligibility (summary)</h2>
                        <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{job.eligibility}</p>
                    </section>
                ) : null}
                {job.salary ? <p className="mt-4 text-sm"><strong>Pay (as notified):</strong> {job.salary}</p> : null}

                <div className="mt-6 flex flex-wrap gap-2">
                    <a href={job.applyLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-95">
                        Apply on the official site <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                    <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-border px-5 py-2.5 text-sm font-bold hover:bg-muted">
                        Official notification <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                </div>
                <p className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs text-muted-foreground">
                    The official notification is the only authority on eligibility, reservation, fees and dates. CrackCMS never
                    charges for an application and is not the recruiting body. Spotted an error? <Link href="/contact" className="underline">Tell us</Link>.
                </p>
            </div>
        </div>
    );
}
