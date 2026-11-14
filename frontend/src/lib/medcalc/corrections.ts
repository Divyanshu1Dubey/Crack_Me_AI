/**
 * Corrections to published calculators (/tools), listed on /corrections next to the articles' corrections.
 *
 * Add an entry in the same change that fixes a published tool's formula, interpretation or source, with the test of
 * the corrected worked example. Not for new features or wording changes. tests/unit/corrections.test.ts checks
 * every entry (a real tool slug, an ISO date, a note).
 */
export interface ToolCorrection {
    /** YYYY-MM-DD, the day the corrected tool went live. */
    date: string;
    /** A slug of medcalc/catalog.ts toolCards(). */
    slug: string;
    /** What was wrong and what it is now, in one or two sentences. */
    note: string;
}

export const TOOL_CORRECTIONS: ToolCorrection[] = [];
