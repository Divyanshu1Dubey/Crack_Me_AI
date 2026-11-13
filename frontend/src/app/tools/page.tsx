import type { Metadata } from 'next';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildGuideMetadata } from '@/components/GuideLayout';
import ToolsExplorer from '@/components/tools/ToolsExplorer';
import { CMS_TOOLS, TOOL_GROUPS, toolCards } from '@/lib/medcalc/catalog';
import { CALCULATORS } from '@/lib/medcalc/registry';
import { jsonLdString } from '@/lib/metadata';
import { siteUrl } from '@/lib/seo';

const title = 'Medical calculators and UPSC CMS tools';
const description = 'Free medical calculators (BMI, eGFR, GCS, QTc, CURB-65), PSM biostatistics and UPSC CMS planning tools, each with its formula, sources and limits.';

export const metadata: Metadata = {
    ...buildGuideMetadata({ title, description, slug: 'tools', path: '/tools' }),
    keywords: ['medical calculator', 'clinical calculators', 'biostatistics calculator', 'UPSC CMS tools', 'PSM formulas', 'eGFR calculator', 'GCS calculator'],
};

export default function ToolsHubPage() {
    const cards = toolCards();
    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'CollectionPage',
                name: title,
                description,
                url: `${siteUrl}/tools`,
                inLanguage: 'en-IN',
                mainEntity: {
                    '@type': 'ItemList',
                    numberOfItems: cards.length,
                    itemListElement: cards.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.title, url: `${siteUrl}${c.href}` })),
                },
            },
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                    { '@type': 'ListItem', position: 2, name: 'Tools', item: `${siteUrl}/tools` },
                ],
            },
        ],
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'Tools', path: '/tools' }]} />
                </div>
                <header className="mx-auto max-w-6xl px-4 pb-8 pt-8 sm:px-6">
                    <h1 className="text-3xl font-black tracking-tight sm:text-5xl">Medical calculators &amp; exam tools</h1>
                    <p className="mt-4 max-w-3xl text-lg text-muted-foreground">
                        {CALCULATORS.length} clinical, biostatistics and study calculators and {CMS_TOOLS.length} UPSC CMS planning tools.
                        Every calculator shows its formula, how to read the result, its limitations and the published source it comes from.
                    </p>
                </header>
                <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
                    <ToolsExplorer groups={TOOL_GROUPS} cards={cards} />
                    <section className="mt-14 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
                        <h2 className="text-base font-bold text-foreground">How these tools are built</h2>
                        <ul className="mt-3 list-disc space-y-1.5 pl-5">
                            <li>Each formula follows its original publication or a standard definition, named on the tool&apos;s page.</li>
                            <li>Every calculator is tested against worked examples before it is published.</li>
                            <li>Scores stop at the published risk category: no tool gives a diagnosis, a drug dose or a treatment plan.</li>
                            <li>They are for learning and exam preparation; clinical decisions belong to a clinician and local protocols.</li>
                        </ul>
                    </section>
                </main>
            </div>
        </>
    );
}
