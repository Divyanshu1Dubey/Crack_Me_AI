'use client';

import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getCalculator, runCalculator } from '@/lib/medcalc/registry';
import type { CalculatorDef, InputDef, Level, Values } from '@/lib/medcalc/types';
import PomodoroTimer from './PomodoroTimer';

function initialValues(def: CalculatorDef | undefined): Values {
    const values: Values = {};
    for (const input of def?.inputs ?? []) {
        const preset = def?.defaults[input.id];
        if (preset !== undefined) values[input.id] = preset;
        else if (input.kind === 'toggle') values[input.id] = false;
        else if (input.kind === 'select') values[input.id] = input.options[0]?.value ?? '';
        else values[input.id] = '';
    }
    return values;
}

const LEVEL_STYLES: Record<Level, string> = {
    normal: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    info: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    caution: 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300',
    high: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
};

const fieldClass = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40';

function Field({ input, value, onChange }: { input: InputDef; value: string | boolean; onChange: (v: string | boolean) => void }) {
    const id = `calc-${input.id}`;
    const help = input.help ? <p className="mt-1 text-xs text-muted-foreground">{input.help}</p> : null;
    if (input.kind === 'toggle') {
        return (
            <label htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-background px-3 py-2.5 text-sm hover:bg-muted/40">
                <input id={id} type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={value === true}
                       onChange={(e) => onChange(e.target.checked)} />
                <span className="flex-1">
                    {input.label}
                    {help}
                </span>
                {/* points: 0 marks a yes/no condition that is not a score item (no badge) */}
                {input.points !== 0 && (
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
                        {(input.points ?? 1) > 0 ? '+' : ''}{input.points ?? 1}
                    </span>
                )}
            </label>
        );
    }
    return (
        <div>
            <label htmlFor={id} className="mb-1 block text-sm font-medium text-foreground">
                {input.label}
                {'unit' in input && input.unit ? <span className="font-normal text-muted-foreground"> ({input.unit})</span> : null}
                {'optional' in input && input.optional ? <span className="font-normal text-muted-foreground"> · optional</span> : null}
            </label>
            {input.kind === 'select' ? (
                <select id={id} className={fieldClass} value={String(value)} onChange={(e) => onChange(e.target.value)}>
                    {input.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            ) : input.kind === 'numbers' ? (
                <textarea id={id} rows={4} className={fieldClass} value={String(value)} onChange={(e) => onChange(e.target.value)} />
            ) : (
                <input id={id} className={fieldClass} value={String(value)} onChange={(e) => onChange(e.target.value)}
                       type={input.kind === 'date' ? 'date' : 'number'}
                       inputMode={input.kind === 'number' ? 'decimal' : undefined}
                       min={input.kind === 'number' ? input.min : undefined}
                       max={input.kind === 'number' ? input.max : undefined}
                       step={input.kind === 'number' ? input.step ?? 'any' : undefined} />
            )}
            {help}
        </div>
    );
}

/** The interactive part of a /tools/<slug> page: inputs from the registry, a live result, the worked steps. */
export default function CalculatorWidget({ slug }: { slug: string }) {
    const def = getCalculator(slug);
    const [values, setValues] = useState<Values>(() => initialValues(def));
    const result = useMemo(() => (def ? runCalculator(def, values) : null), [def, values]);

    if (!def) return null;
    if (def.widget === 'pomodoro') return <PomodoroTimer />;

    const setValue = (id: string) => (v: string | boolean) => setValues((prev) => ({ ...prev, [id]: v }));
    const toggles = def.inputs.filter((i) => i.kind === 'toggle');
    const others = def.inputs.filter((i) => i.kind !== 'toggle');

    return (
        <div className="grid gap-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6 lg:grid-cols-2">
            <form className="space-y-4" onSubmit={(e) => e.preventDefault()} aria-label={`${def.title} inputs`}>
                {others.map((input) => (
                    <Field key={input.id} input={input} value={values[input.id] ?? ''} onChange={setValue(input.id)} />
                ))}
                {toggles.length > 0 && (
                    <fieldset className="space-y-2">
                        <legend className="mb-1 text-sm font-medium text-foreground">Tick everything that applies</legend>
                        {toggles.map((input) => (
                            <Field key={input.id} input={input} value={values[input.id] ?? false} onChange={setValue(input.id)} />
                        ))}
                    </fieldset>
                )}
                <button type="button" onClick={() => setValues(initialValues(def))}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset
                </button>
            </form>

            <section aria-live="polite" aria-label="Result" className="rounded-xl border border-border bg-background p-5">
                {!result ? (
                    <p className="text-sm text-muted-foreground">Enter the values to see the result.</p>
                ) : 'error' in result ? (
                    <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">{result.error}</p>
                ) : (
                    <div className="space-y-4">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{result.primary.label}</p>
                            <p className="mt-1 text-4xl font-black tabular-nums text-foreground">
                                {result.primary.value}
                                {result.primary.unit ? <span className="ml-2 text-base font-semibold text-muted-foreground">{result.primary.unit}</span> : null}
                            </p>
                        </div>
                        {result.interpretation && (
                            <p className={`rounded-lg border px-3 py-2 text-sm font-medium ${LEVEL_STYLES[result.interpretation.level]}`}>{result.interpretation.text}</p>
                        )}
                        {result.items && result.items.length > 0 && (
                            <dl className="divide-y divide-border text-sm">
                                {result.items.map((item) => (
                                    <div key={item.label} className="flex justify-between gap-4 py-1.5">
                                        <dt className="text-muted-foreground">{item.label}</dt>
                                        <dd className="text-right font-semibold tabular-nums text-foreground">{item.value}</dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                        {result.table && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead><tr className="border-b border-border">{result.table.head.map((h) => <th key={h} className="py-1.5 pr-3 font-semibold">{h}</th>)}</tr></thead>
                                    <tbody>{result.table.rows.map((row, i) => (
                                        <tr key={i} className="border-b border-border/60">{row.map((cell, j) => <td key={j} className="py-1.5 pr-3 tabular-nums">{cell}</td>)}</tr>
                                    ))}</tbody>
                                </table>
                            </div>
                        )}
                        {result.steps && result.steps.length > 0 && (
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">How it was calculated</p>
                                <ul className="mt-1 space-y-1 font-mono text-xs text-foreground/90">
                                    {result.steps.map((s) => <li key={s}>{s}</li>)}
                                </ul>
                            </div>
                        )}
                        {result.notes && result.notes.length > 0 && (
                            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                                {result.notes.map((n) => <li key={n}>{n}</li>)}
                            </ul>
                        )}
                    </div>
                )}
            </section>
        </div>
    );
}
