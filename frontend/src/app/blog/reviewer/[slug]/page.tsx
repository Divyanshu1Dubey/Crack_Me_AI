import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2, ChevronLeft, Stethoscope } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildPageMetadata, jsonLdString } from '@/lib/metadata';
import { formatPostDate, loadMedicalReviewer } from '@/lib/blog';
import { siteUrl } from '@/lib/seo';

interface PageProps {
    params: Promise<{ slug: string }>;
}

// Reviewer profiles come from the database (verified, consenting reviewers only: blog_engine.MedicalReviewer).
export const revalidate = 300;
export const dynamicParams = true;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { slug } = await params;
    const reviewer = await loadMedicalReviewer(slug);
    if (!reviewer) return { title: 'Reviewer not found', robots: { index: false } };
    return buildPageMetadata({
        title: `${reviewer.name}, ${reviewer.qualifications} — Medical reviewer, CrackCMS`,
        description: `${reviewer.name} (${reviewer.specialty}) reviews CrackCMS articles. Identity and registration verified by CrackCMS.`,
        path: `/blog/reviewer/${reviewer.slug}`,
    });
}

/**
 * A medical reviewer's profile: verified qualifications, specialty and the articles they reviewed (only reviews
 * that still cover the article's current text). The API lists only reviewers the owner verified and who agreed to
 * be named; any other slug is a 404.
 */
export default async function ReviewerPage({ params }: PageProps) {
    const { slug } = await params;
    const reviewer = await loadMedicalReviewer(slug);
    if (!reviewer) notFound();
    const path = `/blog/reviewer/${reviewer.slug}`;
    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: reviewer.name,
        jobTitle: `Medical reviewer (${reviewer.specialty})`,
        hasCredential: reviewer.qualifications,
        description: reviewer.bio || undefined,
        url: `${siteUrl}${path}`,
        ...(reviewer.profileUrl ? { sameAs: [reviewer.profileUrl] } : {}),
    };

    return (
        <div className="min-h-screen bg-background text-foreground">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
                <Breadcrumbs items={[{ name: 'Blog', path: '/blog' }, { name: reviewer.name, path }]} />
                <Link href="/blog" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" /> All articles
                </Link>
                <header className="mt-6 rounded-2xl border border-border bg-card p-6">
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        <Stethoscope className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Medical reviewer
                    </p>
                    <h1 className="mt-2 text-3xl font-black tracking-tight">{reviewer.name}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">{reviewer.qualifications} · {reviewer.specialty}</p>
                    {reviewer.registration ? <p className="mt-1 text-sm text-muted-foreground">{reviewer.registration}</p> : null}
                    {reviewer.verifiedOn ? (
                        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Identity and registration checked by CrackCMS on {formatPostDate(reviewer.verifiedOn)}
                        </p>
                    ) : null}
                    {reviewer.bio ? <p className="mt-4 text-sm leading-relaxed text-foreground/90">{reviewer.bio}</p> : null}
                    {reviewer.profileUrl ? (
                        <a href={reviewer.profileUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">
                            Professional profile ↗
                        </a>
                    ) : null}
                </header>
                <section className="mt-8" aria-labelledby="reviewed-heading">
                    <h2 id="reviewed-heading" className="text-lg font-bold">Articles reviewed</h2>
                    {reviewer.reviewedPosts.length === 0 ? (
                        <p className="mt-2 text-sm text-muted-foreground">No current reviews yet.</p>
                    ) : (
                        <ul className="mt-3 space-y-2">
                            {reviewer.reviewedPosts.map((post) => (
                                <li key={post.slug} className="rounded-xl border border-border bg-card p-4">
                                    <Link href={`/blog/${post.slug}`} className="font-semibold text-foreground hover:underline">{post.title}</Link>
                                    <p className="mt-1 text-xs text-muted-foreground">Reviewed {formatPostDate(post.reviewedOn)}</p>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
                <p className="mt-8 text-xs text-muted-foreground">
                    How reviews work: <Link href="/medical-review-policy" className="underline">medical review policy</Link>. A review covers the
                    version of the article the reviewer read; when the article changes, the review is no longer shown until it is reviewed again.
                </p>
            </div>
        </div>
    );
}
