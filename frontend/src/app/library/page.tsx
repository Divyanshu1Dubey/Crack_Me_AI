import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Bookmark, FlaskConical, HeartPulse, Library, Scale, Search, ShieldCheck, Stethoscope } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildGuideMetadata } from '@/components/GuideLayout';
import { ResourceGrid } from '@/components/library/ResourceCard';
import { jsonLdString } from '@/lib/metadata';
import { siteName, siteUrl } from '@/lib/seo';
import { ACCESS_INFO, LIBRARY_SUBJECTS, TONE_CLASSES, librarySearchHref, librarySubjectPath, type LibraryAccess, type LibraryCard } from '@/lib/libraryShared';
import { loadLibraryHome } from '@/lib/libraryServer';

export const revalidate = 900;

const TITLE = 'Free medical library: open books, guidelines, reviews';
const DESCRIPTION = 'Search free, legal medical resources: open textbooks, Indian and WHO guidelines and review articles for MBBS, NEET PG, UPSC CMS, nursing and research.';

export const metadata: Metadata = {
    ...buildGuideMetadata({ title: TITLE, description: DESCRIPTION, slug: 'library', path: '/library' }),
    keywords: ['free medical library', 'open access medical books', 'free medical textbooks', 'medical guidelines india',
        'open access review articles', 'free nursing books', 'neet pg free resources', 'upsc cms books'],
};

const QUICK_LINKS = [
    { label: 'Books', href: librarySearchHref({ category: 'book,chapter' }), icon: BookOpen },
    { label: 'Guidelines', href: librarySearchHref({ category: 'guideline' }), icon: ShieldCheck },
    { label: 'Review articles', href: librarySearchHref({ category: 'review' }), icon: Stethoscope },
    { label: 'Nursing', href: librarySubjectPath('nursing'), icon: HeartPulse },
    { label: 'Research methods', href: librarySubjectPath('research-methods'), icon: FlaskConical },
    { label: 'Downloadable', href: librarySearchHref({ downloadable: true }), icon: Scale },
];

const FAQS = [
    { q: 'Is everything in the library free and legal?', a: 'Every record comes from its publisher or an official repository (Europe PMC, the Directory of Open Access Books, government and WHO sites) and is free to read there. Each record shows its licence, so you can see what you may do with it.' },
    { q: 'Why can I download some items here but only read others at the source?', a: 'Openly licensed items (such as CC BY or public domain) may be shared, so we can offer the file. Items under a non-commercial licence, or with no reuse licence, may be read free at the source, so we link to them instead of copying them.' },
    { q: 'Can I save books and articles?', a: 'Yes. Sign in to bookmark records, sort them into your own collections, keep private notes and continue reading where you stopped.' },
    { q: 'How are subjects chosen?', a: 'Records are tagged with up to three MBBS, nursing or research-methods subjects from their titles and keywords, and each subject page links to the exams it serves.' },
];

function Section({ id, title, intro, items, more }: { id: string; title: string; intro: string; items: LibraryCard[]; more?: string }) {
    if (!items.length) return null;
    return (
        <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                    <h2 id={`${id}-title`} className="text-xl font-bold sm:text-2xl">{title}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{intro}</p>
                </div>
                {more ? (
                    <Link href={more} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                        See all <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                ) : null}
            </div>
            <div className="mt-4"><ResourceGrid items={items} /></div>
        </section>
    );
}

export default async function LibraryHomePage() {
    const home = await loadLibraryHome();
    const url = `${siteUrl}/library`;
    const subjectCounts = new Map((home?.subjects || []).map((s) => [s.value, s.count]));
    const totals = home?.totals;
    const openCount = totals ? (totals.by_access.download || 0) + (totals.by_access.public_domain || 0) : 0;

    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'CollectionPage', name: TITLE, description: DESCRIPTION, url, inLanguage: 'en-IN',
                isPartOf: { '@type': 'WebSite', name: siteName, url: siteUrl },
                publisher: { '@type': 'Organization', name: siteName, url: siteUrl },
            },
            { '@type': 'FAQPage', mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                    { '@type': 'ListItem', position: 2, name: 'Library', item: url },
                ],
            },
        ],
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'Library', path: '/library' }]} />
                </div>

                <header className="mx-auto max-w-6xl px-4 pb-8 pt-8 sm:px-6">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                        <Library className="h-3.5 w-3.5" aria-hidden="true" /> CrackCMS Library
                    </p>
                    <h1 className="mt-2 max-w-3xl text-3xl font-black tracking-tight sm:text-4xl">
                        Free medical books, guidelines and review articles, with their licences
                    </h1>
                    <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
                        Open textbooks, Indian and international guidelines and peer-reviewed reviews for MBBS, NEET PG, INI-CET,
                        FMGE, UPSC CMS, nursing and research methods. Every record links to its publisher and says what you may do with it.
                    </p>
                    <form action="/library/search" method="get" role="search" className="mt-6 flex max-w-2xl gap-2">
                        <label htmlFor="library-q" className="sr-only">Search the library</label>
                        <input
                            id="library-q" name="q" type="search" placeholder="Search: tuberculosis, brachial plexus, pre-eclampsia…"
                            className="h-12 w-full rounded-xl border border-border bg-background px-4 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                        />
                        <button type="submit" className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90">
                            <Search className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Search</span>
                        </button>
                    </form>
                    <nav aria-label="Browse" className="mt-4 flex flex-wrap gap-2">
                        {QUICK_LINKS.map((link) => (
                            <Link key={link.label} href={link.href} className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm hover:bg-muted/50">
                                <link.icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> {link.label}
                            </Link>
                        ))}
                        <Link href="/my-library" className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm hover:bg-muted/50">
                            <Bookmark className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> My library
                        </Link>
                    </nav>
                    {totals && totals.resources > 0 ? (
                        <dl className="mt-6 grid max-w-2xl grid-cols-3 gap-3 text-center">
                            <div className="rounded-xl border border-border p-3">
                                <dt className="text-xs text-muted-foreground">Records</dt>
                                <dd className="text-xl font-bold">{totals.resources.toLocaleString('en-IN')}</dd>
                            </div>
                            <div className="rounded-xl border border-border p-3">
                                <dt className="text-xs text-muted-foreground">Openly licensed</dt>
                                <dd className="text-xl font-bold">{openCount.toLocaleString('en-IN')}</dd>
                            </div>
                            <div className="rounded-xl border border-border p-3">
                                <dt className="text-xs text-muted-foreground">Sources</dt>
                                <dd className="text-xl font-bold">{(home?.sources.length || 0).toLocaleString('en-IN')}</dd>
                            </div>
                        </dl>
                    ) : null}
                </header>

                <div className="mx-auto max-w-6xl space-y-12 px-4 pb-16 sm:px-6">
                    {!home ? (
                        <p className="rounded-2xl border border-border p-6 text-muted-foreground">
                            The library could not be loaded just now. Please try again in a minute, or browse the
                            {' '}<Link href="/free-medical-books" className="text-primary underline">free medical books list</Link>.
                        </p>
                    ) : null}

                    <section aria-labelledby="subjects-title">
                        <h2 id="subjects-title" className="text-xl font-bold sm:text-2xl">Browse by subject</h2>
                        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {LIBRARY_SUBJECTS.map((s) => (
                                <li key={s.slug}>
                                    <Link href={librarySubjectPath(s.slug)} className="flex items-center justify-between gap-2 rounded-xl border border-border px-4 py-3 hover:border-primary/40 hover:bg-muted/30">
                                        <span className="font-medium">{s.name}</span>
                                        {subjectCounts.get(s.slug) ? (
                                            <span className="text-xs text-muted-foreground">{subjectCounts.get(s.slug)?.toLocaleString('en-IN')}</span>
                                        ) : null}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>

                    {home ? (
                        <>
                            <Section id="featured" title="Start here" intro="Books and guidelines worth knowing for every exam." items={home.featured} />
                            <Section id="guidelines" title="Guidelines" intro="Clinical and public-health guidelines, newest first." items={home.guidelines} more={librarySearchHref({ category: 'guideline' })} />
                            <Section id="books" title="Open textbooks and monographs" intro="Peer-reviewed books that are free to read." items={home.books} more={librarySearchHref({ category: 'book,chapter' })} />
                            <Section id="cms" title="For UPSC CMS" intro="Medicine, surgery, paediatrics, obstetrics and PSM: the CMS syllabus subjects." items={home.cms} more={librarySearchHref({ exam: 'cms' })} />
                            <Section id="reviews" title="Review articles" intro="Open-access reviews, chosen from the most cited in each subject." items={home.reviews} more={librarySearchHref({ category: 'review' })} />
                            <Section id="nursing" title="Nursing" intro="For B.Sc Nursing, GNM and nursing officer exams." items={home.nursing} more={librarySubjectPath('nursing')} />
                            <Section id="research" title="Research methods and biostatistics" intro="For the ICMR BCBR course and MD theses." items={home.research} more={librarySubjectPath('research-methods')} />
                            <Section id="popular" title="Most read" intro="The records learners have opened most." items={home.popular} />
                            <Section id="recent" title="Recently added" intro="The newest records in the library." items={home.recent} more={librarySearchHref({ sort: 'recent' })} />
                        </>
                    ) : null}

                    <section aria-labelledby="licences-title" className="rounded-2xl border border-border p-5 sm:p-6">
                        <h2 id="licences-title" className="text-xl font-bold">What each label means</h2>
                        <p className="mt-1 text-sm text-muted-foreground">The licence comes from the publisher. We never offer a file that its licence does not allow us to share.</p>
                        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                            {(Object.keys(ACCESS_INFO) as LibraryAccess[]).map((key) => (
                                <div key={key} className="rounded-xl bg-muted/30 p-3">
                                    <dt><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[ACCESS_INFO[key].tone]}`}>{ACCESS_INFO[key].label}</span></dt>
                                    <dd className="mt-1.5 text-sm text-muted-foreground">{ACCESS_INFO[key].explain}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>

                    {home?.sources.length ? (
                        <section aria-labelledby="sources-title">
                            <h2 id="sources-title" className="text-xl font-bold">Where the records come from</h2>
                            <ul className="mt-3 flex flex-wrap gap-2">
                                {home.sources.map((s) => (
                                    <li key={s.key}>
                                        {s.homepage ? (
                                            <a href={s.homepage} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-full border border-border px-3 py-1.5 text-sm hover:bg-muted/50">
                                                {s.name} · {s.count.toLocaleString('en-IN')}
                                            </a>
                                        ) : (
                                            <span className="inline-flex rounded-full border border-border px-3 py-1.5 text-sm">{s.name} · {s.count.toLocaleString('en-IN')}</span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                            <p className="mt-3 text-sm text-muted-foreground">
                                Looking for complete textbooks by subject? See the hand-picked
                                {' '}<Link href="/free-medical-books" className="text-primary underline">free medical books</Link> list.
                            </p>
                        </section>
                    ) : null}

                    <section aria-labelledby="faq-title">
                        <h2 id="faq-title" className="text-xl font-bold">Questions</h2>
                        <div className="mt-3 divide-y divide-border rounded-2xl border border-border">
                            {FAQS.map((f) => (
                                <details key={f.q} className="group p-4">
                                    <summary className="cursor-pointer font-medium">{f.q}</summary>
                                    <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
                                </details>
                            ))}
                        </div>
                    </section>
                </div>
            </div>
        </>
    );
}
