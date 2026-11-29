import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/seo';
import { getAllCmsYears } from '@/lib/pyqYearData';
import { getAllCmsSubjects } from '@/lib/subjectHubData';
import { getAllCmsCutoffYears } from '@/lib/cutoffData';
import { getAllCmsBookSlugs } from '@/lib/bookDeepDiveData';
import { getAllCmsStrategySlugs } from '@/lib/strategyData';
import { CALCULATOR_SLUGS } from '@/lib/medcalc/registry';
import { jobPath, loadVerifiedJobs } from '@/lib/publicJobs';
import { LIBRARY_SUBJECTS, libraryResourcePath, librarySubjectPath } from '@/lib/libraryShared';
import { loadLibrarySitemap } from '@/lib/libraryServer';
import {
    MIN_INDEXABLE_TAG_POSTS,
    authorSlugsOf,
    categoriesOf,
    categoryToSlug,
    loadBlogCatalog,
    postLastModified,
    tagToSlug,
    tagsOf,
    type BlogPost,
} from '@/lib/blog';

// The blog entries follow the published posts in the database (/admin/blog),
// like the blog pages (BLOG_REVALIDATE_SECONDS).
export const revalidate = 300;

/**
 * Dates are never invented: <lastmod> appears only where a real change date exists (a post's modified or published
 * date, the newest such date of a listing's posts, an opening's verification date). Pages defined in code have no
 * reliable change date, so they carry none (search engines then use their own crawl signals).
 */
const INVALID_DATE = new Date(Number.NaN);
const dated = (d: Date | undefined) => (d && !Number.isNaN(d.getTime()) ? { lastModified: d } : {});

function newestPostDate(list: BlogPost[]): Date | undefined {
    let newest: Date | undefined;
    for (const post of list) {
        const d = postLastModified(post, INVALID_DATE);
        if (!Number.isNaN(d.getTime()) && (!newest || d > newest)) newest = d;
    }
    return newest;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const [blogPosts, jobs, libraryRecords] = await Promise.all([loadBlogCatalog(), loadVerifiedJobs(), loadLibrarySitemap()]);

    // Verified openings ([] when there are none or the API is unreachable): each has its own page.
    const jobRoutes = jobs.map((job) => ({
        url: `${siteUrl}${jobPath(job)}`,
        ...dated(new Date(job.verifiedAt ?? job.postedAt)),
        changeFrequency: 'daily' as const,
        priority: 0.7,
    }));

    // The library's indexable records ([] when the API is unreachable): curated, editor-checked, and books and
    // guidelines with a description. Article records with only an abstract are noindex and left out.
    const libraryRoutes = libraryRecords.map((r) => ({
        url: `${siteUrl}${libraryResourcePath(r)}`,
        ...dated(new Date(r.updated_at)),
        changeFrequency: 'monthly' as const,
        priority: 0.5,
    }));

    // Programmatic year-PYQ routes — keep in sync with PyqYearLandingLayout data.
    const yearRoutes = getAllCmsYears().map((year) => ({
        url: `${siteUrl}/cms/pyq/${year}`,        changeFrequency: 'monthly' as const,
        priority: 0.85,
    }));

    // Programmatic subject-hub routes
    const subjectRoutes = getAllCmsSubjects().map((slug) => ({
        url: `${siteUrl}/cms/subject/${slug}`,        changeFrequency: 'monthly' as const,
        priority: 0.85,
    }));

    // Programmatic cutoff routes
    const cutoffRoutes = getAllCmsCutoffYears().map((year) => ({
        url: `${siteUrl}/cms/cutoff/${year}`,        changeFrequency: 'yearly' as const,
        priority: 0.8,
    }));

    // Programmatic book deep-dive routes
    const bookRoutes = getAllCmsBookSlugs().map((slug) => ({
        url: `${siteUrl}/cms/books/${slug}`,        changeFrequency: 'monthly' as const,
        priority: 0.8,
    }));

    // Programmatic strategy routes
    const strategyRoutes = getAllCmsStrategySlugs().map((slug) => ({
        url: `${siteUrl}/cms/strategy/${slug}`,        changeFrequency: 'monthly' as const,
        priority: 0.8,
    }));

    // Comparison pages — high commercial intent, top-priority for indexing
    const comparisonRoutes = [
        { url: `${siteUrl}/cms/vs-neet-pg`, priority: 0.85 },
        { url: `${siteUrl}/cms/vs-ini-cet`, priority: 0.85 },
        { url: `${siteUrl}/neet-pg/vs-usmle`, priority: 0.85 },
        { url: `${siteUrl}/fmge/vs-next`, priority: 0.85 },
    ].map((r) => ({
        url: r.url,        changeFrequency: 'monthly' as const,
        priority: r.priority,
    }));

    // Index hubs for the new programmatic sections. (/cms/cutoff is left
    // out: it redirects to the latest cutoff year, which is listed above.)
    const hubRoutes = [
        { url: `${siteUrl}/cms/subject`, priority: 0.8 },
        { url: `${siteUrl}/cms/books`, priority: 0.8 },
        { url: `${siteUrl}/cms/strategy`, priority: 0.8 },
    ].map((r) => ({
        url: r.url,        changeFrequency: 'weekly' as const,
        priority: r.priority,
    }));

    // Blog hub + every published post + category, tag and author archives. A listing's date is the newest real date
    // of the posts it lists. The RSS feed is not a page: crawlers find it through the blog's alternate link.
    const blogRoutes = [
        {
            url: `${siteUrl}/blog`,
            ...dated(newestPostDate(blogPosts)),
            changeFrequency: 'weekly' as const,
            priority: 0.85,
        },
        ...blogPosts.map((p) => ({
            url: `${siteUrl}/blog/${p.slug}`,
            ...dated(postLastModified(p, INVALID_DATE)),
            changeFrequency: 'weekly' as const,
            priority: 0.85,
        })),
        ...categoriesOf(blogPosts).map((c) => ({
            url: `${siteUrl}/blog/category/${c.slug}`,
            ...dated(newestPostDate(blogPosts.filter((p) => categoryToSlug(p.category) === c.slug))),
            changeFrequency: 'weekly' as const,
            priority: 0.7,
        })),
        // Thin tag archives (fewer than MIN_INDEXABLE_TAG_POSTS posts) are
        // noindex, so they are not submitted.
        ...tagsOf(blogPosts)
            .filter((t) => t.count >= MIN_INDEXABLE_TAG_POSTS)
            .map((t) => ({
                url: `${siteUrl}/blog/tag/${t.slug}`,
                ...dated(newestPostDate(blogPosts.filter((p) => p.tags.some((tag) => tagToSlug(tag) === t.slug)))),
                changeFrequency: 'weekly' as const,
                priority: 0.6,
            })),
        // Author archive pages — crawlable author profile nodes
        ...authorSlugsOf(blogPosts).map((slug) => ({
            url: `${siteUrl}/blog/author/${slug}`,
            ...dated(newestPostDate(blogPosts.filter((p) => p.authorId === slug || p.reviewedBy === slug))),
            changeFrequency: 'monthly' as const,
            priority: 0.65,
        })),
    ];

    // Priority policy:
    //   1.0  landing (root) — never overwrite
    //   0.95 exam landing hubs (high commercial + informational intent)
    //   0.9  guides + high-intent preparatory pages
    //   0.85 gov-doctor-jobs + company
    //   0.7  contact
    //   0.6-0.5 trust/legal
    //
    // changeFrequency is honest about what actually changes.
    //
    // Only public, indexable pages belong here. Login-only routes (/jobs,
    // /practice, /subscription, the question bank, dashboards ...) are
    // disallowed in robots.ts and must not be submitted.
    const publicRoutes = [
        // Top-level
        { path: '/', priority: 1.0, changeFrequency: 'weekly' as const },
        { path: '/register', priority: 0.9, changeFrequency: 'monthly' as const },
        { path: '/resources', priority: 0.8, changeFrequency: 'monthly' as const },

        // Company
        { path: '/about', priority: 0.85, changeFrequency: 'monthly' as const },
        { path: '/contact', priority: 0.7, changeFrequency: 'monthly' as const },

        // Exam landing pages — primary SEO targets
        { path: '/cms', priority: 0.95, changeFrequency: 'weekly' as const },
        { path: '/neet-pg', priority: 0.95, changeFrequency: 'weekly' as const },
        { path: '/ini-cet', priority: 0.95, changeFrequency: 'weekly' as const },
        { path: '/fmge', priority: 0.9, changeFrequency: 'weekly' as const },
        { path: '/usmle', priority: 0.9, changeFrequency: 'weekly' as const },
        { path: '/medical-officer', priority: 0.9, changeFrequency: 'weekly' as const },
        { path: '/government-doctor-jobs', priority: 0.85, changeFrequency: 'weekly' as const },
        { path: '/government-doctor-jobs/openings', priority: 0.8, changeFrequency: 'daily' as const },

        // Audience hubs (lib/audienceHubs.ts)
        { path: '/mbbs', priority: 0.9, changeFrequency: 'weekly' as const },
        { path: '/interns', priority: 0.85, changeFrequency: 'monthly' as const },
        { path: '/institutions', priority: 0.7, changeFrequency: 'monthly' as const },
        // Install the website as an app (no app store)
        { path: '/download', priority: 0.6, changeFrequency: 'monthly' as const },
        // New exam tracks and the free library (2026-11-29)
        { path: '/nursing', priority: 0.9, changeFrequency: 'weekly' as const },
        { path: '/bcbr', priority: 0.8, changeFrequency: 'monthly' as const },
        { path: '/free-medical-books', priority: 0.8, changeFrequency: 'monthly' as const },
        { path: '/library', priority: 0.9, changeFrequency: 'daily' as const },
        ...LIBRARY_SUBJECTS.map((s) => ({ path: librarySubjectPath(s.slug), priority: 0.75, changeFrequency: 'weekly' as const })),
        { path: '/account-deletion', priority: 0.3, changeFrequency: 'yearly' as const },

        // Guides hub + canonical guides
        { path: '/guides', priority: 0.9, changeFrequency: 'weekly' as const },
        { path: '/guides/upsc-cms-complete-guide', priority: 0.9, changeFrequency: 'monthly' as const },
        { path: '/guides/neet-pg-complete-guide', priority: 0.9, changeFrequency: 'monthly' as const },
        { path: '/guides/ini-cet-complete-guide', priority: 0.85, changeFrequency: 'monthly' as const },
        { path: '/guides/fmge-complete-guide', priority: 0.85, changeFrequency: 'monthly' as const },
        { path: '/guides/usmle-step-1-guide', priority: 0.85, changeFrequency: 'monthly' as const },
        { path: '/guides/medical-officer-jobs', priority: 0.85, changeFrequency: 'monthly' as const },
        { path: '/guides/ai-in-medical-education', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/guides/study-plan-builder', priority: 0.75, changeFrequency: 'monthly' as const },

        // Trust / legal / editorial / medical-review — explicit high-quality
        { path: '/privacy-policy', priority: 0.6, changeFrequency: 'yearly' as const },
        { path: '/terms', priority: 0.6, changeFrequency: 'yearly' as const },
        { path: '/refund-policy', priority: 0.5, changeFrequency: 'yearly' as const },
        { path: '/cookie-policy', priority: 0.5, changeFrequency: 'yearly' as const },
        { path: '/disclaimer', priority: 0.6, changeFrequency: 'yearly' as const },
        { path: '/editorial-policy', priority: 0.7, changeFrequency: 'yearly' as const },
        { path: '/medical-review-policy', priority: 0.7, changeFrequency: 'yearly' as const },
        { path: '/corrections', priority: 0.4, changeFrequency: 'monthly' as const },
        { path: '/daily-question', priority: 0.6, changeFrequency: 'daily' as const },
        { path: '/ai-attribution-policy', priority: 0.65, changeFrequency: 'monthly' as const },

        // Programmatic PYQ hub
        { path: '/cms/pyq', priority: 0.85, changeFrequency: 'weekly' as const },
        { path: '/cms/salary', priority: 0.85, changeFrequency: 'monthly' as const },
        { path: '/cms/exam-pattern', priority: 0.85, changeFrequency: 'monthly' as const },
        // /neet-pg/vs-upsc-cms permanently redirects to /cms/vs-neet-pg
        // (same comparison), which is listed with the comparison routes.
        { path: '/neet-pg/vs-ini-cet', priority: 0.85, changeFrequency: 'monthly' as const },
        { path: '/tools/upsc-cms-eligibility-checker', priority: 0.8, changeFrequency: 'monthly' as const },
        { path: '/tools/upsc-cms-salary-calculator', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/tools/study-plan-builder', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/tools/marks-vs-rank-predictor', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/tools/cutoff-analyzer', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/tools/subject-weightage-analyzer', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/tools/score-calculator', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/tools/preparation-time-estimator', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/tools/category-rank-filter', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/tools/college-predictor', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/tools/mock-test-analyzer', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/tools/exam-readiness-score', priority: 0.75, changeFrequency: 'monthly' as const },
        { path: '/tools/pyq-attempt-analyzer', priority: 0.75, changeFrequency: 'monthly' as const },

        // Medical, biostatistics and study calculators (lib/medcalc/registry.ts, app/tools/[slug]); formulas rarely change
        { path: '/tools', priority: 0.85, changeFrequency: 'monthly' as const },
        { path: '/diagrams', priority: 0.6, changeFrequency: 'monthly' as const },
        ...CALCULATOR_SLUGS.map((slug) => ({ path: `/tools/${slug}`, priority: 0.7, changeFrequency: 'yearly' as const })),
    ];

    const staticEntries = publicRoutes.map((r) => ({
        url: `${siteUrl}${r.path}`,        changeFrequency: r.changeFrequency,
        priority: r.priority,
    }));

    const all = [
        ...staticEntries,
        ...yearRoutes,
        ...subjectRoutes,
        ...cutoffRoutes,
        ...bookRoutes,
        ...strategyRoutes,
        ...comparisonRoutes,
        ...hubRoutes,
        ...blogRoutes,
        ...jobRoutes,
        ...libraryRoutes,
    ];

    // Each URL once (first entry wins) — duplicates make the sitemap invalid
    // in Search Console's eyes and split lastModified signals.
    const seen = new Set<string>();
    return all.filter((entry) => {
        if (seen.has(entry.url)) return false;
        seen.add(entry.url);
        return true;
    });
}
