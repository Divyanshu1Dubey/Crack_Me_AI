import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, ArrowRight, BookOpen, ExternalLink } from 'lucide-react';
import ArticleFeedback from '@/components/blog/ArticleFeedback';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildGuideMetadata } from '@/components/GuideLayout';
import CalculatorWidget from '@/components/tools/CalculatorWidget';
import CalcPractice from '@/components/tools/CalcPractice';
import ToolFavouriteButton from '@/components/tools/ToolFavouriteButton';
import EmbedSnippet from '@/components/tools/EmbedSnippet';
import DiagramFigure from '@/components/DiagramFigure';
import { loadBlogCatalog, type BlogPost } from '@/lib/blog';
import { diagramsForTool } from '@/lib/diagrams';
import { postsForTool } from '@/lib/medcalc/blogLinks';
import { CALCULATORS, CATEGORIES, getCalculator, pubmedUrl } from '@/lib/medcalc/registry';
import { toolCard, type ToolCard } from '@/lib/medcalc/catalog';
import { jsonLdString } from '@/lib/metadata';
import { siteName, siteUrl } from '@/lib/seo';

interface PageProps {
    params: Promise<{ slug: string }>;
}

// The UPSC CMS tools keep their own folders under app/tools/; this route serves the calculators of the registry.
export const dynamicParams = false;
// "Read more on this topic" follows the published posts, like the blog pages (BLOG_REVALIDATE_SECONDS; a literal,
// because Next.js reads route segment config statically).
export const revalidate = 300;

/** Published articles on the tool's topic; none when the blog cannot be read (the page never fails for it). */
async function articlesFor(slug: string): Promise<BlogPost[]> {
    try {
        return postsForTool(slug, await loadBlogCatalog(), 3);
    } catch {
        return [];
    }
}

export function generateStaticParams() {
    return CALCULATORS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { slug } = await params;
    const def = getCalculator(slug);
    if (!def) return {};
    const base = buildGuideMetadata({ title: def.title, description: def.summary, slug, path: `/tools/${slug}` });
    return { ...base, keywords: [...def.keywords, 'medical calculator', 'CrackCMS tools'] };
}

export default async function CalculatorPage({ params }: PageProps) {
    const { slug } = await params;
    const def = getCalculator(slug);
    if (!def) notFound();

    const category = CATEGORIES.find((c) => c.id === def.category);
    const url = `${siteUrl}/tools/${slug}`;
    const clinical = !['biostat', 'study'].includes(def.category);
    const related = def.related.map(toolCard).filter((t): t is ToolCard => Boolean(t));
    const articles = await articlesFor(slug);
    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'WebApplication',
                name: def.title,
                description: def.summary,
                url,
                applicationCategory: clinical ? 'HealthApplication' : 'EducationalApplication',
                operatingSystem: 'Any',
                isAccessibleForFree: true,
                inLanguage: 'en-IN',
                publisher: { '@type': 'Organization', name: siteName, url: siteUrl },
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
            },
            ...(def.faqs.length > 0 ? [{
                '@type': 'FAQPage',
                mainEntity: def.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
            }] : []),
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                    { '@type': 'ListItem', position: 2, name: 'Tools', item: `${siteUrl}/tools` },
                    { '@type': 'ListItem', position: 3, name: def.title, item: url },
                ],
            },
        ],
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'Tools', path: '/tools' }, { name: def.title, path: `/tools/${slug}` }]} />
                </div>

                <header className="mx-auto max-w-5xl px-4 pb-6 pt-8 sm:px-6">
                    {category && (
                        <Link href={`/tools#${category.id}`} className="text-xs font-semibold uppercase tracking-wide text-primary hover:underline">
                            {category.title}
                        </Link>
                    )}
                    <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{def.title}</h1>
                    <p className="mt-3 max-w-3xl text-lg text-muted-foreground">{def.summary}</p>
                    <div className="mt-4">
                        <ToolFavouriteButton slug={slug} title={def.title} recordVisit />
                    </div>
                </header>

                <main className="mx-auto max-w-5xl space-y-10 px-4 pb-16 sm:px-6">
                    <CalculatorWidget slug={slug} />
                    <CalcPractice slug={slug} />

                    <aside className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-muted-foreground" aria-label="Disclaimer">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                        <p>
                            Educational tool. The result comes from the published formula and the values you enter: it is not a
                            diagnosis or treatment advice. Check it against your institution&apos;s protocols and clinical judgement.
                            Read the <Link href="/disclaimer" className="font-medium text-foreground underline">disclaimer</Link>.
                            Found an error? <Link href="/contact" className="font-medium text-foreground underline">Tell us</Link>.
                        </p>
                    </aside>

                    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
                        <article className="space-y-8">
                            <section>
                                <h2 className="text-xl font-bold">How it is calculated</h2>
                                <ul className="mt-3 space-y-2">
                                    {def.formula.map((line) => (
                                        <li key={line} className="rounded-lg bg-muted/50 px-3 py-2 font-mono text-sm">{line}</li>
                                    ))}
                                </ul>
                                {diagramsForTool(def.slug).map((diagram) => (
                                    <div key={diagram.id} className="mt-5"><DiagramFigure diagram={diagram} /></div>
                                ))}
                            </section>

                            {def.interpretation.length > 0 && (
                                <section>
                                    <h2 className="text-xl font-bold">How to read the result</h2>
                                    <ul className="mt-3 list-disc space-y-2 pl-5 text-muted-foreground">
                                        {def.interpretation.map((line) => <li key={line}>{line}</li>)}
                                    </ul>
                                </section>
                            )}

                            <section>
                                <h2 className="text-xl font-bold">Limitations</h2>
                                <ul className="mt-3 list-disc space-y-2 pl-5 text-muted-foreground">
                                    {def.limitations.map((line) => <li key={line}>{line}</li>)}
                                </ul>
                            </section>

                            {def.faqs.length > 0 && (
                                <section>
                                    <h2 className="text-xl font-bold">Frequently asked questions</h2>
                                    <div className="mt-3 divide-y divide-border rounded-xl border border-border">
                                        {def.faqs.map((f) => (
                                            <details key={f.q} className="group px-4 py-3">
                                                <summary className="cursor-pointer list-none font-semibold text-foreground marker:hidden">{f.q}</summary>
                                                <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
                                            </details>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {def.references.length > 0 && (
                                <section>
                                    <h2 className="text-xl font-bold">Sources</h2>
                                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
                                        {def.references.map((ref) => (
                                            <li key={ref.text}>
                                                {ref.text}{' '}
                                                {ref.url ? (
                                                    <a href={ref.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline">
                                                        Official site <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                                    </a>
                                                ) : ref.pubmed ? (
                                                    <a href={pubmedUrl(ref.pubmed)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline">
                                                        Find on PubMed <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                                    </a>
                                                ) : null}
                                            </li>
                                        ))}
                                    </ol>
                                </section>
                            )}

                            <ArticleFeedback slug={slug} kind="tool" />
                        </article>

                        <aside className="space-y-6">
                            {def.practice && (
                                <Link href={def.practice.href} className="flex items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm font-semibold text-foreground hover:bg-primary/10">
                                    <span className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-primary" aria-hidden="true" /> {def.practice.label}</span>
                                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                </Link>
                            )}
                            {articles.length > 0 && (
                                <nav aria-label="Articles on this topic">
                                    <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Read more on this topic</h2>
                                    <ul className="mt-3 space-y-2">
                                        {articles.map((post) => (
                                            <li key={post.slug}>
                                                <Link href={`/blog/${post.slug}`} className="block rounded-lg border border-border p-3 hover:bg-muted/40">
                                                    <span className="block text-sm font-semibold text-foreground">{post.title}</span>
                                                    {post.excerpt && <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{post.excerpt}</span>}
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </nav>
                            )}
                            {related.length > 0 && (
                                <nav aria-label="Related tools">
                                    <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Related tools</h2>
                                    <ul className="mt-3 space-y-2">
                                        {related.map((t) => (
                                            <li key={t.slug}>
                                                <Link href={t.href} className="block rounded-lg border border-border p-3 hover:bg-muted/40">
                                                    <span className="block text-sm font-semibold text-foreground">{t.title}</span>
                                                    <span className="mt-0.5 block text-xs text-muted-foreground">{t.summary}</span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </nav>
                            )}
                            <EmbedSnippet slug={slug} title={def.title} siteUrl={siteUrl} />
                            <Link href="/tools" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                                All tools <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                        </aside>
                    </div>
                </main>
            </div>
        </>
    );
}
