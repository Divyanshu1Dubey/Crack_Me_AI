/**
 * Every tool of /tools for the hub and the "related tools" links: the calculators of registry.ts (rendered by
 * app/tools/[slug]) plus the UPSC CMS planning tools that have their own pages under app/tools/<slug>/.
 */
import { CALCULATORS, CATEGORIES } from './registry';

export interface ToolCard {
    slug: string;
    title: string;
    summary: string;
    group: string;
    href: string;
}

export const CMS_GROUP = { id: 'cms', title: 'UPSC CMS planning', blurb: 'Score, rank, cut-offs, eligibility, salary and study planning for UPSC CMS.' };

/** The UPSC CMS tools with their own page folders (summaries from each page's own description). */
export const CMS_TOOLS: ToolCard[] = [
    { slug: 'score-calculator', title: 'UPSC CMS score calculator', summary: 'Raw score with the official marking scheme and one-third negative marking.' },
    { slug: 'marks-vs-rank-predictor', title: 'Marks vs rank predictor', summary: 'A rough, illustrative rank estimate from expected marks, by category.' },
    { slug: 'cutoff-analyzer', title: 'UPSC CMS cut-off analyser', summary: 'Approximate written cut-offs across years and categories, with the trend.' },
    { slug: 'category-rank-filter', title: 'Category rank filter', summary: 'Compare a rank across General, OBC, SC, ST and PwBD categories.' },
    { slug: 'college-predictor', title: 'UPSC CMS service predictor', summary: 'Rank-based estimate of the service you may get (illustrative thresholds).' },
    { slug: 'upsc-cms-eligibility-checker', title: 'UPSC CMS eligibility checker', summary: 'Age limit, qualification, nationality and attempts in one check.' },
    { slug: 'upsc-cms-salary-calculator', title: 'UPSC CMS salary calculator', summary: 'In-hand salary of a Medical Officer with pay level, NPA, HRA and DA.' },
    { slug: 'subject-weightage-analyzer', title: 'Subject weightage analyser', summary: 'How CMS questions split by subject, and study hours by weightage.' },
    { slug: 'study-plan-builder', title: 'Study plan builder', summary: 'A day-by-day preparation schedule from your exam date, hours and weak subjects.' },
    { slug: 'preparation-time-estimator', title: 'Preparation time estimator', summary: 'How many months you need, from your level, target rank and daily hours.' },
    { slug: 'exam-readiness-score', title: 'Exam readiness score', summary: 'Syllabus, mocks, revision and hours combined into a readiness score.' },
    { slug: 'mock-test-analyzer', title: 'Mock test analyser', summary: 'Subject-wise analysis of a mock test to find weak areas.' },
    { slug: 'pyq-attempt-analyzer', title: 'PYQ attempt analyser', summary: 'Topic mastery and accuracy from your previous-year question attempts.' },
].map((t) => ({ ...t, group: CMS_GROUP.id, href: `/tools/${t.slug}` }));

export const TOOL_GROUPS: { id: string; title: string; blurb: string }[] = [CMS_GROUP, ...CATEGORIES];

export function toolCards(): ToolCard[] {
    return [
        ...CALCULATORS.map((c) => ({ slug: c.slug, title: c.title, summary: c.summary, group: c.category, href: `/tools/${c.slug}` })),
        ...CMS_TOOLS,
    ];
}

export function toolCard(slug: string): ToolCard | undefined {
    return toolCards().find((t) => t.slug === slug);
}
