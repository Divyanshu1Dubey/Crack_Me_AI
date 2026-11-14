'use client';

import { useState } from 'react';
import { CheckCircle2, Dumbbell, RefreshCw, XCircle } from 'lucide-react';
import { getCalculator, runCalculator } from '@/lib/medcalc/registry';
import { PRACTICE_CASES, isCloseEnough, parseAnswer, seededRng, withUnit, type PracticeCase } from '@/lib/medcalc/practiceCases';
import type { CalcResult } from '@/lib/medcalc/types';

interface Round {
    question: PracticeCase;
    result: CalcResult;
    correct: string;
}

function newRound(slug: string): Round | null {
    const def = getCalculator(slug);
    const make = PRACTICE_CASES[slug];
    if (!def || !make) return null;
    for (let attempt = 0; attempt < 20; attempt += 1) {
        const question = make(seededRng(Math.floor(Math.random() * 2 ** 31)));
        const computed = runCalculator(def, { ...def.defaults, ...question.values });
        if (!computed || 'error' in computed) continue;
        const correct = question.answerFrom ? question.answerFrom(computed) : computed.primary.value;
        if (Number.isFinite(parseAnswer(correct))) return { question, result: computed, correct };
    }
    return null;
}

/**
 * "Practise this calculation": a fresh exam-style numerical for this tool, checked against the tool's own tested
 * computation, with the worked steps. Starts on a click, so server and browser render the same page.
 */
export default function CalcPractice({ slug }: { slug: string }) {
    const [round, setRound] = useState<Round | null>(null);
    const [answer, setAnswer] = useState('');
    const [checked, setChecked] = useState<boolean | null>(null);
    const [score, setScore] = useState({ right: 0, tried: 0 });
    if (!PRACTICE_CASES[slug]) return null;

    const start = () => {
        setRound(newRound(slug));
        setAnswer('');
        setChecked(null);
    };
    const check = () => {
        if (!round) return;
        const ok = isCloseEnough(parseAnswer(answer), parseAnswer(round.correct));
        setChecked(ok);
        setScore((s) => ({ right: s.right + (ok ? 1 : 0), tried: s.tried + 1 }));
    };

    return (
        <section aria-labelledby="calc-practice-heading" className="rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5" data-calc-practice={slug}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="calc-practice-heading" className="flex items-center gap-2 text-base font-bold">
                    <Dumbbell className="h-4 w-4 text-primary" aria-hidden="true" /> Practise this calculation
                </h2>
                {score.tried > 0 && <span className="text-xs text-muted-foreground" role="status">{score.right} of {score.tried} right</span>}
            </div>
            {!round ? (
                <div className="mt-2 text-sm text-muted-foreground">
                    <p>Exam-style numericals with fresh numbers each time, checked by the same formula as the calculator above.</p>
                    <button type="button" onClick={start} className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                        Give me a question
                    </button>
                </div>
            ) : (
                <form className="mt-3 space-y-3 text-sm" onSubmit={(e) => { e.preventDefault(); if (checked === null) check(); }}>
                    <p className="text-foreground">{round.question.prompt}</p>
                    <label className="flex flex-wrap items-center gap-2">
                        <span className="sr-only">Your answer</span>
                        <input inputMode="decimal" autoComplete="off" value={answer} onChange={(e) => setAnswer(e.target.value)} disabled={checked !== null}
                               placeholder="Your answer" className="w-40 rounded-lg border border-border bg-background px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary/40" />
                        {round.question.unit && <span className="text-muted-foreground">{round.question.unit}</span>}
                    </label>
                    {checked === null ? (
                        <button type="submit" disabled={!answer.trim()} className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50">Check</button>
                    ) : (
                        <div role="status" className="space-y-2">
                            <p className={`flex items-center gap-1.5 font-semibold ${checked ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                                {checked ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <XCircle className="h-4 w-4" aria-hidden="true" />}
                                {checked ? 'Correct' : 'Not quite'}: {withUnit(round.correct, round.question.unit)}
                            </p>
                            {round.result.steps && round.result.steps.length > 0 && (
                                <ul className="space-y-1 rounded-lg bg-background/70 p-2 font-mono text-xs">
                                    {round.result.steps.map((step) => <li key={step}>{step}</li>)}
                                </ul>
                            )}
                            <button type="button" onClick={start} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 font-medium hover:bg-muted">
                                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Another question
                            </button>
                        </div>
                    )}
                </form>
            )}
        </section>
    );
}
