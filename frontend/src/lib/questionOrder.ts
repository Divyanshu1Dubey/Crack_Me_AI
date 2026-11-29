/**
 * The question bank's list order and subject colours (components/question/ExamQuestionBank.tsx).
 *
 * "Mixed for you" (the default) asks the API for `order=mixed`: a daily shuffle that puts different years, papers
 * and subjects side by side (backend questions/views.py daily_mix_key), the same all day so pages never repeat or
 * skip a question. The bank used to open on the newest-imported block (one year, one subject). "Newest papers" and
 * "Oldest papers" read the papers in question order. Free of React and browser globals so Node tests can import it.
 */

export const SORT_OPTIONS = [
    { value: 'mixed', label: 'Mixed for you' },
    { value: 'newest', label: 'Newest papers' },
    { value: 'oldest', label: 'Oldest papers' },
] as const;

export type SortOrder = (typeof SORT_OPTIONS)[number]['value'];

export const DEFAULT_SORT: SortOrder = 'mixed';

/** The list API parameters for a sort choice (`order=mixed`, or an explicit `ordering=`). */
export function sortParams(sort: SortOrder): Record<string, string> {
    if (sort === 'newest') return { ordering: '-year,paper,display_number' };
    if (sort === 'oldest') return { ordering: 'year,paper,display_number' };
    return { order: 'mixed' };
}

// Readable on light and dark cards (Tailwind 500 shades).
const ACCENTS = ['#0ea5e9', '#22c55e', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#ef4444', '#6366f1'];

/** A stable colour per subject, so a mixed list shows at a glance that subjects alternate. */
export function subjectAccent(name: string | null | undefined): string {
    let hash = 0;
    for (const ch of (name || '').trim().toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return ACCENTS[hash % ACCENTS.length];
}
