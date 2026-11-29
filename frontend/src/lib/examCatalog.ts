/**
 * The exams the app serves, for the signed-in experience (exam choice, sidebar bank, dashboard, mock tests). Mirrors
 * backend/questions/exam_catalog.py; tests/unit/exam-catalog.test.ts keeps the two in step.
 *
 * FMGE and MBBS students practise from the NEET PG bank, which covers the same 19 MBBS subjects; USMLE has no bank
 * yet. Mock patterns are the official ones (NEET PG: 180 questions in 210 minutes, PIB 1 Aug 2026; see
 * lib/examPatterns.ts for the public pattern pages). Keep this file free of imports so Node can test it directly.
 */

export type ExamKey = 'cms' | 'neet_pg' | 'ini_cet' | 'fmge' | 'mbbs' | 'state_mo' | 'nursing' | 'bcbr' | 'usmle';

/** Display order everywhere (switcher, settings, onboarding). */
export const EXAM_KEYS: readonly ExamKey[] = ['cms', 'neet_pg', 'ini_cet', 'fmge', 'mbbs', 'state_mo', 'nursing', 'bcbr', 'usmle'];

export const DEFAULT_EXAM: ExamKey = 'cms';

/** The question banks (Question.exam_type). Nursing and BCBR are original questions written for the platform. */
export type Bank = 'cms' | 'neet_pg' | 'ini_cet' | 'nursing' | 'bcbr';

/** Each bank's Question.exam_source label, as the stats and years endpoints take it (`exam_source=`). */
export const BANK_SOURCE: Readonly<Record<Bank, string>> = {
    cms: 'UPSC CMS', neet_pg: 'NEET PG', ini_cet: 'INI-CET', nursing: 'Nursing', bcbr: 'BCBR',
};

/** Banks of past-paper (or recall) questions; the others are original practice questions with no exam year. */
export const PYQ_BANKS: readonly Bank[] = ['cms', 'neet_pg', 'ini_cet'];

export interface MockPattern {
    questions: number;
    minutes: number;
    /** Fraction of a question's marks lost for a wrong answer (0 = none). */
    negativeFraction: number;
    /** Papers or parts of the real exam; each mock is one of them. */
    parts: number;
    label: string;
}

export interface ExamInfo {
    key: ExamKey;
    name: string;
    /** Short code for narrow headers. */
    code: string;
    /** The target_exam label saved on the profile. */
    profileLabel: string;
    /** Who it is for, one line (onboarding cards). */
    audience: string;
    /** Question.exam_type the exam practises from; null = no bank yet. */
    bank: Bank | null;
    /** Where its question bank opens in the app (null = no bank: the landing page instead). */
    bankHref: string | null;
    /** Public page about the exam. */
    landing: string;
    mock: MockPattern | null;
}

export const EXAMS: Readonly<Record<ExamKey, ExamInfo>> = {
    cms: {
        key: 'cms', name: 'UPSC CMS', code: 'CMS', profileLabel: 'UPSC CMS',
        audience: 'Medical officer posts in central government services',
        bank: 'cms', bankHref: '/questions', landing: '/cms',
        mock: { questions: 120, minutes: 120, negativeFraction: 1 / 3, parts: 2, label: 'UPSC CMS paper (120 questions, 120 minutes)' },
    },
    neet_pg: {
        key: 'neet_pg', name: 'NEET PG', code: 'NEET', profileLabel: 'NEET PG',
        audience: 'MD, MS and DNB seats across India',
        bank: 'neet_pg', bankHref: '/questions/neet-pg/practice', landing: '/neet-pg',
        mock: { questions: 180, minutes: 210, negativeFraction: 0.25, parts: 1, label: 'NEET PG full mock (180 questions, 210 minutes)' },
    },
    ini_cet: {
        key: 'ini_cet', name: 'INI-CET', code: 'INI', profileLabel: 'INI-CET',
        audience: 'Postgraduate seats at AIIMS, PGIMER, JIPMER and NIMHANS',
        bank: 'ini_cet', bankHref: '/questions/inicet/practice', landing: '/ini-cet',
        mock: { questions: 200, minutes: 180, negativeFraction: 1 / 3, parts: 1, label: 'INI-CET full mock (200 questions, 180 minutes)' },
    },
    fmge: {
        key: 'fmge', name: 'FMGE', code: 'FMGE', profileLabel: 'FMGE',
        audience: 'Foreign medical graduates: the screening test for practice in India',
        bank: 'neet_pg', bankHref: '/questions/neet-pg/practice', landing: '/fmge',
        mock: { questions: 150, minutes: 150, negativeFraction: 0, parts: 2, label: 'FMGE-pattern part (150 questions, 150 minutes)' },
    },
    mbbs: {
        key: 'mbbs', name: 'MBBS', code: 'MBBS', profileLabel: 'MBBS',
        audience: 'MBBS students: all 19 subjects, for university exams and beyond',
        bank: 'neet_pg', bankHref: '/questions/neet-pg/practice', landing: '/mbbs',
        mock: null,
    },
    state_mo: {
        key: 'state_mo', name: 'State Medical Officer', code: 'SMO', profileLabel: 'State Medical Officer',
        audience: 'State government medical officer exams: Rajasthan, Tamil Nadu, Kerala and more',
        bank: 'neet_pg', bankHref: '/questions/neet-pg/practice', landing: '/medical-officer',
        mock: null,
    },
    nursing: {
        key: 'nursing', name: 'Nursing Officer', code: 'NURSE', profileLabel: 'Nursing Officer',
        audience: 'AIIMS NORCET, state staff-nurse and CHO exams, M.Sc Nursing entrances',
        bank: 'nursing', bankHref: '/questions?exam=nursing', landing: '/nursing',
        mock: null,
    },
    bcbr: {
        key: 'bcbr', name: 'BCBR', code: 'BCBR', profileLabel: 'BCBR',
        audience: 'The research-methods course every MD, MS and DNB student must pass',
        bank: 'bcbr', bankHref: '/questions?exam=bcbr', landing: '/bcbr',
        mock: null,
    },
    usmle: {
        key: 'usmle', name: 'USMLE', code: 'USMLE', profileLabel: 'USMLE',
        audience: 'The United States licensing exams (question bank in development)',
        bank: null, bankHref: null, landing: '/usmle',
        mock: null,
    },
};

const ALIASES: Readonly<Record<string, ExamKey>> = {
    cms: 'cms', 'upsc cms': 'cms', 'upsc-cms': 'cms', 'combined medical services': 'cms', 'medical officer': 'cms',
    neet_pg: 'neet_pg', 'neet pg': 'neet_pg', 'neet-pg': 'neet_pg', neetpg: 'neet_pg',
    ini_cet: 'ini_cet', 'ini-cet': 'ini_cet', inicet: 'ini_cet', 'ini cet': 'ini_cet',
    fmge: 'fmge', mbbs: 'mbbs', usmle: 'usmle',
    state_mo: 'state_mo', 'state medical officer': 'state_mo', 'state mo': 'state_mo', 'state-mo': 'state_mo',
    nursing: 'nursing', 'nursing officer': 'nursing', norcet: 'nursing', 'aiims norcet': 'nursing',
    'staff nurse': 'nursing', cho: 'nursing',
    bcbr: 'bcbr', 'basic course in biomedical research': 'bcbr',
};

export function isExamKey(value: unknown): value is ExamKey {
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(EXAMS, value);
}

/** The exam for a profile label, slug or key ("NEET PG", "neet-pg" → "neet_pg"); `fallback` otherwise. */
export function examKey(value: unknown, fallback: ExamKey = DEFAULT_EXAM): ExamKey {
    if (typeof value !== 'string') return fallback;
    return ALIASES[value.trim().toLowerCase()] ?? fallback;
}

/** Where the exam's practice opens: its bank, or its landing page when it has none (USMLE). */
export function practiceHref(exam: ExamKey): string {
    return EXAMS[exam].bankHref ?? EXAMS[exam].landing;
}

/** "No negative marking", "−¼ of the marks per wrong answer" (NEET PG: −1 of +4), "−⅓ of the marks per wrong answer". */
export function negativeMarkingLabel(fraction: number): string {
    if (!fraction) return 'No negative marking';
    const near = (value: number) => Math.abs(fraction - value) < 1e-9;
    const text = near(0.25) ? '¼' : near(1 / 3) ? '⅓' : String(Math.round(fraction * 100) / 100);
    return `−${text} of the marks per wrong answer`;
}

export interface MockCard {
    /** Sent as `part` for an exam with two papers or parts (FMGE). */
    part?: number;
    label: string;
    desc: string;
}

/** The full mocks a student can generate for an exam, one per part of its pattern; none for MBBS and USMLE. */
export function mockCardsFor(examKey: ExamKey): MockCard[] {
    const exam = EXAMS[examKey];
    const mock = exam.mock;
    if (!mock) return [];
    const desc = `${mock.questions} Qs · ${mock.minutes} min · ${negativeMarkingLabel(mock.negativeFraction)}`;
    return Array.from({ length: mock.parts }, (_, i) => ({
        part: mock.parts > 1 ? i + 1 : undefined,
        label: mock.parts > 1 ? `${exam.name} Mock, Part ${i + 1}` : `${exam.name} Full Mock`,
        desc,
    }));
}

/**
 * The exam to show once the profile is known. The profile wins, except that a choice made with the old header
 * switcher (saved only in this browser) beats the untouched default "UPSC CMS": that switcher never saved to the
 * server, so the default says nothing. Returns `sync: true` when the browser's choice should be saved to the profile.
 */
export function resolveExam(profileLabel: string | null | undefined, cached: string | null | undefined): { exam: ExamKey; sync: boolean } {
    const fromProfile = profileLabel ? examKey(profileLabel) : null;
    const fromCache = isExamKey(cached) ? cached : null;
    if (fromProfile && fromProfile !== DEFAULT_EXAM) return { exam: fromProfile, sync: false };
    if (fromCache && fromCache !== DEFAULT_EXAM) return { exam: fromCache, sync: Boolean(fromProfile) };
    return { exam: fromProfile ?? fromCache ?? DEFAULT_EXAM, sync: false };
}
