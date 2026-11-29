/**
 * /generate — AI Question Generator.
 *
 * Track-aware (NEET PG / INI-CET / CMS / USMLE / FMGE) MCQ generator.
 * This page is a thin orchestrator: it wires the `useGenerate` state
 * machine + `useExamTrack` + `useTokenWallet` and renders the new
 * composer components extracted under `components/QuestionComposer/`.
 *
 * Why split this: the original page was ~944 lines doing presentation,
 * state, side-effects, and progress-bar animation all in one file.
 * After this refactor every concern lives in a focused module:
 *   - State + AI call:  `useGenerate`
 *   - Per-track config: `constants.ts`
 *   - Composers + cards: `components/QuestionComposer/*`
 *   - Token balance:    `hooks/useTokenWallet`
 */
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Coins } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useExamTrack } from '@/components/ExamTrackProvider';
import { questionsAPI } from '@/lib/api';
import {
  FALLBACK_SUBJECTS_BY_TRACK,
  GENERATION_TOKEN_COST,
  GenerateControls,
  GenerateEmptyState,
  GenerateHero,
  GenerateResultsHeader,
  QuestionCard,
  ScoreCard,
  TRACK_META,
  useGenerate,
} from '@/components/QuestionComposer';
import type { ComposerSubject, Difficulty } from '@/components/QuestionComposer';
import { AiAnswerFeedback } from '@/components/ai/AiAnswerFeedback';
import { isUnmeteredAi, useTokenWallet } from '@/hooks/useTokenWallet';
import { useAuth } from '@/lib/auth';

/** Loader bucket for imported questions (stored as 'Imported', shown as
 *  'Expert Curated'): a source, not a medical subject to generate on. */
const NON_SUBJECT_BUCKETS = new Set(['Imported', 'Expert Curated']);

export default function GeneratePage() {
    const { ready } = useRequireAuth();
    const { user } = useAuth();
    const { activeTrack, hydrated } = useExamTrack();
    const [subjects, setSubjects] = useState<ComposerSubject[]>([]);
    // Track the user's explicit pick separately so we can derive
    // `selectedSubject` against `activeTrack` without setState-in-effect.
    const [userPickedSubject, setUserPickedSubject] = useState<string | null>(null);
    const [topic, setTopic] = useState('');
    const [difficulty, setDifficulty] = useState<Difficulty>('medium');
    const [count, setCount] = useState(5);

    const gen = useGenerate();
    const { wallet } = useTokenWallet();

    // Track-aware subject fetch. On a track change we invalidate the
    // user's prior pick so the derived `selectedSubject` falls back to
    // the new track's default.
    useEffect(() => {
        if (!ready || !hydrated) return;
        let cancelled = false;
        questionsAPI.getSubjects({ exam_type: activeTrack })
            .then(res => {
                if (cancelled) return;
                const list = res.data?.results || res.data;
                // An empty list (e.g. a track with no subjects yet) must
                // replace the previous track's subjects; the options then
                // fall back to the curated per-track list.
                setSubjects(Array.isArray(list) ? list : []);
            })
            .catch(() => { /* keep fallback list */ });
        return () => { cancelled = true; };
    }, [ready, hydrated, activeTrack]);

    // Options first: real subjects only (no loader bucket), de-duplicated,
    // else the curated per-track list.
    const subjectOptions = useMemo(() => {
        const names = Array.from(new Set(subjects.map(s => s.name)))
            .filter(n => Boolean(n) && !NON_SUBJECT_BUCKETS.has(n));
        return names.length > 0
            ? names
            : (FALLBACK_SUBJECTS_BY_TRACK[activeTrack] || FALLBACK_SUBJECTS_BY_TRACK.cms);
    }, [subjects, activeTrack]);

    // Derived subject — no setState-in-effect. The user's explicit pick, else
    // the track's default, clamped to an existing option so the value shown
    // in the select is the value sent (a pick from another track, or a
    // default the list does not contain, falls back to the first option).
    const selectedSubject = useMemo(() => {
        const meta = TRACK_META[activeTrack] || TRACK_META.cms;
        const pick = userPickedSubject || meta.defaultSubject;
        return subjectOptions.includes(pick) ? pick : subjectOptions[0];
    }, [userPickedSubject, activeTrack, subjectOptions]);

    const handleSubjectChange = useCallback((s: string) => {
        setUserPickedSubject(s);
    }, []);

    const trackMeta = TRACK_META[activeTrack] || TRACK_META.cms;

    const handleGenerate = () => gen.generate({
        subject: selectedSubject,
        topic: topic || undefined,
        difficulty,
        count,
    });

    if (!ready || !hydrated) return null;

    // Score derived state.
    const answeredCount = Object.keys(gen.selectedAnswers).length;
    const correctCount = Object.entries(gen.selectedAnswers).filter(
        ([idx, ans]) => ans === gen.questions[Number(idx)]?.correct_answer,
    ).length;
    const quizComplete = gen.questions.length > 0 && answeredCount === gen.questions.length;

    // Surplus-token hint for the cost line (purely informational). The
    // balance endpoint returns `available` (there is no `balance` field, so
    // this warning never rendered); unlimited plans and admins are not metered.
    const walletAvailable = wallet?.available ?? wallet?.balance;
    const unmetered = isUnmeteredAi(wallet, user);
    const insufficientTokens =
        !unmetered && typeof walletAvailable === 'number' && walletAvailable < GENERATION_TOKEN_COST;

    return (
        <>
            <Sidebar />
            <div className="main-content">
                <Header />
                <main className="page-container p-6 md:p-8">
                    <div className="max-w-5xl mx-auto space-y-6">
                        <GenerateHero trackMeta={trackMeta} />

                        {insufficientTokens && (
                            <div className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                                <Coins className="h-4 w-4 mt-0.5 shrink-0" />
                                <span>
                                    You have {walletAvailable ?? 0} tokens but generating a quiz costs {GENERATION_TOKEN_COST}.
                                    Top up on the Tokens page or wait for your free daily tokens to reset.
                                </span>
                            </div>
                        )}

                        <GenerateControls
                            subjectOptions={subjectOptions}
                            selectedSubject={selectedSubject}
                            onSubjectChange={handleSubjectChange}
                            topic={topic}
                            onTopicChange={setTopic}
                            difficulty={difficulty}
                            onDifficultyChange={setDifficulty}
                            count={count}
                            onCountChange={setCount}
                            generating={gen.generating}
                            progress={gen.progress}
                            onGenerate={handleGenerate}
                        />

                        {gen.errorBanner && (
                            <div className="flex items-start gap-3 rounded-lg border border-red-500/40 bg-red-500/10 p-4">
                                <AlertTriangle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                                <div className="text-sm text-red-700 dark:text-red-300">{gen.errorBanner}</div>
                            </div>
                        )}

                        {gen.questions.length > 0 && (
                            <GenerateResultsHeader
                                total={gen.questions.length}
                                answeredCount={answeredCount}
                                regenerating={gen.generating}
                                onRegenerate={handleGenerate}
                            />
                        )}

                        {quizComplete && (
                            <ScoreCard correctCount={correctCount} total={gen.questions.length} />
                        )}

                        <div className="space-y-4">
                            {gen.questions.map((q, idx) => (
                                <QuestionCard
                                    key={idx}
                                    index={idx}
                                    question={q}
                                    selectedAnswer={gen.selectedAnswers[idx]}
                                    showExplanation={Boolean(gen.showExplanations[idx])}
                                    aiExplanation={gen.aiExplanations[idx]}
                                    aiLoading={gen.aiLoadingIdx === idx}
                                    aiBusy={gen.aiLoadingIdx !== null}
                                    onPickAnswer={gen.pickAnswer}
                                    onRequestExplanation={gen.requestExplanation}
                                />
                            ))}
                        </div>

                        {/* Rate or report the generated set (Google Play's AI-generated content policy). */}
                        {gen.questions.length > 0 && !gen.generating && (
                            <AiAnswerFeedback
                                query="Question generator"
                                response={gen.questions.map((q) => q.question_text).join('\n\n')}
                                source="question_generator"
                            />
                        )}

                        {!gen.generating && gen.questions.length === 0 && !gen.errorBanner && (
                            <GenerateEmptyState count={count} trackMeta={trackMeta} />
                        )}
                    </div>
                </main>
            </div>
        </>
    );
}