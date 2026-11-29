import Link from 'next/link';
import {
    ArrowLeft,
    BookOpen,
    Calculator,
    CalendarDays,
    CheckCircle2,
    Clock,
    GraduationCap,
    ListTree,
    MessageCircle,
    Share2,
    ShieldAlert,
    Sparkles,
    Stethoscope,
    User,
} from 'lucide-react';
import { relatedToolsForPost } from '@/lib/medcalc/blogLinks';
import { articleTypeLabel } from '@/lib/blogEditorial';
import NewsletterSignup from '@/components/blog/NewsletterSignup';
import ArticleFeedback from '@/components/blog/ArticleFeedback';
import ReadingProgress from '@/components/blog/ReadingProgress';
import SaveArticleButton from '@/components/blog/SaveArticleButton';
import { TwitterIcon } from '@/components/icons/BrandIcons';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrackedLink } from '@/components/TrackedLink';
import BlogAnalytics from '@/components/BlogAnalytics';
import { BlogArticle } from '@/components/blog/BlogArticle';
import BlogAdminBar from '@/components/blog/BlogAdminBar';
import { CopyLinkButton } from '@/components/CopyLinkButton';
import FAQSection from '@/components/FAQSection';
import Breadcrumbs from '@/components/Breadcrumbs';
import StructuredData from '@/components/StructuredData';
import { CommentsGiscus } from '@/components/CommentsGiscus';
// From the plain config module: a value imported from a 'use client' file
// into this Server Component would be a (truthy) client reference.
import { GISCUS_CONFIGURED } from '@/components/giscusConfig';
import { CMS_PYQ_COUNT, NEET_PG_QUESTION_COUNT } from '@/lib/bankStats';
import {
    articleSchema,
    breadcrumbSchema,
    editorialTeamSchema,
    faqSchema,
    graphSchema,
    personSchema,
} from '@/lib/metadata';
import { siteName, siteUrl } from '@/lib/seo';
import type { BlogPost } from '@/lib/blog';
import {
    blogImageOrigin,
    categoryToSlug,
    formatPostDate,
    getRelatedPosts,
    postReadingStats,
    postSocialImagePath,
    usableCoverImage,
} from '@/lib/blog';
import { blogToc } from '@/lib/blogMarkdown';
import { getAuthor } from '@/content/authors';
import AdSense from '@/components/AdSense';
import PartnerAd from '@/components/PartnerAd';

interface BlogPostLayoutProps {
    post: BlogPost;
}

/** Difficulty is read from the post and rendered as a small badge. */
function difficultyLabel(d?: BlogPost['difficulty']) {
    if (d === 'beginner') return 'Beginner';
    if (d === 'advanced') return 'Advanced';
    return 'Intermediate';
}

function difficultyColor(d?: BlogPost['difficulty']) {
    if (d === 'beginner') return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    if (d === 'advanced') return 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30';
    return 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30';
}

/**
 * Decide whether a post should be emitted as a `MedicalWebPage` JSON-LD
 * (preferred for YMYL medical content) or a plain `Article`. We promote
 * to `MedicalWebPage` whenever the post has medical references — i.e.
 * when the editorial team has explicitly grounded clinical claims.
 */
function shouldEmitMedicalWebPage(post: BlogPost): boolean {
    return post.references.length > 0;
}

/**
 * Renders a single blog post — gradient hero, cover image, tag chips,
 * author byline, share row, sticky in-post CTA, body via `<BlogArticle>`
 * (server-rendered: heading ids, callouts, figures, tables), the "On this
 * page" list built from its `##` headings, FAQ accordion, related posts, and
 * Giscus comments. Admins get an "Edit post" bar (client-side, backend role).
 *
 * Trust signals (only what is true; see blog_engine/editorial.py):
 *   • Article (or MedicalWebPage) JSON-LD with citation[]; reviewedBy / lastReviewed only for a recorded
 *     medical review by a verified reviewer of this exact text (post.medicalReview)
 *   • Author JSON-LD: an Organization for the editorial team (no jobTitle or credential), a Person for a named author
 *   • The doctor's review line in the byline only with such a review; otherwise the disclaimer says the
 *     article has not been reviewed by a named doctor. "AI-assisted research" when post.aiAssisted.
 *   • References section + revision history (updates, corrections, reviews)
 *   • "Was this helpful?" / "Report an error" (ArticleFeedback), reading progress, save for later
 */
export function BlogPostLayout({ post }: BlogPostLayoutProps) {
    const canonical = `/blog/${post.slug}`;
    const related = getRelatedPosts(post, 2);
    const tools = relatedToolsForPost(post);
    const author = getAuthor(post.authorId);
    const review = post.medicalReview;
    const typeLabel = articleTypeLabel(post.articleType);
    const medicalPage = shouldEmitMedicalWebPage(post);
    const authorUrl = `${siteUrl}/blog/author/${author.slug}`;
    // A team byline is an Organization (no jobTitle or credential); a named author is a Person.
    const authorIsTeam = author.kind === 'organization';
    const categorySlug = categoryToSlug(post.category);

    const jsonLd = graphSchema([
        articleSchema({
            headline: post.title,
            description: post.description,
            path: canonical,
            datePublished: post.datePublished,
            dateModified: post.dateModified,
            authorName: author.name,
            authorType: authorIsTeam ? 'Organization' : 'Person',
            authorUrl,
            reviewedByName: review?.name,
            reviewedByCredential: review?.qualifications,
            lastReviewed: review?.reviewedOn,
            citations: post.references,
            speakable: ['#start-reading .blog-article h2:first-of-type', '.blog-excerpt'],
            medicalPageType: medicalPage,
            image: postSocialImagePath(post),
        }),
        authorIsTeam
            ? editorialTeamSchema({
                name: author.name,
                bio: author.bio,
                expertise: author.expertise,
                sameAs: author.sameAs,
                url: authorUrl,
            })
            : personSchema({
                name: author.name,
                credential: author.credential,
                role: author.role,
                bio: author.bio,
                expertise: author.expertise,
                sameAs: author.sameAs,
                url: authorUrl,
            }),
        ...(post.faqs.length > 0 ? [faqSchema(post.faqs)] : []),
        // The category item points at the category hub, like the visible breadcrumb (every post's category has one).
        breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Blog', path: '/blog' },
            { name: post.category, path: categorySlug ? `/blog/category/${categorySlug}` : '/blog' },
            { name: post.title, path: canonical },
        ]),
    ]);

    const shareUrl = `${siteUrl}${canonical}`;
    const twitterShare = `https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(shareUrl)}`;
    const whatsappShare = `https://wa.me/?text=${encodeURIComponent(`${post.title} — ${shareUrl}`)}`;

    const updatedISO = post.updatedAt ?? post.dateModified;
    // The `##` headings with the ids BlogArticle gives them (a stored TOC only
    // keeps its anchor ids for the headings it names).
    const tocItems = blogToc(post.body, post.toc);
    const stats = postReadingStats(post);
    const imageOrigin = blogImageOrigin();
    const cover = usableCoverImage(post.coverImage);

    return (
        <>
            <StructuredData id={`blog-schema-${post.slug}`} data={jsonLd} />
            <ReadingProgress targetId="post-body" />
            <BlogAnalytics
                slug={post.slug}
                category={post.category}
                readingTimeMinutes={stats?.minutes ?? 1}
            />

            <div className="min-h-screen bg-background text-foreground">
                {/* Hero */}
                <section className="blog-hero border-b border-border">
                    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
                        <Breadcrumbs
                            items={[
                                { name: 'Blog', path: '/blog' },
                                { name: post.category, path: `/blog/category/${categoryToSlug(post.category)}` },
                                { name: post.title, path: canonical },
                            ]}
                        />
                        <div className="mb-5 mt-3 flex flex-wrap items-center justify-between gap-3">
                            <Link
                                href="/blog"
                                className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" /> All posts
                            </Link>
                            <BlogAdminBar slug={post.slug} />
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mb-4">
                            <Badge className="bg-primary/10 text-primary border-primary/30 text-xs font-bold uppercase tracking-wider">
                                <BookOpen className="h-3 w-3 mr-1" /> {post.category}
                            </Badge>
                            {post.subcategory ? (
                                <Badge variant="secondary" className="text-xs font-semibold uppercase tracking-wider">
                                    {post.subcategory}
                                </Badge>
                            ) : null}
                            {typeLabel ? (
                                <span className="inline-flex items-center rounded-full border border-border bg-card px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground" data-article-type={post.articleType}>
                                    {typeLabel}
                                </span>
                            ) : null}
                            <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${difficultyColor(post.difficulty)}`}
                            >
                                {difficultyLabel(post.difficulty)}
                            </span>
                            {post.tags.slice(0, 4).map((tag) => (
                                <span key={tag} className="inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                                    #{tag.replace(/\s+/g, '')}
                                </span>
                            ))}
                        </div>

                        <h1 className="text-3xl font-black tracking-tight sm:text-4xl md:text-5xl lg:text-5xl">
                            {post.title}
                        </h1>
                        <p className="blog-excerpt mt-5 text-lg text-muted-foreground max-w-3xl">
                            {post.excerpt}
                        </p>

                        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <User className="h-3.5 w-3.5" /> By{' '}
                                <Link
                                    href={`/blog/author/${author.slug}`}
                                    className="text-foreground font-semibold hover:underline"
                                >
                                    {author.name}
                                </Link>
                                <span className="text-muted-foreground/80">· {author.credential}</span>
                            </span>
                            {review ? (
                                <span className="inline-flex items-center gap-1.5" data-medical-review="current">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                                    Medically reviewed by{' '}
                                    <Link href={`/blog/reviewer/${review.slug}`} className="font-semibold text-foreground hover:underline">
                                        {review.name}
                                    </Link>
                                    {review.qualifications ? <span className="text-muted-foreground/80">· {review.qualifications}</span> : null}
                                    <span className="text-muted-foreground/80">· {formatPostDate(review.reviewedOn)}</span>
                                </span>
                            ) : null}
                            {post.aiAssisted ? (
                                <span className="inline-flex items-center gap-1.5" data-ai-assisted="true">
                                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                                    <Link href="/editorial-policy#ai-assistance" className="hover:underline">AI-assisted research, edited by the CrackCMS team</Link>
                                </span>
                            ) : null}
                            <span className="inline-flex items-center gap-1.5">
                                <CalendarDays className="h-3.5 w-3.5" /> Updated{' '}
                                <strong className="text-foreground">{formatPostDate(updatedISO)}</strong>
                            </span>
                            {stats ? (
                                <span className="inline-flex items-center gap-1.5" title={`${stats.words} words`}>
                                    <Clock className="h-3.5 w-3.5" />{' '}
                                    <strong className="text-foreground">{stats.label}</strong> read
                                </span>
                            ) : null}
                        </div>

                        {cover ? (
                            <img src={cover} alt="" className="mt-8 aspect-video w-full max-w-4xl rounded-3xl border border-border object-cover" />
                        ) : null}

                        {/* Inline CTA strip — above the fold (help-first, never sales-y) */}
                        <div className="mt-7 flex flex-wrap items-center gap-2">
                            <TrackedLink
                                href={post.primaryCta.href}
                                eventName={post.primaryCta.eventName ?? 'blog_practice_intent'}
                                eventParams={post.primaryCta.eventParams ?? { source: 'blog', surface: 'hero' }}
                                className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-95"
                            >
                                {post.primaryCta.label}
                            </TrackedLink>
                            <Link
                                href="#start-reading"
                                className="rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-bold text-foreground hover:bg-muted"
                            >
                                Start reading
                            </Link>
                        </div>
                    </div>
                </section>

                {/* Body + sidebar */}
                <article id="start-reading" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
                    <div className="grid gap-10 lg:grid-cols-12">
                        {/* Body */}
                        <div className="lg:col-span-8 min-w-0">
                            {/* Below lg the sidebar (and its TOC) renders after the whole
                                article, so phones get a collapsible copy up front. */}
                            {tocItems.length > 0 ? (
                                <details className="lg:hidden mb-6 rounded-2xl border border-border bg-card p-4">
                                    <summary className="cursor-pointer text-sm font-bold text-foreground flex items-center gap-2">
                                        <ListTree className="h-4 w-4 text-muted-foreground" /> On this page
                                    </summary>
                                    <nav aria-label="Table of contents" className="mt-3">
                                        <TocList items={tocItems} />
                                    </nav>
                                </details>
                            ) : null}
                            <BlogArticle id="post-body" markdown={post.body} preferredIds={post.toc} imageOrigin={imageOrigin} />

                            <AdSense slot="in-content" />
                            <PartnerAd kind="native" />
                            {/* Share row: label on the left, the three buttons (icon + label on one
                                line each) on the right; they wrap below the label on phones. */}
                            <div className="mt-12 flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                                <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                                    <Share2 className="h-4 w-4 text-primary" aria-hidden="true" /> Share this post
                                </p>
                                <div className="flex flex-wrap items-center gap-2">
                                    <a
                                        href={twitterShare}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="blog-share-btn"
                                        data-blog-share="twitter"
                                        aria-label="Share on Twitter"
                                    >
                                        <TwitterIcon aria-hidden="true" /> Twitter / X
                                    </a>
                                    <a
                                        href={whatsappShare}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="blog-share-btn"
                                        data-blog-share="whatsapp"
                                        aria-label="Share on WhatsApp"
                                    >
                                        <MessageCircle aria-hidden="true" /> WhatsApp
                                    </a>
                                    <CopyLinkButton url={shareUrl} slug={post.slug} />
                                    <SaveArticleButton slug={post.slug} title={post.title} />
                                </div>
                            </div>

                            {/* Tools for this topic (lib/medcalc/blogLinks.ts) */}
                            {tools.length > 0 ? (
                                <section className="mt-12 rounded-2xl border border-border bg-card p-5 sm:p-6" aria-labelledby="blog-tools-heading">
                                    <h2 id="blog-tools-heading" className="text-lg font-bold flex items-center gap-2 mb-3">
                                        <Calculator className="h-5 w-5 text-primary" aria-hidden="true" />
                                        Tools for this topic
                                    </h2>
                                    <ul className="grid gap-3 sm:grid-cols-3">
                                        {tools.map((tool) => (
                                            <li key={tool.slug}>
                                                <Link href={tool.href} className="block h-full rounded-xl border border-border p-3 hover:bg-muted/40" data-blog-cta={`tool:${tool.slug}`}>
                                                    <span className="block text-sm font-semibold text-foreground">{tool.title}</span>
                                                    <span className="mt-1 block text-xs text-muted-foreground">{tool.summary}</span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            ) : null}

                            {/* References */}
                            {post.references.length > 0 ? (
                                <section className="mt-12 rounded-2xl border border-border bg-card p-5 sm:p-6">
                                    <h2 className="text-lg font-bold flex items-center gap-2 mb-3">
                                        <BookOpen className="h-5 w-5 text-primary" />
                                        References & further reading
                                    </h2>
                                    <p className="text-xs text-muted-foreground mb-4">
                                        The sources this article draws on. Open them to check the details and for
                                        further reading; where a guideline has been revised, the newer version applies.
                                    </p>
                                    <ol className="space-y-2 text-sm">
                                        {post.references.map((ref, i) => (
                                            <li key={`${ref.label}-${i}`} className="leading-relaxed">
                                                <span className="mr-2 font-bold text-muted-foreground">{i + 1}.</span>
                                                {ref.url ? (
                                                    <a
                                                        href={ref.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-primary hover:underline"
                                                    >
                                                        {ref.label}
                                                    </a>
                                                ) : (
                                                    <span>{ref.label}</span>
                                                )}
                                            </li>
                                        ))}
                                    </ol>
                                </section>
                            ) : null}

                            {/* Revision log */}
                            {post.revisionLog && post.revisionLog.length > 0 ? (
                                <section className="mt-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
                                    <h2 className="text-base font-bold flex items-center gap-2 mb-3">
                                        <CalendarDays className="h-4 w-4 text-primary" />
                                        Revision history
                                    </h2>
                                    <ul className="space-y-2 text-xs text-muted-foreground">
                                        {post.revisionLog.map((entry, i) => (
                                            <li key={`${entry.date}-${i}`} className="leading-relaxed" data-revision-kind={entry.kind ?? 'update'}>
                                                <strong className="text-foreground font-semibold">
                                                    {formatPostDate(entry.date)} —
                                                </strong>{' '}
                                                {entry.kind === 'correction' ? (
                                                    <span className="mr-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Correction</span>
                                                ) : entry.kind === 'review' ? (
                                                    <span className="mr-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Medical review</span>
                                                ) : null}
                                                {entry.note}
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            ) : null}

                            {/* FAQs */}
                            {post.faqs.length > 0 ? (
                                <div className="mt-10">
                                    <h2 className="text-xl font-bold flex items-center gap-2 mb-4">
                                        <GraduationCap className="h-5 w-5 text-primary" />
                                        Frequently asked questions
                                    </h2>
                                    <FAQSection items={post.faqs} showIcon={false} title="" />
                                </div>
                            ) : null}

                            <ArticleFeedback slug={post.slug} />

                            {/* Medical disclaimer and corrections (every article) */}
                            <aside className="mt-10 flex gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 text-sm text-muted-foreground" aria-label="Medical disclaimer">
                                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
                                <div className="space-y-2">
                                    <p>
                                        <strong className="text-foreground">For learning and exam preparation.</strong>{' '}
                                        This article explains medicine for students and doctors preparing for examinations. It is not
                                        medical advice for any person; clinical decisions follow current guidelines and a clinician&apos;s judgement.
                                    </p>
                                    <p data-review-status={review ? 'doctor-reviewed' : 'not-doctor-reviewed'}>
                                        {review ? (
                                            <>Medically reviewed by {review.name}{review.qualifications ? ` (${review.qualifications})` : ''} on {formatPostDate(review.reviewedOn)}; the review covers the version you are reading.</>
                                        ) : (
                                            <>Written and maintained by the CrackCMS editorial team from the sources listed above. This version has not been reviewed by a named doctor.</>
                                        )}
                                    </p>
                                    <p>
                                        How we write and check articles: <Link href="/editorial-policy" className="font-medium text-foreground underline">editorial policy</Link>,{' '}
                                        <Link href="/medical-review-policy" className="font-medium text-foreground underline">medical review policy</Link>,{' '}
                                        <Link href="/disclaimer" className="font-medium text-foreground underline">disclaimer</Link>.
                                        Spotted an error? <a href="#article-feedback" className="font-medium text-foreground underline">Report it</a> (or <Link href="/contact" className="font-medium text-foreground underline">contact us</Link>) and we will correct it and note the change in the revision history.
                                    </p>
                                </div>
                            </aside>

                            <div className="mt-6">
                                <NewsletterSignup source={`/blog/${post.slug}`} compact />
                            </div>

                            {/* Related posts */}
                            {related.length > 0 ? (
                                <section className="mt-12">
                                    <h2 className="text-xl font-bold mb-4">Related reading</h2>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        {related.map((r) => (
                                            <Link
                                                key={r.slug}
                                                href={`/blog/${r.slug}`}
                                                className="blog-related-card"
                                            >
                                                <Badge variant="secondary" className="text-[10px] font-bold uppercase tracking-wider">
                                                    {r.category}
                                                </Badge>
                                                <h3 className="mt-2 text-base font-bold text-foreground">{r.title}</h3>
                                                {postReadingStats(r) ? (
                                                    <p className="mt-auto pt-1 text-xs text-muted-foreground">{postReadingStats(r)?.label} read</p>
                                                ) : null}
                                            </Link>
                                        ))}
                                    </div>
                                </section>
                            ) : null}

                            {/* Bottom CTA (help-first, never sales-y) */}
                            <Card className="mt-12 border-primary/30 bg-linear-to-br from-primary/10 via-accent/20 to-teal-500/10">
                                <CardContent className="p-6 sm:p-8 text-center">
                                    <h3 className="text-lg font-bold">Hand this plan to your study group.</h3>
                                    <p className="mt-2 text-sm text-muted-foreground">
                                        CrackCMS is a free study desk for medical PG aspirants — {CMS_PYQ_COUNT} UPSC
                                        CMS PYQs and a {NEET_PG_QUESTION_COUNT} question NEET PG bank, full mock
                                        simulators, spaced-repetition flashcards and an AI tutor that compares stem
                                        formats across UPSC CMS and NEET PG.
                                    </p>
                                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                                        <TrackedLink
                                            href={post.primaryCta.href}
                                            eventName={post.primaryCta.eventName ?? 'blog_practice_intent'}
                                            eventParams={{
                                                ...(post.primaryCta.eventParams ?? { source: 'blog' }),
                                                surface: 'bottom_cta',
                                            }}
                                            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-95"
                                        >
                                            {post.primaryCta.label}
                                        </TrackedLink>
                                        <Link
                                            href="/questions"
                                            className="rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-bold text-foreground hover:bg-muted"
                                        >
                                            Browse question bank
                                        </Link>
                                    </div>
                                    <p className="mt-3 text-[11px] text-muted-foreground">
                                        {siteName} by CrackLabs AI · <Link href="/editorial-policy" className="hover:text-foreground underline">Editorial policy</Link> · <Link href="/medical-review-policy" className="hover:text-foreground underline">Medical review policy</Link>
                                    </p>
                                </CardContent>
                            </Card>

                            {/* Comments — only once Giscus is configured (no placeholder). */}
                            {GISCUS_CONFIGURED && (
                                <section className="mt-12">
                                    <h2 className="text-xl font-bold flex items-center gap-2 mb-4">
                                        <MessageCircle className="h-5 w-5 text-primary" /> Join the discussion
                                    </h2>
                                    <CommentsGiscus slug={post.slug} />
                                </section>
                            )}
                        </div>

                        {/* Sidebar — TOC + author + contact */}
                        <aside className="lg:col-span-4">
                            {/* top-20 clears the sticky 64px public nav */}
                            <div className="lg:sticky lg:top-20 space-y-5">
                                <PartnerAd kind="skyscraper" />
                                {tocItems.length > 0 ? (
                                    <nav
                                        aria-label="Table of contents"
                                        className="hidden lg:block rounded-2xl border border-border bg-card p-5"
                                    >
                                        <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2 mb-3">
                                            <ListTree className="h-4 w-4" /> On this page
                                        </h2>
                                        <TocList items={tocItems} />
                                    </nav>
                                ) : null}

                                <div className="rounded-2xl border border-border bg-card p-5">
                                    <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                                        About the author
                                    </h2>
                                    <p className="text-sm font-semibold text-foreground">{author.name}</p>
                                    <p className="text-xs text-muted-foreground">{author.credential}</p>
                                    <p className="mt-3 text-xs text-muted-foreground leading-relaxed">{author.bio}</p>
                                    <Link
                                        href={`/blog/author/${author.slug}`}
                                        className="mt-3 inline-flex items-center text-xs font-bold text-primary hover:underline"
                                    >
                                        More from this author →
                                    </Link>
                                </div>

                                {review ? (
                                    <div className="rounded-2xl border border-emerald-500/30 bg-card p-5">
                                        <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
                                            <Stethoscope className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Medically reviewed by
                                        </h2>
                                        <p className="text-sm font-semibold text-foreground">{review.name}</p>
                                        {review.qualifications ? <p className="text-xs text-muted-foreground">{review.qualifications}</p> : null}
                                        {review.specialty ? <p className="text-xs text-muted-foreground">{review.specialty}</p> : null}
                                        <p className="mt-2 text-xs text-muted-foreground">Reviewed {formatPostDate(review.reviewedOn)}</p>
                                        <Link href={`/blog/reviewer/${review.slug}`} className="mt-3 inline-flex items-center text-xs font-bold text-primary hover:underline">
                                            Reviewer profile →
                                        </Link>
                                    </div>
                                ) : null}

                                <div className="rounded-2xl border border-border bg-card p-5">
                                    <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                                        Need help this week?
                                    </h2>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        Stuck on a specific PYQ at 2 AM? Drop it into the AI tutor — it
                                        works across both UPSC CMS and NEET PG stems, for free.
                                    </p>
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        <Link
                                            href="/ai-tutor"
                                            className="rounded-xl bg-primary px-3 py-2 text-[11px] font-bold text-primary-foreground hover:opacity-95"
                                        >
                                            Open AI tutor
                                        </Link>
                                        <a
                                            href={`https://wa.me/919601981524?text=${encodeURIComponent('Hi CrackCMS team — I have a question about a PYQ.')}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="rounded-xl border border-border bg-card px-3 py-2 text-[11px] font-bold text-foreground hover:bg-muted"
                                        >
                                            WhatsApp us
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </aside>
                    </div>
                </article>
            </div>
        </>
    );
}

/** The numbered "On this page" list (sidebar on desktop, collapsible on phones). */
function TocList({ items }: { items: { id: string; label: string }[] }) {
    return (
        <ol className="space-y-1.5 text-sm">
            {items.map((item, i) => (
                <li key={item.id}>
                    <a
                        href={`#${item.id}`}
                        className="text-foreground/80 hover:text-primary transition-colors"
                    >
                        <span className="text-muted-foreground mr-2">{i + 1}.</span>
                        {item.label}
                    </a>
                </li>
            ))}
        </ol>
    );
}

