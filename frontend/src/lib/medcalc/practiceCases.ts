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
    'chi-square-test-calculator': (r) => { const n1 = int(r, 80, 240); const n2 = int(r, 80, 240);
        const a = int(r, Math.ceil(n1 * 0.2), Math.floor(n1 * 0.5)); const c = int(r, Math.ceil(n2 * 0.1), Math.floor(n2 * 0.4));
        return { values: { a: String(a), b: String(n1 - a), c: String(c), d: String(n2 - c) },
            prompt: `In a study, ${a} of ${n1} exposed people and ${c} of ${n2} unexposed people developed the disease. Without Yates' correction, what is the chi-square statistic?` }; },
    'confidence-interval-proportion-calculator': (r) => { const n = pick(r, [100, 150, 200, 250, 300, 400]); const x = int(r, Math.ceil(n * 0.1), Math.floor(n * 0.8));
        return { values: { x: String(x), n: String(n), confidence: '95' }, unit: '%',
            prompt: `In a survey of ${n} people, ${x} had the condition. Using the normal approximation (Wald, z = 1.96), what is the lower limit of the 95% confidence interval for the prevalence?`,
            answerFrom: (res) => res.items?.find((i) => i.label === '95% CI (Wald)')?.value ?? '' }; },
    'z-score-percentile-calculator': (r) => { const mean = pick(r, [100, 110, 120, 130]); const sd = pick(r, [8, 10, 12, 15]); const x = mean + int(r, -25, 30);
        return { values: { x: String(x), mean: String(mean), sd: String(sd) },
            prompt: `Systolic blood pressure in a population is normally distributed with a mean of ${mean} mmHg and a standard deviation of ${sd} mmHg. What is the z-score of a reading of ${x} mmHg?` }; },
    'post-test-probability-calculator': (r) => { const pre = pick(r, [5, 10, 15, 20, 25, 30, 40, 50]); const lr = pick(r, [2, 3, 4, 5, 8, 10]);
        return { values: { pretest: String(pre), mode: 'lr', lr: String(lr), sens: '', spec: '', result: 'positive' }, unit: '%',
            prompt: `The pre-test probability of a disease is ${pre}%, and a positive result of a test has a likelihood ratio of ${lr}. What is the post-test probability?` }; },
    'mentzer-index-calculator': (r) => { const mcv = int(r, 55, 82); const rbc = dec(r, 3.6, 6.4, 0.1);
        return { values: { mcv: String(mcv), rbc: s(rbc) },
            prompt: `A patient with a microcytic anaemia has an MCV of ${mcv} fL and a red cell count of ${s(rbc)} × 10¹²/L. What is the Mentzer index?` }; },
    'ldl-cholesterol-friedewald-calculator': (r) => { const hdl = int(r, 30, 70); const tg = int(r, 60, 350); const tc = int(r, 60, 190) + hdl + Math.round(tg / 5);
        return { values: { unit: 'mgdl', tc: String(tc), hdl: String(hdl), tg: String(tg) }, unit: 'mg/dL',
            prompt: `A fasting lipid profile shows total cholesterol ${tc}, HDL ${hdl} and triglycerides ${tg} mg/dL. What is the LDL cholesterol by the Friedewald formula?` }; },
    'transferrin-saturation-calculator': (r) => { const iron = int(r, 20, 220); const tibc = int(r, 240, 480);
        return { values: { iron: String(iron), tibc: String(tibc) }, unit: '%',
            prompt: `Serum iron is ${iron} µg/dL and the total iron-binding capacity ${tibc} µg/dL. What is the transferrin saturation?` }; },
    'pack-years-calculator': (r) => { const perDay = pick(r, [5, 10, 15, 20, 30, 40]); const years = int(r, 5, 40);
        return { values: { perDay: String(perDay), years: String(years) },
            prompt: `A patient has smoked ${perDay} cigarettes a day for ${years} years. How many pack-years is that?` }; },
    'ankle-brachial-index-calculator': (r) => { const brachial = int(r, 110, 170); const ankle = int(r, Math.round(brachial * 0.3), Math.round(brachial * 1.3));
        return { values: { ankle: String(ankle), brachial: String(brachial) },
            prompt: `The higher ankle systolic pressure of one leg is ${ankle} mmHg and the higher of the two arm (brachial) systolic pressures ${brachial} mmHg. What is the ankle–brachial index of that leg?` }; },
    'saag-calculator': (r) => { const serum = dec(r, 2.2, 4.4, 0.1); const ascites = dec(r, 0.4, Math.min(3.2, serum - 0.2), 0.1);
        return { values: { serum: s(serum), ascites: s(ascites) }, unit: 'g/dL',
            prompt: `Serum albumin is ${s(serum)} g/dL and ascitic fluid albumin ${s(ascites)} g/dL, measured the same day. What is the serum–ascites albumin gradient?` }; },
    'corrected-sodium-calculator': (r) => { const na = int(r, 118, 140); const glucose = int(r, 250, 1000);
        return { values: { na: String(na), glucose: String(glucose) }, unit: 'mEq/L',
            prompt: `Measured sodium is ${na} mEq/L with a blood glucose of ${glucose} mg/dL. What is the corrected sodium (Katz: add 1.6 for every 100 mg/dL of glucose above 100)?` }; },
    'pf-ratio-calculator': (r) => { const fio2 = pick(r, [30, 40, 50, 60, 70, 80, 100]); const pao2 = int(r, 50, 120);
        return { values: { pao2: String(pao2), fio2: String(fio2), peep: true }, unit: 'mmHg',
            prompt: `A ventilated patient on PEEP has a PaO₂ of ${pao2} mmHg on an FiO₂ of ${fio2}%. What is the P/F ratio?` }; },
    'qtc-calculator': (r) => { const qt = int(r, 30, 48) * 10; const hr = pick(r, [50, 60, 72, 75, 80, 90, 100, 120]);
        return { values: { qt: String(qt), hr: String(hr) }, unit: 'ms',
            prompt: `The QT interval is ${qt} ms at a heart rate of ${hr}/min. What is the QTc by Bazett's formula?` }; },
    'ecg-heart-rate-calculator': (r) => pick(r, [
        (rr: Rng): PracticeCase => { const n = pick(rr, [2, 3, 4, 5, 6]);
            return { values: { method: 'large', value: String(n), speed: '25' }, unit: 'beats/min',
                prompt: `On a regular rhythm recorded at 25 mm/s, there are ${n} large squares between consecutive R waves. What is the heart rate?` }; },
        (rr: Rng): PracticeCase => { const n = int(rr, 12, 40);
            return { values: { method: 'small', value: String(n), speed: '25' }, unit: 'beats/min',
                prompt: `On a regular rhythm recorded at 25 mm/s, there are ${n} small squares between consecutive R waves. What is the heart rate?` }; },
    ])(r),
    'reticulocyte-production-index-calculator': (r) => { const retic = dec(r, 1, 12, 0.5); const hct = int(r, 16, 40);
        return { values: { retic: s(retic), hct: String(hct), normalHct: '45' },
            prompt: `A patient's reticulocyte count is ${s(retic)}% with a haematocrit of ${hct}% (normal 45%). Using the usual maturation-time correction, what is the reticulocyte production index?` }; },
    'delta-ratio-calculator': (r) => { const na = int(r, 132, 146); const hco3 = int(r, 6, 20); const ag = int(r, 18, 32);
        return { values: { na: String(na), cl: String(na - hco3 - ag), hco3: String(hco3), alb: '', normal: '12' },
            prompt: `In a high anion gap metabolic acidosis, Na⁺ is ${na}, Cl⁻ ${na - hco3 - ag} and HCO₃⁻ ${hco3} mEq/L. Taking a normal anion gap of 12 and a normal HCO₃⁻ of 24 mEq/L, what is the delta ratio?` }; },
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

/**
 * Whether an answer is close enough: within 2% of the correct value, or 0.05 for small values (plus a hair for
 * floating point, so 1.75 against a displayed 1.8 is accepted, not lost to 1.8 - 1.75 = 0.050000000000000044).
 */
export function isCloseEnough(answer: number, correct: number): boolean {
    if (!Number.isFinite(answer) || !Number.isFinite(correct)) return false;
    return Math.abs(answer - correct) <= Math.max(Math.abs(correct) * 0.02, 0.05) + 1e-9;
}
