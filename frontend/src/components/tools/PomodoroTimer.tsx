'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';

type Mode = 'work' | 'short' | 'long';
const LABELS: Record<Mode, string> = { work: 'Focus', short: 'Short break', long: 'Long break' };

/**
 * A study timer: focus blocks with short breaks and a long break after every fourth block. It counts from an end
 * time (Date.now), so it stays correct when the browser throttles a background tab.
 */
export default function PomodoroTimer() {
    const [minutes, setMinutes] = useState<Record<Mode, number>>({ work: 25, short: 5, long: 15 });
    const [mode, setMode] = useState<Mode>('work');
    const [endsAt, setEndsAt] = useState<number | null>(null);
    const [left, setLeft] = useState(25 * 60);
    const [done, setDone] = useState(0);
    const titleRef = useRef<string | null>(null);

    useEffect(() => {
        titleRef.current = document.title;
        return () => { if (titleRef.current) document.title = titleRef.current; };
    }, []);

    useEffect(() => {
        if (endsAt === null) return;
        const tick = () => {
            const remaining = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
            setLeft(remaining);
            document.title = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')} · ${LABELS[mode]}`;
            if (remaining === 0) {
                setEndsAt(null);
                const finishedWork = mode === 'work';
                const nextDone = finishedWork ? done + 1 : done;
                if (finishedWork) setDone(nextDone);
                const next: Mode = finishedWork ? (nextDone % 4 === 0 ? 'long' : 'short') : 'work';
                setMode(next);
                setLeft(minutes[next] * 60);
                if (titleRef.current) document.title = titleRef.current;
            }
        };
        tick();
        const id = window.setInterval(tick, 500);
        return () => window.clearInterval(id);
    }, [endsAt, mode, done, minutes]);

    const running = endsAt !== null;
    const start = () => setEndsAt(Date.now() + left * 1000);
    const pause = () => setEndsAt(null);
    const switchTo = (next: Mode) => { setEndsAt(null); setMode(next); setLeft(minutes[next] * 60); };
    const setLength = (m: Mode, value: number) => {
        const v = Math.min(120, Math.max(1, Math.round(value) || 1));
        setMinutes((prev) => ({ ...prev, [m]: v }));
        if (m === mode && !running) setLeft(v * 60);
    };
    const mm = String(Math.floor(left / 60)).padStart(2, '0');
    const ss = String(left % 60).padStart(2, '0');

    return (
        <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
            <div className="flex justify-center gap-2" role="tablist" aria-label="Timer mode">
                {(Object.keys(LABELS) as Mode[]).map((m) => (
                    <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchTo(m)}
                            className={`rounded-full px-3 py-1 text-sm font-medium ${mode === m ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}>
                        {LABELS[m]}
                    </button>
                ))}
            </div>
            <p className="mt-6 text-7xl font-black tabular-nums tracking-tight" aria-live="polite">{mm}:{ss}</p>
            <p className="mt-2 text-sm text-muted-foreground">Focus blocks completed: {done}</p>
            <div className="mt-6 flex justify-center gap-3">
                {running ? (
                    <button type="button" onClick={pause} className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground"><Pause className="h-4 w-4" aria-hidden="true" /> Pause</button>
                ) : (
                    <button type="button" onClick={start} className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground"><Play className="h-4 w-4" aria-hidden="true" /> Start</button>
                )}
                <button type="button" onClick={() => switchTo(mode)} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm"><RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset</button>
                <button type="button" onClick={() => switchTo(mode === 'work' ? 'short' : 'work')} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm"><SkipForward className="h-4 w-4" aria-hidden="true" /> Skip</button>
            </div>
            <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3 text-left text-xs">
                {(Object.keys(LABELS) as Mode[]).map((m) => (
                    <label key={m} className="block">
                        <span className="text-muted-foreground">{LABELS[m]} (min)</span>
                        <input type="number" min={1} max={120} value={minutes[m]} onChange={(e) => setLength(m, Number(e.target.value))}
                               className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-sm" />
                    </label>
                ))}
            </div>
        </div>
    );
}
