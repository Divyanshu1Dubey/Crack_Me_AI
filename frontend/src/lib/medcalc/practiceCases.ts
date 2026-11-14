/**
 * "Practise this calculation" (components/tools/CalcPractice): exam-style numericals generated for a calculator,
 * answered by the reader and checked against the calculator's own tested computation (registry.runCalculator), so
 * the practice answer is always the answer the tool gives.
 *
 * The numbers are random but realistic; they are exercises, not patients. Tested in tests/unit/practice-cases.test.ts.
 */
import type { CalcResult, Values } from './types';

export type Rng = () => number;

export interface PracticeCase {
    values: Values;
    /** The question shown to the reader. */
    prompt: string;
    /** The unit of the answer, shown beside the input. */
    unit?: string;
    /** Where the answer is in the result (the primary value unless stated). */
    answerFrom?: (result: CalcResult) => string;
}

/** A small seeded generator (mulberry32), so a case can be reproduced in tests. */
export function seededRng(seed: number): Rng {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const dec = (r: Rng, lo: number, hi: number, step: number) => Math.round((lo + r() * (hi - lo)) / step) * step;
const pick = <T,>(r: Rng, list: T[]) => list[Math.floor(r() * list.length)];
const s = (x: number, digits = 1) => String(Number(x.toFixed(digits)));

const VITAL: ((r: Rng) => PracticeCase)[] = [
    (r) => { const den = int(r, 8, 60) * 100; const num = int(r, Math.ceil(den * 0.01), Math.floor(den * 0.06));
        return { values: { type: 'imr', num: String(num), den: String(den) }, unit: 'per 1,000 live births',
            prompt: `A district recorded ${num} deaths of infants under one year and ${den.toLocaleString('en-IN')} live births in a year. What is the infant mortality rate?` }; },
    (r) => { const den = int(r, 50, 400) * 1000; const num = int(r, Math.floor(den * 0.015), Math.floor(den * 0.03));
        return { values: { type: 'cbr', num: String(num), den: String(den) }, unit: 'per 1,000 population',
            prompt: `A town with a mid-year population of ${den.toLocaleString('en-IN')} had ${num.toLocaleString('en-IN')} live births in the year. What is the crude birth rate?` }; },
    (r) => { const den = int(r, 20, 200) * 1000; const num = int(r, 10, 60);
        return { values: { type: 'mmr', num: String(num), den: String(den) }, unit: 'per 100,000 live births',
            prompt: `There were ${num} maternal deaths and ${den.toLocaleString('en-IN')} live births in a state in one year. What is the maternal mortality ratio?` }; },
    (r) => { const den = int(r, 40, 400); const num = int(r, 1, Math.floor(den * 0.3));
        return { values: { type: 'cfr', num: String(num), den: String(den) }, unit: '%',
            prompt: `In an outbreak, ${den} cases were reported and ${num} of them died. What is the case fatality rate?` }; },
    (r) => { const den = int(r, 10, 60); const num = int(r, 1, Math.floor(den * 0.6));
        return { values: { type: 'sar', num: String(num), den: String(den) }, unit: '%',
            prompt: `A primary case of measles had ${den} susceptible contacts; ${num} of them developed measles within one incubation period. What is the secondary attack rate?` }; },
];

export const PRACTICE_CASES: Record<string, (r: Rng) => PracticeCase> = {
    'bmi-calculator': (r) => { const w = int(r, 42, 110); const h = int(r, 148, 192);
        return { values: { weight: String(w), height: String(h) }, unit: 'kg/m²', prompt: `An adult weighs ${w} kg and is ${h} cm tall. What is the BMI?` }; },
    'mean-arterial-pressure-calculator': (r) => { const sbp = int(r, 90, 190); const dbp = int(r, 50, Math.min(115, sbp - 25));
        return { values: { sbp: String(sbp), dbp: String(dbp) }, unit: 'mmHg', prompt: `The blood pressure is ${sbp}/${dbp} mmHg. What is the mean arterial pressure?` }; },
    'anion-gap-calculator': (r) => { const na = int(r, 128, 148); const cl = int(r, 90, 114); const hco3 = int(r, 6, 28);
        return { values: { na: String(na), cl: String(cl), hco3: String(hco3), k: '', alb: '' }, unit: 'mEq/L',
            prompt: `Na⁺ ${na}, Cl⁻ ${cl} and HCO₃⁻ ${hco3} mEq/L. What is the anion gap (without potassium)?` }; },
    'corrected-calcium-calculator': (r) => { const ca = dec(r, 6.5, 10.5, 0.1); const alb = dec(r, 1.6, 4.6, 0.1);
        return { values: { units: 'conv', ca: s(ca), alb: s(alb) }, unit: 'mg/dL',
            prompt: `Total serum calcium is ${s(ca)} mg/dL and albumin ${s(alb)} g/dL. What is the albumin-corrected calcium?` }; },
    'serum-osmolality-calculator': (r) => { const na = int(r, 125, 155); const glucose = int(r, 70, 650); const bun = int(r, 6, 90);
        return { values: { na: String(na), glucose: String(glucose), bun: String(bun), measured: '' }, unit: 'mOsm/kg',
            prompt: `Na⁺ ${na} mEq/L, glucose ${glucose} mg/dL and BUN ${bun} mg/dL. What is the calculated serum osmolality?` }; },
    'creatinine-clearance-calculator': (r) => { const age = int(r, 25, 85); const weight = int(r, 42, 100); const scr = dec(r, 0.6, 3.5, 0.1);
        const sex = pick(r, ['male', 'female']);
        return { values: { age: String(age), weight: String(weight), scr: s(scr), sex }, unit: 'mL/min',
            prompt: `A ${age}-year-old ${sex === 'male' ? 'man' : 'woman'} weighs ${weight} kg; serum creatinine is ${s(scr)} mg/dL. What is the Cockcroft–Gault creatinine clearance?` }; },
    'winters-formula-calculator': (r) => { const hco3 = int(r, 5, 20);
        return { values: { hco3: String(hco3), paco2: '' }, unit: 'mmHg',
            prompt: `A patient has a metabolic acidosis with HCO₃⁻ ${hco3} mEq/L. By Winter's formula, what PaCO₂ is expected (the centre of the range)?`,
            answerFrom: (res) => res.items?.find((i) => i.label === 'Centre of the range')?.value ?? '' }; },
    'a-a-gradient-calculator': (r) => { const pao2 = int(r, 45, 98); const paco2 = int(r, 28, 60);
        return { values: { fio2: '21', pao2: String(pao2), paco2: String(paco2), age: '', patm: '' }, unit: 'mmHg',
            prompt: `On room air at sea level, PaO₂ is ${pao2} mmHg and PaCO₂ ${paco2} mmHg. What is the A–a gradient (PH₂O 47 mmHg, R 0.8)?` }; },
    'fena-calculator': (r) => { const pna = int(r, 128, 146); const una = int(r, 5, 90); const pcr = dec(r, 1.2, 6, 0.1); const ucr = int(r, 20, 220);
        return { values: { pna: String(pna), una: String(una), pcr: s(pcr), ucr: String(ucr), purea: '', uurea: '', diuretic: false }, unit: '%',
            prompt: `Plasma Na⁺ ${pna} and urine Na⁺ ${una} mEq/L; plasma creatinine ${s(pcr)} and urine creatinine ${ucr} mg/dL. What is the FENa?` }; },
    'shock-index-calculator': (r) => { const hr = int(r, 60, 150); const sbp = int(r, 70, 160);
        return { values: { hr: String(hr), sbp: String(sbp) }, prompt: `Pulse ${hr}/min, systolic BP ${sbp} mmHg. What is the shock index?` }; },
    'sensitivity-specificity-calculator': (r) => { const a = int(r, 20, 180); const c = int(r, 2, 60); const b = int(r, 5, 120); const d = int(r, 100, 900);
        return { values: { a: String(a), b: String(b), c: String(c), d: String(d) }, unit: '%',
            prompt: `A screening test gave ${a} true positives, ${b} false positives, ${c} false negatives and ${d} true negatives. What is its sensitivity?` }; },
    'relative-risk-odds-ratio-calculator': (r) => { const n1 = int(r, 50, 500); const n2 = int(r, 50, 500); const e1 = int(r, 5, Math.floor(n1 * 0.5)); const e2 = int(r, 2, Math.floor(n2 * 0.4));
        return { values: { e1: String(e1), n1: String(n1), e2: String(e2), n2: String(n2) },
            prompt: `In a cohort, ${e1} of ${n1} exposed people and ${e2} of ${n2} unexposed people developed the disease. What is the relative risk?` }; },
    'herd-immunity-threshold-calculator': (r) => { const r0 = pick(r, [2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 18]);
        return { values: { r0: String(r0), ve: '' }, unit: '%', prompt: `A disease has an R₀ of ${r0}. What share of the population must be immune to reach herd immunity?` }; },
    'sample-size-calculator': (r) => { const p = pick(r, [10, 20, 25, 30, 40, 50]); const d = pick(r, [5, 10]);
        return { values: { mode: 'proportion', confidence: '95', p: String(p), sd: '', d: String(d), population: '' },
            prompt: `To estimate a prevalence expected to be about ${p}% with an absolute precision of ±${d} percentage points at 95% confidence (z = 1.96), what sample size is needed?` }; },
    'vital-statistics-calculator': (r) => pick(r, VITAL)(r),
};

/** The number in a result string such as "1,234.5", "12.5%" or "+0.23". */
export function parseAnswer(text: string): number {
    const cleaned = text.replace(/[,\s%+]/g, '').replace(/[–—−]/g, '-');
    const match = cleaned.match(/^-?\d*\.?\d+(e[-+]?\d+)?/i);
    return match ? Number(match[0]) : NaN;
}

/** The correct answer with its unit, unless the result text already carries it (e.g. "26 mmHg", "12.5%"). */
export function withUnit(answer: string, unit?: string): string {
    if (!unit || answer.includes('%') || answer.includes(unit)) return answer;
    return `${answer} ${unit}`;
}

/** Whether an answer is close enough: within 2% of the correct value, or 0.05 for small values. */
export function isCloseEnough(answer: number, correct: number): boolean {
    if (!Number.isFinite(answer) || !Number.isFinite(correct)) return false;
    return Math.abs(answer - correct) <= Math.max(Math.abs(correct) * 0.02, 0.05);
}
