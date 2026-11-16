import type { Metadata } from 'next';
import DailyQuestionCard from '@/components/DailyQuestionCard';
import { loadDailyQuestion } from '@/lib/dailyQuestion';
import { siteName, siteUrl } from '@/lib/seo';

// The question of the day for other sites' iframes (vercel.json allows framing for /embed/ only). Not indexed: the
// canonical page is /daily-question. A new question each day, like that page (a literal: Next.js reads it statically).
export const revalidate = 3600;

export const metadata: Metadata = {
    title: 'UPSC CMS question of the day', // the root layout's template adds "| CrackCMS"
    description: 'One UPSC CMS previous-year question a day, answered from UPSC\'s official answer key.',
    alternates: { canonical: `${siteUrl}/daily-question` },
    robots: { index: false, follow: true },
};

/** The embeddable daily question: the question card and a link back to CrackCMS. */
export default async function EmbeddedDailyQuestionPage() {
    const q = await loadDailyQuestion();
    const fullPage = `${siteUrl}/daily-question`;
    return (
        <div className="min-h-screen bg-background p-3 text-foreground sm:p-4" data-embed="daily-question">
            <h1 className="mb-3 text-base font-bold leading-snug">UPSC CMS question of the day</h1>
            {q ? (
                <DailyQuestionCard question={q.question} options={q.options} answer={q.answer} year={q.year} />
            ) : (
                <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground" role="status">
                    Today&apos;s question is not available right now.
                </p>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                From past UPSC CMS papers, answered from UPSC&apos;s official answer key. More questions on the{' '}
                <a href={fullPage} target="_blank" rel="noopener" className="font-medium text-primary underline">full page</a>.
                {' '}Powered by{' '}
                <a href={siteUrl} target="_blank" rel="noopener" className="font-semibold text-foreground underline">{siteName}</a>.
            </p>
        </div>
    );
}
