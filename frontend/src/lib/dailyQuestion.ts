/**
 * The public "UPSC CMS question of the day" (/daily-question), from GET /api/questions/daily/ (backend
 * questions.views_daily): one question a day with UPSC's official answer key, and no AI explanation. A failed read
 * or a day with no qualifying question gives null and the page says so.
 */
import { blogApiBaseUrl } from '@/lib/blog';

export const DAILY_REVALIDATE_SECONDS = 3600;
export type Letter = 'A' | 'B' | 'C' | 'D';
export const LETTERS: Letter[] = ['A', 'B', 'C', 'D'];

export interface DailyQuestion {
    date: string;
    id: number;
    year: number;
    subject: string;
    question: string;
    options: Record<Letter, string>;
    answer: Letter;
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** A daily question from the API payload, or null when anything the page needs is missing. */
export function dailyFromRecord(input: unknown): DailyQuestion | null {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
    const r = input as Record<string, unknown>;
    const options = (r.options && typeof r.options === 'object' ? r.options : {}) as Record<string, unknown>;
    const answer = text(r.answer).toUpperCase();
    const out = {
        date: text(r.date), id: typeof r.id === 'number' ? r.id : NaN, year: typeof r.year === 'number' ? r.year : NaN,
        subject: text(r.subject), question: text(r.question),
        options: Object.fromEntries(LETTERS.map((l) => [l, text(options[l])])) as Record<Letter, string>,
        answer: answer as Letter,
    };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(out.date) || !Number.isInteger(out.id) || !Number.isInteger(out.year) || !out.question) return null;
    if (!LETTERS.includes(out.answer) || LETTERS.some((l) => !out.options[l])) return null;
    return out;
}

export async function loadDailyQuestion(): Promise<DailyQuestion | null> {
    try {
        const res = await fetch(`${blogApiBaseUrl()}/questions/daily/`, {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(10_000),
            next: { revalidate: DAILY_REVALIDATE_SECONDS },
        } as RequestInit);
        if (!res.ok) return null;
        return dailyFromRecord(await res.json());
    } catch {
        return null;
    }
}

/** The question bank filtered to the question's subject (the bank resolves subject names). */
export const subjectPracticeHref = (subject: string) =>
    subject ? `/questions?exam=cms&subject=${encodeURIComponent(subject)}` : '/questions?exam=cms';
