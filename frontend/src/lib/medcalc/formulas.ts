/**
 * Medical and study calculators: the formulas only (pure functions, no I/O, no imports).
 *
 * Every function implements a published formula or a standard definition; the source of each is listed with the
 * calculator in `registry.ts` and tested against worked examples in `tests/unit/medcalc.test.ts`. Inputs are plain
 * numbers in the units named in each signature; callers validate ranges (`registry.ts`). Educational use only: a
 * result is never a diagnosis or a treatment recommendation.
 */

export const round = (value: number, digits = 1): number => {
    const f = 10 ** digits;
    return Math.round(value * f) / f;
};

// ── Body size ────────────────────────────────────────────────────────────────

/** Body mass index (kg/m²) from weight in kg and height in cm. */
export function bmi(weightKg: number, heightCm: number): number {
    const m = heightCm / 100;
    return weightKg / (m * m);
}

/** WHO adult categories (kg/m²). */
export function bmiWhoCategory(value: number): string {
    if (value < 18.5) return 'Underweight';
    if (value < 25) return 'Normal weight';
    if (value < 30) return 'Overweight (pre-obese)';
    if (value < 35) return 'Obesity class I';
    if (value < 40) return 'Obesity class II';
    return 'Obesity class III';
}

/** Asian Indian consensus categories (Misra et al., 2009): normal 18.0–22.9, overweight 23.0–24.9, obesity ≥ 25. */
export function bmiIndianCategory(value: number): string {
    if (value < 18) return 'Underweight';
    if (value < 23) return 'Normal';
    if (value < 25) return 'Overweight';
    return 'Obese';
}

/** Body surface area (m²), Mosteller: √(height cm × weight kg / 3600). */
export function bsaMosteller(weightKg: number, heightCm: number): number {
    return Math.sqrt((heightCm * weightKg) / 3600);
}

/** Body surface area (m²), Du Bois: 0.007184 × W^0.425 × H^0.725. */
export function bsaDuBois(weightKg: number, heightCm: number): number {
    return 0.007184 * weightKg ** 0.425 * heightCm ** 0.725;
}

/** Ideal body weight (kg), Devine: 50 (male) / 45.5 (female) + 2.3 kg per inch over 5 feet. */
export function idealBodyWeightDevine(heightCm: number, sex: 'male' | 'female'): number {
    const inchesOver5ft = heightCm / 2.54 - 60;
    return (sex === 'male' ? 50 : 45.5) + 2.3 * inchesOver5ft;
}

/** Adjusted body weight (kg): IBW + 0.4 × (actual − IBW). */
export function adjustedBodyWeight(actualKg: number, idealKg: number, factor = 0.4): number {
    return idealKg + factor * (actualKg - idealKg);
}

// ── Pregnancy dating ─────────────────────────────────────────────────────────

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from `from` to `to` (calendar dates, time of day ignored). */
export function daysBetween(from: Date, to: Date): number {
    const a = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
    const b = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
    return Math.round((b - a) / DAY_MS);
}

export function addDays(date: Date, days: number): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) + days * DAY_MS);
}

/** Estimated due date by Naegele's rule: LMP + 280 days, shifted by (cycle length − 28) days. */
export function dueDateFromLmp(lmp: Date, cycleDays = 28): Date {
    return addDays(lmp, 280 + (cycleDays - 28));
}

/** Gestational age on `onDate` from the LMP (cycle-adjusted): whole weeks and days. */
export function gestationalAge(lmp: Date, onDate: Date, cycleDays = 28): { weeks: number; days: number; totalDays: number } {
    const totalDays = daysBetween(lmp, onDate) - (cycleDays - 28);
    return { weeks: Math.floor(totalDays / 7), days: ((totalDays % 7) + 7) % 7, totalDays };
}

/** Trimester for a gestational age in completed days (first ≤ 13+6, second 14+0 to 27+6, third ≥ 28+0). */
export function trimester(totalDays: number): 1 | 2 | 3 {
    if (totalDays < 14 * 7) return 1;
    if (totalDays < 28 * 7) return 2;
    return 3;
}

// ── Electrolytes and kidney ──────────────────────────────────────────────────

/** Albumin-corrected calcium (mg/dL), Payne: Ca + 0.8 × (4.0 − albumin g/dL). */
export function correctedCalciumMgDl(calciumMgDl: number, albuminGDl: number, normalAlbumin = 4.0): number {
    return calciumMgDl + 0.8 * (normalAlbumin - albuminGDl);
}

/** Albumin-corrected calcium (mmol/L): Ca + 0.02 × (40 − albumin g/L). */
export function correctedCalciumMmol(calciumMmol: number, albuminGL: number, normalAlbumin = 40): number {
    return calciumMmol + 0.02 * (normalAlbumin - albuminGL);
}

/** Anion gap (mEq/L): Na − (Cl + HCO₃), or Na + K − (Cl + HCO₃) when potassium is given. */
export function anionGap(na: number, cl: number, hco3: number, k?: number): number {
    return na + (k ?? 0) - (cl + hco3);
}

/** Albumin-corrected anion gap (Figge): AG + 2.5 × (4.0 − albumin g/dL). */
export function albuminCorrectedAnionGap(ag: number, albuminGDl: number): number {
    return ag + 2.5 * (4.0 - albuminGDl);
}

/** Calculated serum osmolality (mOsm/kg): 2 × Na + glucose/18 + BUN/2.8 (glucose and BUN in mg/dL). */
export function serumOsmolality(na: number, glucoseMgDl: number, bunMgDl: number): number {
    return 2 * na + glucoseMgDl / 18 + bunMgDl / 2.8;
}

/** Sodium corrected for hyperglycaemia: Na + factor × (glucose − 100) / 100; Katz 1.6, Hillier 2.4. */
export function correctedSodium(na: number, glucoseMgDl: number, factor: 1.6 | 2.4 = 1.6): number {
    return na + (factor * (glucoseMgDl - 100)) / 100;
}

/** Creatinine clearance (mL/min), Cockcroft–Gault: (140 − age) × weight / (72 × SCr) × 0.85 if female. */
export function creatinineClearance(ageYears: number, weightKg: number, scrMgDl: number, sex: 'male' | 'female'): number {
    const value = ((140 - ageYears) * weightKg) / (72 * scrMgDl);
    return sex === 'female' ? value * 0.85 : value;
}

/** eGFR (mL/min/1.73 m²), CKD-EPI 2021 creatinine equation without race (Inker et al., 2021). */
export function egfrCkdEpi2021(scrMgDl: number, ageYears: number, sex: 'male' | 'female'): number {
    const female = sex === 'female';
    const kappa = female ? 0.7 : 0.9;
    const alpha = female ? -0.241 : -0.302;
    const ratio = scrMgDl / kappa;
    return 142 * Math.min(ratio, 1) ** alpha * Math.max(ratio, 1) ** -1.2 * 0.9938 ** ageYears * (female ? 1.012 : 1);
}

/** KDIGO 2012 GFR category. */
export function gfrCategory(egfr: number): { stage: string; label: string } {
    if (egfr >= 90) return { stage: 'G1', label: 'Normal or high' };
    if (egfr >= 60) return { stage: 'G2', label: 'Mildly decreased' };
    if (egfr >= 45) return { stage: 'G3a', label: 'Mildly to moderately decreased' };
    if (egfr >= 30) return { stage: 'G3b', label: 'Moderately to severely decreased' };
    if (egfr >= 15) return { stage: 'G4', label: 'Severely decreased' };
    return { stage: 'G5', label: 'Kidney failure' };
}

// ── Liver ────────────────────────────────────────────────────────────────────

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/**
 * MELD and MELD-Na as used for US liver allocation from 2016 (UNOS/OPTN):
 * MELD(i) = 10 × (0.957 ln Cr + 0.378 ln bilirubin + 1.120 ln INR + 0.643), rounded; when MELD(i) > 11,
 * MELD-Na = MELD(i) + 1.32 (137 − Na) − 0.033 MELD(i) (137 − Na). Values below 1.0 count as 1.0, creatinine is
 * capped at 4.0 (4.0 after dialysis twice in the past week), sodium is bounded to 125–137, the score to 40.
 */
export function meldNa(creatinineMgDl: number, bilirubinMgDl: number, inr: number, sodium: number, dialysis = false) {
    const cr = dialysis ? 4 : clamp(creatinineMgDl, 1, 4);
    const bili = Math.max(1, bilirubinMgDl);
    const i = Math.max(1, inr);
    const na = clamp(sodium, 125, 137);
    const meld = Math.round(10 * (0.957 * Math.log(cr) + 0.378 * Math.log(bili) + 1.12 * Math.log(i) + 0.643));
    const withNa = meld > 11 ? meld + 1.32 * (137 - na) - 0.033 * meld * (137 - na) : meld;
    return { meld: Math.min(40, meld), meldNa: Math.min(40, Math.round(withNa)), creatinineUsed: cr, sodiumUsed: na };
}

/**
 * MELD 3.0 (Kim WR et al., Gastroenterology 2021): 1.33 (female) + 4.56 ln bili + 0.82 (137 − Na)
 * − 0.24 (137 − Na) ln bili + 9.09 ln INR + 11.14 ln Cr + 1.85 (3.5 − albumin) − 1.83 (3.5 − albumin) ln Cr + 6,
 * rounded. Bilirubin, INR and creatinine below 1.0 count as 1.0; creatinine is capped at 3.0 (3.0 on dialysis);
 * sodium is bounded to 125–137 and albumin to 1.5–3.5 g/dL; the score is capped at 40.
 */
export function meld3(creatinineMgDl: number, bilirubinMgDl: number, inr: number, sodium: number, albuminGDl: number,
    female: boolean, dialysis = false): number {
    const lnCr = Math.log(dialysis ? 3 : clamp(creatinineMgDl, 1, 3));
    const lnBili = Math.log(Math.max(1, bilirubinMgDl));
    const lnInr = Math.log(Math.max(1, inr));
    const na = 137 - clamp(sodium, 125, 137);
    const alb = 3.5 - clamp(albuminGDl, 1.5, 3.5);
    const value = (female ? 1.33 : 0) + 4.56 * lnBili + 0.82 * na - 0.24 * na * lnBili + 9.09 * lnInr
        + 11.14 * lnCr + 1.85 * alb - 1.83 * alb * lnCr + 6;
    return Math.min(40, Math.round(value));
}

// ── Units ────────────────────────────────────────────────────────────────────

/**
 * Conventional → SI factors (SI = conventional × factor), from each analyte's molar mass: glucose 180.16,
 * creatinine 113.12, urea 60.06, urea nitrogen 28.01 (as urea), cholesterol 386.65, triglycerides 885.7 (as
 * triolein), calcium 40.08, magnesium 24.31, phosphorus 30.97, bilirubin 584.66, uric acid 168.11 g/mol.
 */
export const LAB_UNITS = [
    { id: 'glucose', label: 'Glucose', conventional: 'mg/dL', si: 'mmol/L', factor: 0.0555 },
    { id: 'creatinine', label: 'Creatinine', conventional: 'mg/dL', si: 'µmol/L', factor: 88.4 },
    { id: 'urea', label: 'Urea', conventional: 'mg/dL', si: 'mmol/L', factor: 0.1665 },
    { id: 'bun', label: 'Blood urea nitrogen (BUN)', conventional: 'mg/dL', si: 'mmol/L urea', factor: 0.357 },
    { id: 'cholesterol', label: 'Cholesterol (total, LDL or HDL)', conventional: 'mg/dL', si: 'mmol/L', factor: 0.02586 },
    { id: 'triglycerides', label: 'Triglycerides', conventional: 'mg/dL', si: 'mmol/L', factor: 0.01129 },
    { id: 'calcium', label: 'Calcium', conventional: 'mg/dL', si: 'mmol/L', factor: 0.2495 },
    { id: 'magnesium', label: 'Magnesium', conventional: 'mg/dL', si: 'mmol/L', factor: 0.4114 },
    { id: 'phosphate', label: 'Phosphate (as phosphorus)', conventional: 'mg/dL', si: 'mmol/L', factor: 0.3229 },
    { id: 'bilirubin', label: 'Bilirubin', conventional: 'mg/dL', si: 'µmol/L', factor: 17.1 },
    { id: 'uric', label: 'Uric acid', conventional: 'mg/dL', si: 'µmol/L', factor: 59.48 },
    { id: 'albumin', label: 'Albumin or total protein', conventional: 'g/dL', si: 'g/L', factor: 10 },
    { id: 'haemoglobin', label: 'Haemoglobin', conventional: 'g/dL', si: 'g/L', factor: 10 },
] as const;

export type LabUnitId = (typeof LAB_UNITS)[number]['id'];

/** A lab value in the other unit system. */
export function convertLab(id: LabUnitId, value: number, direction: 'toSi' | 'toConventional'): number {
    const unit = LAB_UNITS.find((u) => u.id === id);
    if (!unit) return NaN;
    return direction === 'toSi' ? value * unit.factor : value / unit.factor;
}

/** Urea (mg/dL) to urea nitrogen, BUN (mg/dL): × 28.01 / 60.06. */
export const ureaToBun = (ureaMgDl: number): number => (ureaMgDl * 28.01) / 60.06;

/** HbA1c: IFCC (mmol/mol) = (NGSP % − 2.15) × 10.929 (the IFCC–NGSP master equation). */
export const hba1cToIfcc = (ngspPercent: number): number => (ngspPercent - 2.15) * 10.929;
export const hba1cToNgsp = (ifccMmolMol: number): number => ifccMmolMol / 10.929 + 2.15;

export const celsiusToFahrenheit = (c: number): number => (c * 9) / 5 + 32;
export const fahrenheitToCelsius = (f: number): number => ((f - 32) * 5) / 9;

// ── Growth ───────────────────────────────────────────────────────────────────

/**
 * Mid-parental (target) height by Tanner's method: (father + mother ± 13) / 2 cm, +13 for a boy and −13 for a
 * girl, with a target range of about ± 8.5 cm.
 */
export function midParentalHeight(fatherCm: number, motherCm: number, sex: 'male' | 'female') {
    const target = (fatherCm + motherCm + (sex === 'male' ? 13 : -13)) / 2;
    return { target, low: target - 8.5, high: target + 8.5 };
}

// ── Cardiovascular ───────────────────────────────────────────────────────────

/** Mean arterial pressure (mmHg): DBP + (SBP − DBP) / 3. */
export function meanArterialPressure(sbp: number, dbp: number): number {
    return dbp + (sbp - dbp) / 3;
}

export function pulsePressure(sbp: number, dbp: number): number {
    return sbp - dbp;
}

/** Corrected QT interval (ms) by four formulas, from QT (ms) and heart rate (beats/min). */
export function qtc(qtMs: number, heartRate: number): { bazett: number; fridericia: number; framingham: number; hodges: number; rrSeconds: number } {
    const rr = 60 / heartRate;
    return {
        rrSeconds: rr,
        bazett: qtMs / Math.sqrt(rr),
        fridericia: qtMs / Math.cbrt(rr),
        framingham: qtMs + 154 * (1 - rr),
        hodges: qtMs + 1.75 * (heartRate - 60),
    };
}

// ── Point scores (sum of the points of the items present) ───────────────────

export const sumPoints = (points: number[]): number => points.reduce((total, p) => total + p, 0);

/** Glasgow Coma Scale total: eye 1–4 + verbal 1–5 + motor 1–6. */
export function gcsTotal(eye: number, verbal: number, motor: number): number {
    return eye + verbal + motor;
}

export function gcsSeverity(total: number): string {
    if (total >= 13) return 'Mild (13–15)';
    if (total >= 9) return 'Moderate (9–12)';
    return 'Severe (3–8)';
}

// ── Biostatistics ────────────────────────────────────────────────────────────

/** Diagnostic accuracy from a 2×2 table: a true positives, b false positives, c false negatives, d true negatives. */
export function diagnosticTest(a: number, b: number, c: number, d: number) {
    const n = a + b + c + d;
    const sensitivity = a / (a + c);
    const specificity = d / (b + d);
    return {
        n,
        sensitivity,
        specificity,
        ppv: a / (a + b),
        npv: d / (c + d),
        lrPositive: sensitivity / (1 - specificity),
        lrNegative: (1 - sensitivity) / specificity,
        accuracy: (a + d) / n,
        prevalence: (a + c) / n,
        youden: sensitivity + specificity - 1,
    };
}

/** Comparing two groups: events / totals in group 1 (exposed or treated) and group 2 (unexposed or control). */
export function riskMeasures(events1: number, total1: number, events2: number, total2: number) {
    const a = events1, b = total1 - events1, c = events2, d = total2 - events2;
    const risk1 = a / total1;
    const risk2 = c / total2;
    const rr = risk1 / risk2;
    const or = (a * d) / (b * c);
    const z = 1.96;
    const seLogRr = Math.sqrt(1 / a - 1 / total1 + 1 / c - 1 / total2);
    const seLogOr = Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d);
    const finite = (x: number) => Number.isFinite(x) && x > 0;
    const difference = risk1 - risk2;
    return {
        risk1, risk2, rr, or,
        rrCi: finite(rr) && Number.isFinite(seLogRr) ? [Math.exp(Math.log(rr) - z * seLogRr), Math.exp(Math.log(rr) + z * seLogRr)] : null,
        orCi: finite(or) && Number.isFinite(seLogOr) ? [Math.exp(Math.log(or) - z * seLogOr), Math.exp(Math.log(or) + z * seLogOr)] : null,
        riskDifference: difference,
        relativeChange: risk2 === 0 ? NaN : difference / risk2,
        // group 1 has fewer events: NNT = 1 / (risk2 − risk1); more events: NNH = 1 / (risk1 − risk2)
        nnt: difference < 0 ? 1 / -difference : null,
        nnh: difference > 0 ? 1 / difference : null,
    };
}

/** Descriptive statistics of a sample; SD and SE use n − 1; the 95% CI of the mean uses Student's t. */
export function describe(values: number[]) {
    const n = values.length;
    const sorted = [...values].sort((x, y) => x - y);
    const mean = values.reduce((s, v) => s + v, 0) / n;
    const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
    const counts = new Map<number, number>();
    for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
    const top = Math.max(...counts.values());
    const mode = top > 1 ? [...counts.entries()].filter(([, k]) => k === top).map(([v]) => v).sort((x, y) => x - y) : [];
    const variance = n > 1 ? values.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1) : NaN;
    const sd = Math.sqrt(variance);
    const se = sd / Math.sqrt(n);
    const t = tCritical95(n - 1);
    return { n, mean, median, mode, min: sorted[0], max: sorted[n - 1], range: sorted[n - 1] - sorted[0], variance, sd, se, t,
             ci: [mean - t * se, mean + t * se] as [number, number] };
}

const T95 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131,
             2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042];

/** Two-tailed 5% critical value of Student's t for `df` degrees of freedom (table to 30, then 40/60/120, then z). */
export function tCritical95(df: number): number {
    if (!(df >= 1)) return NaN;
    if (df <= 30) return T95[Math.floor(df) - 1];
    if (df <= 40) return 2.021;
    if (df <= 60) return 2.0;
    if (df <= 120) return 1.98;
    return 1.96;
}

/** z for a two-sided confidence level (90, 95 or 99 %). */
export function zFor(confidence: number): number {
    return confidence === 90 ? 1.645 : confidence === 99 ? 2.576 : 1.96;
}

/** Sample size to estimate a proportion: n = z² p (1 − p) / d², with an optional finite population correction. */
export function sampleSizeProportion(p: number, d: number, confidence = 95, population?: number): { n0: number; n: number } {
    const z = zFor(confidence);
    const n0 = (z * z * p * (1 - p)) / (d * d);
    const n = population && population > 0 ? n0 / (1 + (n0 - 1) / population) : n0;
    return { n0: Math.ceil(n0), n: Math.ceil(n) };
}

/** Sample size to estimate a mean: n = z² σ² / d². */
export function sampleSizeMean(sd: number, d: number, confidence = 95): number {
    const z = zFor(confidence);
    return Math.ceil((z * z * sd * sd) / (d * d));
}

/** Rate = numerator / denominator × multiplier (per 1,000, per 100,000, per cent). */
export function rate(numerator: number, denominator: number, multiplier: number): number {
    return (numerator / denominator) * multiplier;
}

// ── Study maths ──────────────────────────────────────────────────────────────

/** Score of an objective paper with negative marking: right × mark − wrong × mark × penalty fraction. */
export function negativeMarkingScore(right: number, wrong: number, markPerQuestion: number, penaltyFraction: number) {
    const score = right * markPerQuestion - wrong * markPerQuestion * penaltyFraction;
    const attempted = right + wrong;
    return { score, attempted, accuracy: attempted ? right / attempted : NaN, penalty: wrong * markPerQuestion * penaltyFraction };
}

/** Spaced-revision dates after a first study date (default gaps 1, 3, 7, 14 and 30 days). */
export function revisionDates(start: Date, gaps: number[] = [1, 3, 7, 14, 30]): Date[] {
    return gaps.map((g) => addDays(start, g));
}
