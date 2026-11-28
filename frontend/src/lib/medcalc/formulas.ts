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

/** Gestational age in completed days from the crown–rump length (mm), Robinson and Fleming (1975): 8.052 √CRL + 23.73. */
export function gestationalAgeFromCrl(crlMm: number): number {
    return Math.floor(8.052 * Math.sqrt(crlMm) + 23.73);
}

/**
 * ACOG Committee Opinion 700 (2017): in the first trimester the due date follows the ultrasound when it differs from
 * the LMP dating by more than 5 days before 9+0 weeks, or by more than 7 days from 9+0 to 13+6 weeks (by LMP).
 * `null` from 14+0 weeks by LMP, where these limits no longer apply.
 */
export function acogRedate(lmpDays: number, ultrasoundDays: number): { redate: boolean; limit: number; difference: number } | null {
    const difference = ultrasoundDays - lmpDays;
    if (lmpDays >= 14 * 7) return null;
    const limit = lmpDays < 9 * 7 ? 5 : 7;
    return { redate: Math.abs(difference) > limit, limit, difference };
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

/**
 * Fractional excretion (%) of a solute X (sodium for FENa, urea for FEUrea):
 * (urine X × plasma creatinine) ÷ (plasma X × urine creatinine) × 100. Each pair (X, creatinine) needs one unit.
 */
export function fractionalExcretion(urineX: number, plasmaX: number, urineCr: number, plasmaCr: number): number {
    return ((urineX * plasmaCr) / (plasmaX * urineCr)) * 100;
}

/**
 * Light's criteria (Light et al., 1972): the effusion is an exudate if any one holds: pleural/serum protein > 0.5,
 * pleural/serum LDH > 0.6, or pleural LDH > two-thirds of the upper limit of normal serum LDH.
 */
export function lightsCriteria(pleuralProtein: number, serumProtein: number, pleuralLdh: number, serumLdh: number, ldhUpperLimit: number) {
    const proteinRatio = pleuralProtein / serumProtein;
    const ldhRatio = pleuralLdh / serumLdh;
    const ldhOfUpperLimit = pleuralLdh / ldhUpperLimit;
    const met = [
        proteinRatio > 0.5 ? 'protein ratio above 0.5' : '',
        ldhRatio > 0.6 ? 'LDH ratio above 0.6' : '',
        ldhOfUpperLimit > 2 / 3 ? 'pleural LDH above two-thirds of the upper limit of normal' : '',
    ].filter(Boolean);
    return { proteinRatio, ldhRatio, ldhOfUpperLimit, met, exudate: met.length > 0 };
}

/** Serum–ascites albumin gradient (g/dL): serum albumin − ascitic albumin, same day (Runyon et al., 1992). */
export function saag(serumAlbumin: number, asciticAlbumin: number): number {
    return serumAlbumin - asciticAlbumin;
}

/** Mentzer index (Mentzer, 1973): MCV (fL) ÷ red cell count (millions/µL). */
export function mentzerIndex(mcvFl: number, rbcMillions: number): number {
    return mcvFl / rbcMillions;
}

/** Friedewald LDL cholesterol: total − HDL − triglycerides ÷ 5 (mg/dL) or ÷ 2.2 (mmol/L). */
export function friedewaldLdl(total: number, hdl: number, triglycerides: number, unit: 'mgdl' | 'mmol' = 'mgdl'): number {
    return total - hdl - triglycerides / (unit === 'mmol' ? 2.2 : 5);
}

/** Transferrin saturation (%): serum iron ÷ total iron-binding capacity × 100 (both in the same unit). */
export function transferrinSaturation(serumIron: number, tibc: number): number {
    return (serumIron / tibc) * 100;
}

// ── Blood gases and respiratory ──────────────────────────────────────────────

/** Winter's formula (Albert, Dell and Winters, 1967): expected PaCO₂ in metabolic acidosis = 1.5 × HCO₃⁻ + 8 ± 2 mmHg. */
export function wintersExpectedPaco2(hco3: number): { expected: number; low: number; high: number } {
    const expected = 1.5 * hco3 + 8;
    return { expected, low: expected - 2, high: expected + 2 };
}

/** A measured PaCO₂ against Winter's range: appropriate compensation, or a coexisting respiratory disorder. */
export function wintersVerdict(paco2: number, hco3: number): 'appropriate' | 'respiratory-acidosis' | 'respiratory-alkalosis' {
    const { low, high } = wintersExpectedPaco2(hco3);
    if (paco2 > high) return 'respiratory-acidosis';
    if (paco2 < low) return 'respiratory-alkalosis';
    return 'appropriate';
}

/** Delta ratio (Δ anion gap ÷ Δ HCO₃⁻): (anion gap − normal gap) ÷ (normal HCO₃⁻ − HCO₃⁻); normal gap 12, HCO₃⁻ 24. */
export function deltaRatio(anionGapValue: number, hco3: number, normalGap = 12, normalHco3 = 24): number {
    return (anionGapValue - normalGap) / (normalHco3 - hco3);
}

/**
 * The usual reading of the delta ratio in a high anion gap acidosis (Rastegar, 2007): below 1 a coexisting normal-gap
 * acidosis (below 0.4 mostly normal-gap), 1–2 an uncomplicated high-gap acidosis, above 2 a coexisting metabolic
 * alkalosis (or a pre-existing high bicarbonate).
 */
export function deltaRatioBand(ratio: number): 'normal-gap' | 'mixed' | 'high-gap' | 'with-alkalosis' {
    if (ratio < 0.4) return 'normal-gap';
    if (ratio < 1) return 'mixed';
    if (ratio <= 2) return 'high-gap';
    return 'with-alkalosis';
}

/** Alveolar PO₂ (mmHg), alveolar gas equation: FiO₂ × (Patm − PH₂O) − PaCO₂ ÷ R, PH₂O 47 mmHg at 37 °C, R 0.8. */
export function alveolarPo2(fio2: number, paco2: number, patm = 760, ph2o = 47, rq = 0.8): number {
    return fio2 * (patm - ph2o) - paco2 / rq;
}

/** Alveolar–arterial oxygen gradient (mmHg): PAO₂ − PaO₂. FiO₂ as a fraction (0.21–1). */
export function aaGradient(fio2: number, pao2: number, paco2: number, patm = 760): number {
    return alveolarPo2(fio2, paco2, patm) - pao2;
}

/** Room-air A–a gradient for age: Mellemgaard's (1966) mean 2.5 + 0.21 × age, and the bedside upper limit age ÷ 4 + 4. */
export function expectedAaGradient(ageYears: number): { mean: number; upper: number } {
    return { mean: 2.5 + 0.21 * ageYears, upper: ageYears / 4 + 4 };
}

/** PaO₂/FiO₂ ratio, FiO₂ as a fraction. */
export function pfRatio(pao2: number, fio2: number): number {
    return pao2 / fio2;
}

/** Oxygenation category of the Berlin ARDS definition (2012), on PEEP or CPAP ≥ 5 cmH₂O: ≤ 100, ≤ 200, ≤ 300. */
export function berlinCategory(pf: number): 'severe' | 'moderate' | 'mild' | null {
    if (pf <= 100) return 'severe';
    if (pf <= 200) return 'moderate';
    if (pf <= 300) return 'mild';
    return null;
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

// ── Blood ────────────────────────────────────────────────────────────────────

/**
 * Reticulocyte production index (Hillman and Finch): corrected count = reticulocyte % × haematocrit ÷ normal (45);
 * RPI = corrected ÷ maturation time, 1.0 day at a haematocrit of 40% or more, 1.5 at 30–39, 2.0 at 20–29, 2.5 below 20.
 */
export function reticulocyteIndex(reticPercent: number, hct: number, normalHct = 45) {
    const corrected = reticPercent * (hct / normalHct);
    const maturation = hct >= 40 ? 1 : hct >= 30 ? 1.5 : hct >= 20 ? 2 : 2.5;
    return { corrected, maturation, rpi: corrected / maturation };
}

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

/** Ankle–brachial index: the higher ankle systolic pressure of a leg ÷ the higher brachial systolic pressure. */
export function ankleBrachialIndex(ankleSystolic: number, brachialSystolic: number): number {
    return ankleSystolic / brachialSystolic;
}

/** ABI category of the 2016 AHA/ACC PAD guideline: ≤ 0.90 abnormal, 0.91–0.99 borderline, 1.00–1.40 normal, > 1.40 non-compressible. */
export function abiCategory(abi: number): 'abnormal' | 'borderline' | 'normal' | 'non-compressible' {
    if (abi > 1.4) return 'non-compressible';
    if (abi >= 1.0) return 'normal';
    if (abi > 0.9) return 'borderline';
    return 'abnormal';
}

/** Shock index (Allgöwer and Burri, 1967): heart rate ÷ systolic blood pressure. */
export function shockIndex(heartRate: number, systolic: number): number {
    return heartRate / systolic;
}

/**
 * NEWS2 (Royal College of Physicians, 2017): points for respiration rate, SpO₂ (scale 1, or scale 2 for a prescribed
 * 88–92% target), air or oxygen, systolic BP, pulse, consciousness and temperature.
 */
export function news2(v: { rr: number; spo2: number; onOxygen: boolean; scale2: boolean; sbp: number; pulse: number;
    alert: boolean; temp: number }) {
    const rr = v.rr <= 8 ? 3 : v.rr <= 11 ? 1 : v.rr <= 20 ? 0 : v.rr <= 24 ? 2 : 3;
    let spo2: number;
    if (!v.scale2) {
        spo2 = v.spo2 <= 91 ? 3 : v.spo2 <= 93 ? 2 : v.spo2 <= 95 ? 1 : 0;
    } else if (v.spo2 <= 83) spo2 = 3;
    else if (v.spo2 <= 85) spo2 = 2;
    else if (v.spo2 <= 87) spo2 = 1;
    else if (v.spo2 <= 92 || !v.onOxygen) spo2 = 0; // 88–92%, or ≥ 93% on air
    else spo2 = v.spo2 <= 94 ? 1 : v.spo2 <= 96 ? 2 : 3; // ≥ 93% on oxygen
    const air = v.onOxygen ? 2 : 0;
    const sbp = v.sbp <= 90 ? 3 : v.sbp <= 100 ? 2 : v.sbp <= 110 ? 1 : v.sbp <= 219 ? 0 : 3;
    const pulse = v.pulse <= 40 ? 3 : v.pulse <= 50 ? 1 : v.pulse <= 90 ? 0 : v.pulse <= 110 ? 1 : v.pulse <= 130 ? 2 : 3;
    const consciousness = v.alert ? 0 : 3;
    const temp = v.temp <= 35.0 ? 3 : v.temp <= 36.0 ? 1 : v.temp <= 38.0 ? 0 : v.temp <= 39.0 ? 1 : 2;
    const points = { rr, spo2, air, sbp, pulse, consciousness, temp };
    const total = rr + spo2 + air + sbp + pulse + consciousness + temp;
    const risk = total >= 7 ? 'high' : total >= 5 ? 'medium' : Object.values(points).some((p) => p === 3) ? 'low-medium' : 'low';
    return { points, total, risk } as const;
}

/**
 * Heart rate (beats/min) from an ECG. Regular rhythm: one minute is 60 × speed mm of paper, so at 25 mm/s
 * 300 ÷ large (5 mm) squares or 1,500 ÷ small (1 mm) squares between R waves; any rhythm: QRS complexes counted in a
 * strip of `seconds` × 60 ÷ seconds.
 */
export function ecgHeartRate(method: 'large' | 'small' | 'count', value: number, paperSpeed = 25, seconds = 10): number {
    if (method === 'large') return (60 * paperSpeed) / 5 / value;
    if (method === 'small') return (60 * paperSpeed) / value;
    return (value * 60) / seconds;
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

/** Bayes' theorem with odds: post-test odds = pre-test odds × likelihood ratio (pre-test probability 0–1). */
export function postTestProbability(pretest: number, likelihoodRatio: number) {
    const preOdds = pretest / (1 - pretest);
    const postOdds = preOdds * likelihoodRatio;
    return { preOdds, postOdds, post: postOdds / (1 + postOdds) };
}

/**
 * Cohen's kappa for two observers rating a yes/no finding: a both yes, b observer 1 yes and observer 2 no,
 * c observer 1 no and observer 2 yes, d both no. κ = (pₒ − pₑ) ÷ (1 − pₑ).
 */
export function cohensKappa(a: number, b: number, c: number, d: number) {
    const n = a + b + c + d;
    const observed = (a + d) / n;
    const chance = ((a + b) * (a + c) + (c + d) * (b + d)) / (n * n);
    return { n, observed, chance, kappa: (observed - chance) / (1 - chance) };
}

/** Strength of agreement for a kappa (Landis and Koch, 1977). */
export function kappaStrength(kappa: number): string {
    if (kappa < 0) return 'Poor (less than chance)';
    if (kappa <= 0.2) return 'Slight';
    if (kappa <= 0.4) return 'Fair';
    if (kappa <= 0.6) return 'Moderate';
    if (kappa <= 0.8) return 'Substantial';
    return 'Almost perfect';
}

/** Error function (Abramowitz and Stegun 7.1.26; absolute error below 1.5 × 10⁻⁷). */
export function erf(x: number): number {
    const sign = x < 0 ? -1 : 1;
    const t = 1 / (1 + 0.3275911 * Math.abs(x));
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return sign * y;
}

/** Standard normal cumulative probability Φ(z). */
export const normalCdf = (z: number): number => 0.5 * (1 + erf(z / Math.SQRT2));

/** z-score of a value and its percentile under a normal distribution. */
export function zScore(value: number, mean: number, sd: number) {
    const z = (value - mean) / sd;
    return { z, percentile: normalCdf(z) * 100 };
}

/**
 * Chi-square test of a 2×2 table (1 degree of freedom), without and with Yates' continuity correction, the smallest
 * expected count (below 5: use Fisher's exact test) and two-sided p-values.
 */
export function chiSquare2x2(a: number, b: number, c: number, d: number) {
    const n = a + b + c + d;
    const rows = [a + b, c + d];
    const cols = [a + c, b + d];
    const denominator = rows[0] * rows[1] * cols[0] * cols[1];
    const diff = Math.abs(a * d - b * c);
    const chi2 = (n * diff * diff) / denominator;
    const yatesDiff = Math.max(0, diff - n / 2);
    const chi2Yates = (n * yatesDiff * yatesDiff) / denominator;
    const p = (x: number) => 2 * (1 - normalCdf(Math.sqrt(x)));
    const minExpected = Math.min(...rows.flatMap((r) => cols.map((col) => (r * col) / n)));
    return { n, chi2, chi2Yates, p: p(chi2), pYates: p(chi2Yates), minExpected };
}

/** Wilson score interval for a proportion (Newcombe, 1998, method 3), with the simple Wald interval for comparison. */
export function proportionInterval(events: number, total: number, confidence = 95) {
    const z = zFor(confidence);
    const p = events / total;
    const z2n = (z * z) / total;
    const centre = (p + z2n / 2) / (1 + z2n);
    const half = (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) / (1 + z2n);
    const se = Math.sqrt((p * (1 - p)) / total);
    return { p, wilson: [centre - half, centre + half] as [number, number], wald: [p - z * se, p + z * se] as [number, number] };
}

/** Herd immunity threshold 1 − 1/R₀ (Fine, 1993), and the vaccination coverage needed with a vaccine of effectiveness E. */
export function herdImmunity(r0: number, effectiveness = 1) {
    const threshold = 1 - 1 / r0;
    return { threshold, coverage: threshold / effectiveness };
}

/**
 * Expected marks from answering a question you are unsure of: m × p − (penalty × m) × (1 − p) for a question worth m
 * marks; with a one-third penalty this is m(4p − 1)/3, positive only when p > 1/4.
 */
export function guessValue(pCorrect: number, marks: number, penaltyFraction = 1 / 3): number {
    return marks * pCorrect - marks * penaltyFraction * (1 - pCorrect);
}

/** Pack-years: (cigarettes a day ÷ 20) × years smoked. */
export const packYears = (cigarettesPerDay: number, years: number): number => (cigarettesPerDay / 20) * years;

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

// ── Respiratory support, renal acidification, energy, preterm age ────────────

/** ROX index (Roca et al., 2016): (SpO₂ in % ÷ FiO₂ as a fraction) ÷ respiratory rate; FiO₂ is entered in %. */
export function roxIndex(spo2Percent: number, fio2Percent: number, respiratoryRate: number): number {
    return spo2Percent / (fio2Percent / 100) / respiratoryRate;
}

/** Urine anion gap (Goldstein et al., 1986): urine Na⁺ + K⁺ − Cl⁻, all in mEq/L (= mmol/L). */
export const urineAnionGap = (na: number, k: number, cl: number): number => na + k - cl;

/** Resting energy expenditure in kcal/day (Mifflin et al., 1990): 10 W + 6.25 H − 5 A, + 5 for men or − 161 for women. */
export function mifflinStJeor(weightKg: number, heightCm: number, ageYears: number, sex: 'male' | 'female'): number {
    return 10 * weightKg + 6.25 * heightCm - 5 * ageYears + (sex === 'male' ? 5 : -161);
}

/**
 * Whole calendar months and the remaining days from `from` to a later `to` (UTC calendar dates). A day of the month
 * that the target month lacks (31 April) counts from that month's last day. `totalDays` is negative when `to` is earlier.
 */
export function calendarAge(from: Date, to: Date): { months: number; days: number; totalDays: number } {
    const totalDays = daysBetween(from, to);
    if (totalDays < 0) return { months: 0, days: 0, totalDays };
    const end = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
    const anchor = (m: number): Date => {
        const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + m, from.getUTCDate()));
        return d.getUTCDate() === from.getUTCDate() ? d : new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + m + 1, 0));
    };
    let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
    while (months > 0 && anchor(months).getTime() > end) months -= 1;
    return { months, days: daysBetween(anchor(months), to), totalDays };
}

/**
 * Age of a baby born preterm (AAP, Engle 2004): the corrected age is the chronological age minus the weeks born
 * before 40 weeks; it is counted from the term-equivalent date, birth + (280 days − gestational age at birth). The
 * postmenstrual age is the gestational age at birth plus the chronological age.
 */
export function correctedAge(birth: Date, gestationDaysAtBirth: number, on: Date) {
    const chronological = calendarAge(birth, on);
    const earlyDays = Math.max(0, 280 - gestationDaysAtBirth);
    const termEquivalent = addDays(birth, earlyDays);
    return {
        chronological,
        corrected: calendarAge(termEquivalent, on),
        earlyDays,
        termEquivalent,
        postmenstrualDays: gestationDaysAtBirth + chronological.totalDays,
    };
}
