import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CalculatorWidget from '@/components/tools/CalculatorWidget';
import { CALCULATORS, getCalculator } from '@/lib/medcalc/registry';
import { siteName, siteUrl } from '@/lib/seo';

interface PageProps {
    params: Promise<{ slug: string }>;
}

// Other sites show these pages in an iframe (vercel.json allows framing for /embed/ only). They are not indexed:
// the tool's own page under /tools is the canonical one, with the formula, sources and FAQs.
export const dynamicParams = false;

export function generateStaticParams() {
    return CALCULATORS.filter((c) => c.compute || c.widget).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { slug } = await params;
    const def = getCalculator(slug);
    if (!def) return {};
    return {
        title: def.title, // the root layout's template adds "| CrackCMS"
        description: def.summary,
        alternates: { canonical: `${siteUrl}/tools/${slug}` },
        robots: { index: false, follow: true },
    };
}

/** An embeddable calculator: the tool, a one-line disclaimer and a link back to its full page on CrackCMS. */
export default async function EmbeddedCalculatorPage({ params }: PageProps) {
    const { slug } = await params;
    const def = getCalculator(slug);
    if (!def) notFound();
    const fullPage = `${siteUrl}/tools/${slug}`;
    return (
        <div className="min-h-screen bg-background p-3 text-foreground sm:p-4" data-embed={slug}>
            <h1 className="mb-3 text-base font-bold leading-snug">{def.title}</h1>
            <CalculatorWidget slug={slug} />
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                Educational tool: not a diagnosis or treatment advice. Formula, sources and limitations on the{' '}
                <a href={fullPage} target="_blank" rel="noopener" className="font-medium text-primary underline">full page</a>.
                {' '}Powered by{' '}
                <a href={siteUrl} target="_blank" rel="noopener" className="font-semibold text-foreground underline">{siteName}</a>.
            </p>
        </div>
    );
}
