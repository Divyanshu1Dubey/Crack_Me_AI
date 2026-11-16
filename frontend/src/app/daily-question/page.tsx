import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CalendarDays } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import DailyQuestionCard from '@/components/DailyQuestionCard';
import EmbedSnippet from '@/components/tools/EmbedSnippet';
import { loadDailyQuestion, subjectPracticeHref } from '@/lib/dailyQuestion';
import { breadcrumbSchema, buildPageMetadata, jsonLdString } from '@/lib/metadata';
import { siteUrl } from '@/lib/seo';

const PATH = '/daily-question';
// A new question each day (DAILY_REVALIDATE_SECONDS; a literal, as Next.js reads route segment config statically).
export const revalidate = 3600;

export const metadata: Metadata = buildPageMetadata({
    title: 'UPSC CMS question of the day (with the official answer)',
    description: 'One UPSC CMS previous-year question every day, answered from UPSC\'s official answer key. Try it, then practise more from the same subject.',
    path: PATH,
});

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** One official-key UPSC CMS question a day (backend questions.views_daily), with links into the question bank. */
export default async function DailyQuestionPage() {
    const q = await loadDailyQuestion();
    const crumbs = [{ name: 'UPSC CMS', path: '/cms' }, { name: 'Question of the day', path: PATH }];
    return (
        <div className="min-h-screen bg-background text-foreground">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbSchema(crumbs)) }} />
            <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
                <Breadcrumbs items={crumbs} />
                <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">UPSC CMS question of the day</h1>
                {q ? (
                    <>
                        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1"><CalendarDays className="h-4 w-4" aria-hidden="true" />{day(q.date)}</span>
                            <span>UPSC CMS {q.year}{q.subject ? ` · ${q.subject}` : ''}</span>
                        </p>
                        <div className="mt-6">
                            <DailyQuestionCard question={q.question} options={q.options} answer={q.answer} year={q.year} />
                        </div>
                        <div className="mt-6 flex flex-wrap gap-2 text-sm">
                            <Link href={subjectPracticeHref(q.subject)} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground">
                                Practise more {q.subject || 'UPSC CMS'} questions <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            <Link href={`/practice?id=${q.id}`} className="rounded-lg border border-border px-4 py-2 font-medium hover:bg-muted">
                                Open this question in the question bank
                            </Link>
                        </div>
                    </>
                ) : (
                    <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground" role="status">
                        Today&apos;s question is not available right now. Meanwhile, practise UPSC CMS previous-year questions in the{' '}
                        <Link href="/questions?exam=cms" className="font-medium text-primary underline">question bank</Link>.
                    </p>
                )}
                <p className="mt-8 text-xs text-muted-foreground">
                    Questions come from past UPSC CMS papers and only from those whose answer is UPSC&apos;s official answer key. A new question appears every day.
                </p>
                <div className="mt-6">
                    <EmbedSnippet slug="daily-question" title="UPSC CMS question of the day" siteUrl={siteUrl} fullPath={PATH}
                        height={560} label="Embed the question of the day" what="the daily question" />
                </div>
            </div>
        </div>
    );
}
