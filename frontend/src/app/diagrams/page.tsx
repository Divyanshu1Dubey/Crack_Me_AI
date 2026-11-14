import type { Metadata } from 'next';
import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import DiagramFigure from '@/components/DiagramFigure';
import { DIAGRAMS, diagramSrc } from '@/lib/diagrams';
import { pubmedUrl } from '@/lib/medcalc/registry';
import { breadcrumbSchema, buildPageMetadata, graphSchema, jsonLdString } from '@/lib/metadata';
import { siteUrl } from '@/lib/seo';

const PATH = '/diagrams';
const LICENSE_URL = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';

export const metadata: Metadata = buildPageMetadata({
    title: 'Medical diagrams for exam revision (free to reuse with credit)',
    description: 'Original CrackCMS diagrams: ECG intervals, oxygen dissociation curve, normal distribution, 2×2 table, prevention and more, with sources and licence.',
    path: PATH,
});

/**
 * The image library: every original diagram with its caption, basis, licence, permission, attribution and review
 * status (lib/diagrams.ts), and schema.org ImageObject licence metadata.
 */
export default function DiagramsPage() {
    const crumbs = [{ name: 'Tools', path: '/tools' }, { name: 'Diagrams', path: PATH }];
    const images = DIAGRAMS.map((d) => ({
        '@type': 'ImageObject',
        contentUrl: `${siteUrl}${diagramSrc(d)}`,
        name: d.title,
        caption: d.caption,
        description: d.alt,
        license: LICENSE_URL,
        acquireLicensePage: `${siteUrl}${PATH}#reuse`,
        creditText: 'CrackCMS',
        creator: { '@type': 'Organization', name: 'CrackCMS', url: siteUrl },
        copyrightNotice: 'CrackCMS, CC BY-NC-SA 4.0',
        width: d.width,
        height: d.height,
        dateCreated: d.created,
    }));
    return (
        <div className="min-h-screen bg-background text-foreground">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(graphSchema([breadcrumbSchema(crumbs), ...images])) }} />
            <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
                <Breadcrumbs items={crumbs} />
                <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Medical diagrams</h1>
                <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
                    Original diagrams drawn for CrackCMS from published equations and standard definitions, for learning and exam
                    revision. Each lists what it is based on and whether a doctor has reviewed it. None is a clinical image of a real
                    patient.
                </p>
                <section id="reuse" className="mt-6 rounded-2xl border border-border bg-card p-5 text-sm">
                    <h2 className="text-base font-bold">Reuse</h2>
                    <p className="mt-2 text-muted-foreground">
                        Free for non-commercial use under <a href={LICENSE_URL} className="underline" target="_blank" rel="noopener noreferrer">CC BY-NC-SA 4.0</a>:
                        credit &quot;CrackCMS (cracklabs.app)&quot;, link to the licence, and share adaptations under the same licence. For
                        other uses, <Link href="/contact" className="underline">contact us</Link>. Spotted an error in a diagram? Tell us and we
                        will correct it.
                    </p>
                </section>
                <div className="mt-8 space-y-12">
                    {DIAGRAMS.map((d, index) => (
                        <section key={d.id} id={d.id} className="scroll-mt-24" aria-labelledby={`${d.id}-title`}>
                            <h2 id={`${d.id}-title`} className="mb-3 text-xl font-bold">{d.title}</h2>
                            <DiagramFigure diagram={d} priority={index === 0} />
                            <dl className="mt-3 grid gap-x-6 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2">
                                <div><dt className="inline font-semibold text-foreground">Creator: </dt><dd className="inline">{d.creator}</dd></div>
                                <div><dt className="inline font-semibold text-foreground">Licence: </dt><dd className="inline">{d.license} · {d.permission}</dd></div>
                                <div><dt className="inline font-semibold text-foreground">Attribution: </dt><dd className="inline">{d.attribution}</dd></div>
                                <div><dt className="inline font-semibold text-foreground">Medical review: </dt><dd className="inline">{d.reviewStatus}</dd></div>
                                <div className="sm:col-span-2">
                                    <dt className="inline font-semibold text-foreground">Based on: </dt>
                                    <dd className="inline">
                                        {d.basis.map((ref, i) => (
                                            <span key={ref.text}>
                                                {i > 0 ? '; ' : ''}
                                                {ref.url ? <a href={ref.url} className="underline" target="_blank" rel="noopener noreferrer">{ref.text}</a>
                                                    : ref.pubmed ? <a href={pubmedUrl(ref.pubmed)} className="underline" target="_blank" rel="noopener noreferrer">{ref.text}</a>
                                                        : ref.text}
                                            </span>
                                        ))}
                                    </dd>
                                </div>
                                {d.tools.length > 0 ? (
                                    <div className="sm:col-span-2">
                                        <dt className="inline font-semibold text-foreground">Used with: </dt>
                                        <dd className="inline">
                                            {d.tools.map((slug, i) => (
                                                <span key={slug}>{i > 0 ? ', ' : ''}<Link href={`/tools/${slug}`} className="underline">{slug.replace(/-/g, ' ')}</Link></span>
                                            ))}
                                        </dd>
                                    </div>
                                ) : null}
                            </dl>
                        </section>
                    ))}
                </div>
            </div>
        </div>
    );
}
