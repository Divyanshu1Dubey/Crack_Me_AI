import type { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import NewsletterSignup from '@/components/blog/NewsletterSignup';
import OpeningsList from '@/components/jobs/OpeningsList';
import { breadcrumbSchema, buildPageMetadata, jsonLdString } from '@/lib/metadata';
import { loadVerifiedJobs } from '@/lib/publicJobs';

// Openings follow the verified listings in the database (/admin/jobs); an expired one drops out within the hour.
export const revalidate = 3600;

const PATH = '/government-doctor-jobs/openings';

export const metadata: Metadata = buildPageMetadata({
    title: 'Verified government doctor jobs in India (from official notifications)',
    description: 'Openings for MBBS doctors checked against the official recruitment notification, with the deadline and the official apply link.',
    path: PATH,
});

/**
 * Public, server-rendered list of verified openings (lib/publicJobs.ts) with browser-side filters (OpeningsList) and the
 * jobs e-mail sign-up (double opt-in). Each opening links to its own page, which carries the JobPosting structured
 * data; this list page carries none (Google reads jobs from their own pages).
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
                    <OpeningsList jobs={jobs} />
                )}

                <div className="mt-10">
                    <NewsletterSignup source="jobs-openings" defaultTopics={['jobs']} title="New verified openings by e-mail"
                        blurb="Openings are e-mailed only after we check them against the official notification. You confirm your address first; unsubscribe with one click." />
                </div>

                <p className="mt-8 text-xs text-muted-foreground">
                    Signed-in students can bookmark openings and filter them by exam on the <Link href="/jobs" className="underline">Jobs page</Link>.
                    Preparing for the central Medical Officer exam? Start with <Link href="/cms" className="underline">UPSC CMS</Link>.
                </p>
            </div>
        </div>
    );
}
