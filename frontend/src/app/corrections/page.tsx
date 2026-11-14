import type { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import { loadCorrections, type CorrectionEntry } from '@/lib/blog';
import { toolCard } from '@/lib/medcalc/catalog';
import { TOOL_CORRECTIONS } from '@/lib/medcalc/corrections';
import { breadcrumbSchema, buildPageMetadata, graphSchema, jsonLdString } from '@/lib/metadata';

const PATH = '/corrections';
// Follows the published posts' revision histories, like the blog pages (a literal: Next.js reads it statically).
export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
    title: 'Corrections log: errors we found and fixed',
    description: 'Every correction made to a published CrackCMS article or calculator, with its date, and how to report an error you find.',
    path: PATH,
});

interface Row { date: string; note: string; href: string; title: string; kind: 'Article' | 'Calculator' }

/** The articles' corrections, or null when the log cannot be read right now (never shown as "no corrections"). */
async function articleCorrections(): Promise<CorrectionEntry[] | null> {
    try {
        return await loadCorrections();
    } catch {
        return null;
    }
}

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The public corrections log and how corrections work (the editorial policy's corrections section links here). */
export default async function CorrectionsPage() {
    const crumbs = [{ name: 'Editorial policy', path: '/editorial-policy' }, { name: 'Corrections', path: PATH }];
    const articles = await articleCorrections();
    const rows: Row[] = [
        ...(articles ?? []).map((e) => ({ date: e.date, note: e.note, href: `/blog/${e.slug}`, title: e.title, kind: 'Article' as const })),
        ...TOOL_CORRECTIONS.map((c) => ({ date: c.date, note: c.note, href: `/tools/${c.slug}`, title: toolCard(c.slug)?.title ?? c.slug, kind: 'Calculator' as const })),
    ].sort((a, b) => b.date.localeCompare(a.date));

    return (
        <div className="min-h-screen bg-background text-foreground">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(graphSchema([breadcrumbSchema(crumbs)])) }} />
            <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
                <Breadcrumbs items={crumbs} />
                <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Corrections</h1>
                <p className="mt-3 text-muted-foreground">
                    When we get something wrong in a published article or calculator, we fix it and say so. This page lists every
                    correction, newest first; each article also shows its own dated revision history.
                </p>

                <section aria-labelledby="log-heading" className="mt-8">
                    <h2 id="log-heading" className="text-xl font-bold">Corrections log</h2>
                    {articles === null && (
                        <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-muted-foreground" role="status">
                            The article corrections could not be loaded just now. Please try again in a few minutes.
                        </p>
                    )}
                    {rows.length === 0 && articles !== null ? (
                        <p className="mt-3 text-sm text-muted-foreground">No corrections have been recorded yet.</p>
                    ) : (
                        <ol className="mt-4 space-y-3">
                            {rows.map((row) => (
                                <li key={`${row.href}-${row.date}-${row.note}`} className="rounded-xl border border-border bg-card p-4 text-sm">
                                    <p className="text-xs text-muted-foreground">
                                        <time dateTime={row.date}>{day(row.date)}</time> · {row.kind}
                                    </p>
                                    <Link href={row.href} className="mt-1 block font-semibold text-foreground hover:underline">{row.title}</Link>
                                    <p className="mt-1 text-muted-foreground">{row.note}</p>
                                </li>
                            ))}
                        </ol>
                    )}
                </section>

                <section aria-labelledby="how-heading" className="mt-10 text-sm">
                    <h2 id="how-heading" className="text-xl font-bold">How corrections work</h2>
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted-foreground">
                        <li>Anyone can report an error with <strong>Report an error</strong> at the end of every article and calculator, or through the <Link href="/contact" className="underline">contact page</Link>. Reports are anonymous unless you choose to write to us.</li>
                        <li>An editor checks the report against the sources the page cites and, where they disagree, against the primary source.</li>
                        <li>If the page is wrong, the editor corrects it, adds a dated line marked <em>Correction</em> to its revision history, and the correction appears in this log. Corrections to clinical content follow the <Link href="/medical-review-policy" className="underline">medical review policy</Link>.</li>
                        <li>A calculator is corrected in its code together with a test of the corrected worked example.</li>
                    </ol>
                    <h3 className="mt-6 font-semibold text-foreground">What is listed here</h3>
                    <p className="mt-2 text-muted-foreground">
                        Factual errors: a wrong value, criterion, date, formula, answer or citation. Rewrites, new sections and updates
                        for new guidelines appear in the article&apos;s own revision history as updates, not in this log.
                        Our sourcing rules are in the <Link href="/editorial-policy" className="underline">editorial policy</Link>.
                    </p>
                </section>
            </div>
        </div>
    );
}
