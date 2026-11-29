/**
 * seoTitles.ts — titles and meta descriptions of the template-built public pages (CMS subject hubs, book pages,
 * cutoffs, PYQ years, study plans, comparisons) that fit what search results show.
 *
 * The root layout's title template appends " | CrackCMS" (11 characters), so the page part of a title may use 54
 * characters for a 65-character title. `fitTitle` takes candidates from the most to the least descriptive and returns
 * the first that fits, so each page keeps its main keyword ("UPSC CMS <subject>", "<book> for UPSC CMS") and drops
 * only the extras. Descriptions stay within 160 characters the same way.
 *
 * Keep this file free of runtime imports (it is unit-tested directly with Node; the imports below are types only).
 */
import type { BookDeepDiveContent } from '@/components/BookDeepDiveLayout';
import type { ComparisonContent } from '@/components/ComparisonLayout';
import type { CutoffContent } from '@/components/CutoffLayout';
import type { StrategyContent } from '@/components/StrategyLayout';
import type { SubjectHubContent } from '@/components/SubjectHubLayout';

/** What the root layout's title template (`%s | CrackCMS`) adds to a page title. */
export const TITLE_SUFFIX = ' | CrackCMS';
/** Longest full title (page part plus suffix). */
export const MAX_TITLE_LENGTH = 65;
/** Longest page part of a title. */
export const MAX_PAGE_TITLE_LENGTH = MAX_TITLE_LENGTH - TITLE_SUFFIX.length;
/** Longest meta description. */
export const MAX_DESCRIPTION_LENGTH = 160;

function firstThatFits(limit: number, candidates: string[]): string {
    return candidates.find((c) => c.length <= limit) ?? candidates.reduce((a, b) => (b.length < a.length ? b : a));
}

/** The first candidate whose title, with the " | CrackCMS" suffix, is at most 65 characters (else the shortest). */
export function fitTitle(...candidates: string[]): string {
    return firstThatFits(MAX_PAGE_TITLE_LENGTH, candidates);
}

/** The first candidate of at most 160 characters (else the shortest). */
export function fitDescription(...candidates: string[]): string {
    return firstThatFits(MAX_DESCRIPTION_LENGTH, candidates);
}

type SubjectFields = Pick<SubjectHubContent, 'examName' | 'subjectName' | 'subjectShort' | 'questionCount'>;

export function subjectHubTitle(c: SubjectFields): string {
    return fitTitle(
        `${c.examName} ${c.subjectName}: PYQs, High-Yield Topics, Books`,
        `${c.examName} ${c.subjectName}: PYQs, Topics and Books`,
        `${c.examName} ${c.subjectName}: PYQs and Books`,
        `${c.examName} ${c.subjectShort}: PYQs, High-Yield Topics, Books`,
        `${c.examName} ${c.subjectShort} PYQs`,
    );
}

export function subjectHubDescription(c: SubjectFields): string {
    return fitDescription(
        `Practise ${c.questionCount}+ ${c.examName} ${c.subjectName} PYQs, with the high-yield topics, the year-wise question count and the best books for ${c.subjectShort}.`,
        `Practise ${c.questionCount}+ ${c.examName} ${c.subjectName} PYQs, with the high-yield topics, the year-wise question count and the best books.`,
        `${c.examName} ${c.subjectShort}: ${c.questionCount}+ PYQs, the high-yield topics, the year-wise question count and the best books.`,
    );
}

type BookFields = Pick<BookDeepDiveContent, 'bookTitle' | 'bookShort' | 'examName' | 'subjectName'>;

export function bookPageTitle(c: BookFields): string {
    const short = c.bookShort ?? c.bookTitle;
    return fitTitle(
        `${c.bookTitle} for ${c.examName}: High-Yield Chapters`,
        `${short} for ${c.examName}: High-Yield Chapters`,
        `${short} for ${c.examName}`,
    );
}

export function bookPageDescription(c: BookFields): string {
    const short = c.bookShort ?? c.bookTitle;
    return fitDescription(
        `${c.bookTitle} for ${c.examName} ${c.subjectName}: the high-yield chapters, a 30-day reading plan, who can skip it, and FAQs.`,
        `${c.bookTitle} for ${c.examName}: the high-yield chapters, a 30-day reading plan, who can skip it, and FAQs.`,
        `${short} for ${c.examName} ${c.subjectName}: the high-yield chapters, a 30-day reading plan, who can skip it, and FAQs.`,
    );
}

/** A cycle without published figures (cutoffs: []) does not promise category-wise marks (lib/cutoffCopy.ts). */
export function cutoffPageTitle(c: Pick<CutoffContent, 'examName' | 'year' | 'cutoffs'>): string {
    if (c.cutoffs.length === 0) return fitTitle(`${c.examName} ${c.year} Cutoff: Due With the Final Result`, `${c.examName} ${c.year} Cutoff`);
    return fitTitle(
        `${c.examName} ${c.year} Cutoff: Category-wise Qualifying Marks`,
        `${c.examName} ${c.year} Cutoff Marks`,
    );
}

export function pyqYearPageTitle(c: { examName: string; year: number }): string {
    return fitTitle(
        `${c.examName} ${c.year} Previous Year Questions and Cutoff`,
        `${c.examName} ${c.year} Previous Year Questions`,
    );
}

export function strategyPageTitle(c: Pick<StrategyContent, 'strategyTitle' | 'strategySubtitle'>): string {
    return fitTitle(`${c.strategyTitle}: ${c.strategySubtitle}`, c.strategyTitle);
}

export function comparisonPageTitle(c: Pick<ComparisonContent, 'examAName' | 'examBName'>): string {
    return fitTitle(
        `${c.examAName} vs ${c.examBName}: Pattern, Salary, Difficulty, Cutoff`,
        `${c.examAName} vs ${c.examBName}: Pattern, Salary and Cutoff`,
        `${c.examAName} vs ${c.examBName}`,
    );
}
