'use client';

/**
 * /welcome — "What are you preparing for?", shown after sign-up (app/register). The choice is saved to the profile
 * (ExamTrackProvider.setActiveTrack) and drives the sidebar's question bank, the dashboard, the tests and the AI
 * tutor. It can be changed any time from the header switcher or Settings.
 */
import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import { useExamTrack } from '@/components/ExamTrackProvider';
import { safeInternalPath } from '@/lib/auth-redirect';
import { navigateAfterAuthChange } from '@/lib/authNavigation';
import { CMS_PYQ_PHRASE, INI_CET_QUESTION_COUNT, NEET_PG_QUESTION_COUNT } from '@/lib/bankStats';
import { EXAMS, EXAM_KEYS, type ExamKey } from '@/lib/examCatalog';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';

/** What each exam gets today, stated honestly (no bank is claimed where there is none). */
const OFFER: Readonly<Record<ExamKey, string>> = {
    cms: `${CMS_PYQ_PHRASE}, paper-wise mock tests and the exam simulator`,
    neet_pg: `${NEET_PG_QUESTION_COUNT} NEET PG questions across 19 subjects and full mocks of 180 questions`,
    ini_cet: `INI-CET recall questions (${INI_CET_QUESTION_COUNT}), the NEET PG bank for every subject, and timed tests`,
    fmge: `Practice from our ${NEET_PG_QUESTION_COUNT}-question NEET PG bank (the same 19 subjects) and FMGE-pattern mocks`,
    mbbs: 'Subject-by-subject practice for all 19 MBBS subjects, the AI tutor, flashcards and calculators',
    state_mo: 'The 19-subject MBBS bank, a Rajasthan medical officer practice set and the government-doctor jobs board',
    nursing: 'An original nursing bank across 12 subjects (fundamentals to community health), timed practice tests and the AI tutor',
    bcbr: 'Original practice questions for every BCBR module, a practice final and the biostatistics calculators',
    usmle: 'The AI tutor, flashcards and the medical calculators; the USMLE question bank is in development',
};

// Only same-site paths, through the sign-in pages' guard (back-slashes, control characters, encoded
// `//` and other origins are refused): never an absolute URL from the query string.
function safeNext(raw: string | null): string {
    return safeInternalPath(raw, '/dashboard');
}

export default function WelcomePage() {
    const { ready } = useRequireAuth();
    const { activeTrack, setActiveTrack, hydrated } = useExamTrack();
    const [chosen, setChosen] = useState<ExamKey | null>(null);

    const choose = (exam: ExamKey) => {
        setChosen(exam);
        setActiveTrack(exam);
        const next = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('next') : null;
        navigateAfterAuthChange(safeNext(next));
    };

    return (
        <div className="min-h-screen bg-background text-foreground">
            <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
                <BrandMark href="/" compact showTagline={false} />
                <h1 className="mt-8 text-3xl font-black tracking-tight sm:text-4xl">What are you preparing for?</h1>
                <p className="mt-3 max-w-2xl text-muted-foreground">
                    Your dashboard, question bank, mock tests and AI tutor follow the exam you pick. One subscription covers every
                    exam, and you can switch any time from the exam menu at the top or in Settings.
                </p>

                <ul className="mt-8 grid gap-4 sm:grid-cols-2" aria-busy={!ready}>
                    {EXAM_KEYS.map((key) => {
                        const exam = EXAMS[key];
                        const current = hydrated && activeTrack === key;
                        return (
                            <li key={key}>
                                <button
                                    type="button"
                                    onClick={() => choose(key)}
                                    disabled={!ready || chosen !== null}
                                    aria-pressed={chosen === key}
                                    className="flex h-full w-full flex-col rounded-2xl border-2 border-border bg-card p-5 text-left transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
                                >
                                    <span className="flex items-center justify-between gap-2">
                                        <span className="text-lg font-bold">{exam.name}</span>
                                        {chosen === key
                                            ? <Check className="h-5 w-5 text-primary" aria-hidden="true" />
                                            : <ArrowRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />}
                                    </span>
                                    <span className="mt-1 text-sm text-muted-foreground">{exam.audience}</span>
                                    <span className="mt-3 text-sm">{OFFER[key]}</span>
                                    {current && <span className="mt-3 text-xs font-semibold text-primary">Your current exam</span>}
                                </button>
                            </li>
                        );
                    })}
                </ul>

                <p className="mt-8 text-sm text-muted-foreground">
                    Not sure yet? <Link href="/dashboard" className="font-medium text-primary hover:underline">Go to the dashboard</Link>{' '}
                    and choose later, or read about each exam: {EXAM_KEYS.map((key, i) => (
                        <span key={key}>
                            {i > 0 && ', '}
                            <Link href={EXAMS[key].landing} className="text-primary hover:underline">{EXAMS[key].name}</Link>
                        </span>
                    ))}.
                </p>
            </div>
        </div>
    );
}
