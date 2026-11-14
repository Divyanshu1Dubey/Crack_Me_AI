'use client';

import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

type Letter = 'A' | 'B' | 'C' | 'D';
const LETTERS: Letter[] = ['A', 'B', 'C', 'D'];

/**
 * The question of the day: the reader picks an option (or reveals the answer); then the official key is shown.
 * The answer is in the props but not on the page until the reader acts.
 */
export default function DailyQuestionCard({ question, options, answer, year }: {
    question: string;
    options: Record<Letter, string>;
    answer: Letter;
    year: number;
}) {
    const [picked, setPicked] = useState<Letter | null>(null);
    const [revealed, setRevealed] = useState(false);
    const done = revealed || picked !== null;

    return (
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6" data-daily-question={done ? 'answered' : 'open'}>
            <p className="whitespace-pre-line text-base font-medium leading-relaxed text-foreground">{question}</p>
            <ul className="mt-4 space-y-2" aria-label="Options">
                {LETTERS.map((letter) => {
                    const isAnswer = done && letter === answer;
                    const isWrongPick = done && picked === letter && letter !== answer;
                    return (
                        <li key={letter}>
                            <button type="button" disabled={done} onClick={() => setPicked(letter)} aria-pressed={picked === letter}
                                className={`flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${
                                    isAnswer ? 'border-emerald-500 bg-emerald-500/10' : isWrongPick ? 'border-rose-500 bg-rose-500/10'
                                        : 'border-border hover:bg-muted/50 disabled:hover:bg-transparent'}`}>
                                <span className="font-bold">{letter}.</span>
                                <span className="flex-1 whitespace-pre-line">{options[letter]}</span>
                                {isAnswer && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Correct answer" />}
                                {isWrongPick && <XCircle className="h-4 w-4 shrink-0 text-rose-600" aria-label="Your answer" />}
                            </button>
                        </li>
                    );
                })}
            </ul>
            {done ? (
                <p className="mt-4 text-sm" role="status">
                    {picked === null ? '' : picked === answer ? 'Correct. ' : 'Not this time. '}
                    <strong>Answer: {answer}</strong>, from UPSC&apos;s official answer key for CMS {year}.
                </p>
            ) : (
                <button type="button" onClick={() => setRevealed(true)} className="mt-4 text-sm font-medium text-primary hover:underline">
                    Show the answer
                </button>
            )}
        </div>
    );
}
