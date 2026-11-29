import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Brain, Calculator, CalendarCheck, Image as ImageIcon, Layers, Library, Newspaper, Search } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildGuideMetadata } from '@/components/GuideLayout';
import { MBBS_GROUPS, MBBS_SUBJECTS, neetPgPracticeHref, postsForSubject, type MbbsSubject } from '@/lib/audienceHubs';
import { NEET_PG_QUESTION_COUNT } from '@/lib/bankStats';
import { loadBlogCatalog, type BlogPost } from '@/lib/blog';
import { getDiagram, type Diagram } from '@/lib/diagrams';
import { toolCard, type ToolCard } from '@/lib/medcalc/catalog';
import { librarySubjectPath } from '@/lib/libraryShared';
import { jsonLdString } from '@/lib/metadata';
import { siteName, siteUrl } from '@/lib/seo';

const TITLE = 'MBBS: practice, tools and articles for all 19 subjects';
const DESCRIPTION = 'Subject by subject for MBBS students: NEET PG questions to practise, clinical calculators, diagrams and articles for all 19 subjects.';

export const metadata: Metadata = {
    ...buildGuideMetadata({ title: TITLE, description: DESCRIPTION, slug: 'mbbs', path: '/mbbs' }),
    keywords: ['MBBS subjects', 'MBBS students', 'MBBS MCQ practice', 'MBBS subject wise questions', 'medical student resources', 'NEET PG subjects'],
};

// Articles follow the published posts, like the tool pages (a literal: Next.js reads segment config statically).
export const revalidate = 300;

async function catalog(): Promise<BlogPost[]> {
    try {
        return await loadBlogCatalog();
    } catch {
        return [];
    }
}

const STUDY_FEATURES = [
    { icon: Brain, title: 'AI tutor', text: 'Ask about any topic of any subject and get an explanation you can question further.', href: '/ai-tutor' },
    { icon: Layers, title: 'Flashcards', text: 'Spaced-repetition cards that bring back what you are about to forget.', href: '/flashcards' },
    { icon: CalendarCheck, title: 'Question of the day', text: 'One question every day with its explanation, free and without signing in.', href: '/daily-question' },
    { icon: Search, title: 'Search the site', text: 'Articles, calculators, diagrams and exam guides in one search.', href: '/search' },
];

function SubjectSection({ subject, posts }: { subject: MbbsSubject; posts: BlogPost[] }) {
    const tools = subject.tools.map(toolCard).filter((t): t is ToolCard => Boolean(t));
    const diagrams = subject.diagrams.map(getDiagram).filter((d): d is Diagram => Boolean(d));
    return (
        <section id={subject.slug} aria-labelledby={`${subject.slug}-title`} className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h3 id={`${subject.slug}-title`} className="text-xl font-bold">{subject.name}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{subject.covers}</p>

            <Link href={neetPgPracticeHref(subject)}
                className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm font-semibold text-foreground hover:bg-primary/10">
                <span className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-primary" aria-hidden="true" /> Practise {subject.name} questions from the NEET PG bank</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
            {/* The library's subjects use the same slugs as these hubs (lib/libraryShared.ts). */}
            <Link href={librarySubjectPath(subject.slug)}
                className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-border px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/50">
                <span className="flex items-center gap-2"><Library className="h-4 w-4 text-primary" aria-hidden="true" /> Free {subject.name} books, guidelines and reviews in the Library</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
                {tools.length > 0 && (
                    <div>
                        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            <Calculator className="h-3.5 w-3.5" aria-hidden="true" /> Calculators
                        </h4>
                        <ul className="mt-2 space-y-1.5 text-sm">
                            {tools.map((t) => (
                                <li key={t.slug}><Link href={t.href} className="font-medium text-primary hover:underline">{t.title}</Link></li>
                            ))}
                        </ul>
                    </div>
                )}
                {diagrams.length > 0 && (
                    <div>
                        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" /> Diagrams
                        </h4>
                        <ul className="mt-2 space-y-1.5 text-sm">
                            {diagrams.map((d) => (
                                <li key={d.id}><Link href={`/diagrams#${d.id}`} className="font-medium text-primary hover:underline">{d.title}</Link></li>
                            ))}
                        </ul>
                    </div>
                )}
                {posts.length > 0 && (
                    <div>
                        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            <Newspaper className="h-3.5 w-3.5" aria-hidden="true" /> Articles
                        </h4>
                        <ul className="mt-2 space-y-1.5 text-sm">
                            {posts.map((p) => (
                                <li key={p.slug}><Link href={`/blog/${p.slug}`} className="font-medium text-primary hover:underline">{p.title}</Link></li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </section>
    );
}

export default async function MbbsHubPage() {
    const posts = await catalog();
    const url = `${siteUrl}/mbbs`;
    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'CollectionPage',
                name: TITLE,
                description: DESCRIPTION,
                url,
                inLanguage: 'en-IN',
                isAccessibleForFree: true,
                publisher: { '@type': 'Organization', name: siteName, url: siteUrl },
                about: MBBS_SUBJECTS.map((s) => ({ '@type': 'Thing', name: s.name })),
            },
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
                    { '@type': 'ListItem', position: 2, name: 'MBBS students', item: url },
                ],
            },
        ],
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
                    <Breadcrumbs items={[{ name: 'MBBS students', path: '/mbbs' }]} />
                </div>

                <header className="mx-auto max-w-5xl px-4 pb-6 pt-8 sm:px-6">
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">For MBBS students</p>
                    <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Practice, tools and articles for all 19 MBBS subjects</h1>
                    <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
                        Each subject below links to its questions in our NEET PG bank ({NEET_PG_QUESTION_COUNT} questions across the
                        same 19 subjects), the calculators and diagrams that belong to it, and articles on its topics. Revise a
                        subject while you study it, and you are preparing for NEET PG and INI-CET at the same time.
                    </p>
                    <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
                        Calculators, diagrams, articles and the question of the day are open to everyone. Practising questions, the
                        AI tutor and flashcards need a free account.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                        <Link href="/register" className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                            Create a free account <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        <Link href="/daily-question" className="inline-flex items-center gap-1.5 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted/50">
                            Try today&apos;s question
                        </Link>
                    </div>
                </header>

                <div className="mx-auto max-w-5xl space-y-12 px-4 pb-16 sm:px-6">
                    <section aria-labelledby="study-title">
                        <h2 id="study-title" className="text-2xl font-bold">Study with every subject</h2>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            {STUDY_FEATURES.map(({ icon: Icon, title, text, href }) => (
                                <Link key={href} href={href} className="flex gap-3 rounded-xl border border-border p-4 hover:bg-muted/40">
                                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                                    <span>
                                        <span className="block font-semibold">{title}</span>
                                        <span className="mt-0.5 block text-sm text-muted-foreground">{text}</span>
                                    </span>
                                </Link>
                            ))}
                        </div>
                    </section>

                    <nav aria-label="Subjects" className="rounded-2xl border border-border p-5">
                        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Jump to a subject</h2>
                        <ul className="mt-3 flex flex-wrap gap-2">
                            {MBBS_SUBJECTS.map((s) => (
                                <li key={s.slug}>
                                    <a href={`#${s.slug}`} className="inline-block rounded-full border border-border px-3 py-1 text-sm hover:bg-muted/50">{s.name}</a>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    {MBBS_GROUPS.map((group) => (
                        <section key={group.id} aria-labelledby={`${group.id}-title`} className="space-y-4">
                            <div>
                                <h2 id={`${group.id}-title`} className="text-2xl font-bold">{group.title}</h2>
                                <p className="mt-1 text-muted-foreground">{group.blurb}</p>
                            </div>
                            {MBBS_SUBJECTS.filter((s) => s.group === group.id).map((subject) => (
                                <SubjectSection key={subject.slug} subject={subject} posts={postsForSubject(subject, posts, 3)} />
                            ))}
                        </section>
                    ))}

                    <section aria-labelledby="next-title" className="rounded-2xl border border-border bg-muted/30 p-6">
                        <h2 id="next-title" className="text-xl font-bold">After MBBS</h2>
                        <p className="mt-2 text-sm text-muted-foreground">
                            The exams and jobs that follow the degree, each with its own guide.
                        </p>
                        <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                            <li><Link href="/interns" className="font-medium text-primary hover:underline">For interns and junior residents</Link></li>
                            <li><Link href="/neet-pg" className="font-medium text-primary hover:underline">NEET PG</Link></li>
                            <li><Link href="/ini-cet" className="font-medium text-primary hover:underline">INI-CET</Link></li>
                            <li><Link href="/cms" className="font-medium text-primary hover:underline">UPSC CMS (government medical services)</Link></li>
                            <li><Link href="/fmge" className="font-medium text-primary hover:underline">FMGE, for foreign medical graduates</Link></li>
                            <li><Link href="/government-doctor-jobs/openings" className="font-medium text-primary hover:underline">Verified government doctor openings</Link></li>
                        </ul>
                    </section>
                </div>
            </div>
        </>
    );
}
