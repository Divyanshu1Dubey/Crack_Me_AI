/**
 * Medical and study calculators (src/lib/medcalc): every formula against a worked example computed by hand from the
 * published equation, plus the registry contract (sources, limitations, FAQs, valid links) that the /tools pages use.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/medcalc.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as f from '../../src/lib/medcalc/formulas.ts';
import { CALCULATORS, CATEGORIES, getCalculator, pubmedUrl, runCalculator, todayUtc } from '../../src/lib/medcalc/registry.ts';
import { CMS_TOOLS, toolCard, toolCards } from '../../src/lib/medcalc/catalog.ts';
import { postsForTool, relatedToolsForPost } from '../../src/lib/medcalc/blogLinks.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const near = (actual: number, expected: number, tolerance = 0.01, label = '') =>
    assert.ok(Math.abs(actual - expected) <= tolerance, `${label} ${actual} != ${expected} ± ${tolerance}`);
const utc = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

test('BMI and its WHO / Asian Indian categories', () => {
    near(f.bmi(70, 175), 22.857, 0.001);
    assert.equal(f.bmiWhoCategory(22.9), 'Normal weight');
    assert.equal(f.bmiIndianCategory(22.9), 'Normal');
    const b = f.bmi(65, 165); // 23.9: normal by WHO, overweight by the Indian consensus cut-offs
    assert.equal(f.bmiWhoCategory(b), 'Normal weight');
    assert.equal(f.bmiIndianCategory(b), 'Overweight');
    assert.equal(f.bmiWhoCategory(31), 'Obesity class I');
    assert.equal(f.bmiWhoCategory(17), 'Underweight');
    assert.equal(f.bmiIndianCategory(25), 'Obese');
});

test('body surface area: Mosteller and Du Bois', () => {
    near(f.bsaMosteller(80, 180), 2.0, 1e-9);
    near(f.bsaDuBois(80, 180), 1.996, 0.002);
});

test('ideal (Devine) and adjusted body weight', () => {
    near(f.idealBodyWeightDevine(180, 'male'), 74.99, 0.02);
    near(f.idealBodyWeightDevine(160, 'female'), 52.38, 0.02);
    near(f.adjustedBodyWeight(120, 75), 93, 1e-9);
});

test("pregnancy dating: Naegele's rule, cycle adjustment, gestational age, trimester", () => {
    assert.equal(iso(f.dueDateFromLmp(utc('2026-01-01'))), '2026-10-08');
    assert.equal(iso(f.dueDateFromLmp(utc('2026-01-01'), 30)), '2026-10-10');
    const ga = f.gestationalAge(utc('2026-01-01'), utc('2026-03-01'));
    assert.deepEqual([ga.weeks, ga.days, ga.totalDays], [8, 3, 59]);
    assert.equal(f.trimester(ga.totalDays), 1);
    assert.equal(f.trimester(14 * 7), 2);
    assert.equal(f.trimester(28 * 7), 3);
});

test('calcium, anion gap, osmolality and sodium corrections', () => {
    near(f.correctedCalciumMgDl(8.0, 2.0), 9.6, 1e-9);
    near(f.correctedCalciumMmol(2.0, 20), 2.4, 1e-9);
    assert.equal(f.anionGap(140, 104, 24), 12);
    assert.equal(f.anionGap(140, 104, 24, 4), 16);
    near(f.albuminCorrectedAnionGap(12, 2.0), 17, 1e-9);
    near(f.serumOsmolality(140, 90, 14), 290, 1e-9);
    near(f.correctedSodium(130, 600, 1.6), 138, 1e-9);
    near(f.correctedSodium(130, 600, 2.4), 142, 1e-9);
});

test('kidney function: Cockcroft-Gault, CKD-EPI 2021 and KDIGO categories', () => {
    near(f.creatinineClearance(60, 72, 1.0, 'male'), 80, 1e-9);
    near(f.creatinineClearance(60, 72, 1.0, 'female'), 68, 1e-9);
    near(f.egfrCkdEpi2021(1.0, 50, 'female'), 68.6, 0.3, 'eGFR 50 F');
    near(f.egfrCkdEpi2021(1.0, 50, 'male'), 91.7, 0.3, 'eGFR 50 M');
    near(f.egfrCkdEpi2021(0.8, 60, 'male'), 101.3, 0.3, 'eGFR 60 M');
    assert.equal(f.gfrCategory(95).stage, 'G1');
    assert.equal(f.gfrCategory(50).stage, 'G3a');
    assert.equal(f.gfrCategory(10).stage, 'G5');
});

test('MELD, MELD-Na and MELD 3.0 with the published bounds', () => {
    // All values at their lower bounds: ln(1) = 0, so MELD = round(10 × 0.643) = 6 and MELD 3.0 = 6 (male).
    assert.deepEqual(f.meldNa(0.5, 0.4, 0.9, 140), { meld: 6, meldNa: 6, creatinineUsed: 1, sodiumUsed: 137 });
    assert.equal(f.meld3(0.5, 0.4, 0.9, 140, 4.0, false), 6);
    assert.equal(f.meld3(0.5, 0.4, 0.9, 140, 4.0, true), 7); // 6 + 1.33, rounded
    // Cr 2.0, bilirubin 3.0, INR 1.5, Na 130:
    // MELD = round(10 × (0.957·ln2 + 0.378·ln3 + 1.120·ln1.5 + 0.643)) = round(21.757) = 22;
    // MELD-Na = 22 + 1.32·7 − 0.033·22·7 = 26.158 → 26.
    const r = f.meldNa(2.0, 3.0, 1.5, 130);
    assert.equal(r.meld, 22);
    assert.equal(r.meldNa, 26);
    // MELD 3.0, female, albumin 2.5: 1.33 + 4.56·ln3 + 0.82·7 − 0.24·7·ln3 + 9.09·ln1.5 + 11.14·ln2 + 1.85·1 − 1.83·1·ln2 + 6 = 28.22 → 28.
    assert.equal(f.meld3(2.0, 3.0, 1.5, 130, 2.5, true), 28);
    // Dialysis sets creatinine to the cap (4.0 MELD-Na, 3.0 MELD 3.0); sodium is bounded to 125-137; scores cap at 40.
    assert.equal(f.meldNa(1.2, 1, 1, 137, true).creatinineUsed, 4);
    assert.equal(f.meld3(1.2, 1, 1, 137, 3.5, false, true), f.meld3(3.0, 1, 1, 137, 3.5, false));
    assert.equal(f.meldNa(2.0, 3.0, 1.5, 110).sodiumUsed, 125);
    assert.equal(f.meldNa(10, 40, 8, 120).meldNa, 40);
    assert.equal(f.meld3(10, 40, 8, 120, 1.0, true), 40);
});

test('lab unit conversions, HbA1c and temperature', () => {
    near(f.convertLab('glucose', 100, 'toSi'), 5.55, 0.001);
    near(f.convertLab('glucose', 7, 'toConventional'), 126.1, 0.1);
    near(f.convertLab('creatinine', 1, 'toSi'), 88.4, 1e-9);
    near(f.convertLab('creatinine', 88.4, 'toConventional'), 1, 1e-9);
    near(f.convertLab('cholesterol', 200, 'toSi'), 5.17, 0.01);
    near(f.convertLab('bilirubin', 1, 'toSi'), 17.1, 1e-9);
    near(f.convertLab('calcium', 10, 'toSi'), 2.495, 1e-9);
    near(f.ureaToBun(30), 13.99, 0.01); // urea ÷ 2.14
    near(f.hba1cToIfcc(6.5), 47.5, 0.1); // the 48 mmol/mol diagnostic threshold
    near(f.hba1cToNgsp(48), 6.54, 0.01);
    near(f.celsiusToFahrenheit(37), 98.6, 1e-9);
    near(f.fahrenheitToCelsius(212), 100, 1e-9);
});

test("mid-parental height by Tanner's method", () => {
    assert.deepEqual(f.midParentalHeight(175, 160, 'male'), { target: 174, low: 165.5, high: 182.5 });
    assert.equal(f.midParentalHeight(175, 160, 'female').target, 161);
});

test('mean arterial pressure, pulse pressure and corrected QT', () => {
    near(f.meanArterialPressure(120, 80), 93.33, 0.01);
    assert.equal(f.pulsePressure(120, 80), 40);
    const q = f.qtc(400, 75);
    near(q.rrSeconds, 0.8, 1e-9);
    near(q.bazett, 447.21, 0.01);
    near(q.fridericia, 430.89, 0.01);
    near(q.framingham, 430.8, 0.01);
    near(q.hodges, 426.25, 0.01);
});

test('Glasgow Coma Scale', () => {
    assert.equal(f.gcsTotal(4, 5, 6), 15);
    assert.equal(f.gcsSeverity(15), 'Mild (13–15)');
    assert.equal(f.gcsSeverity(f.gcsTotal(2, 2, 4)), 'Severe (3–8)');
    assert.equal(f.gcsSeverity(10), 'Moderate (9–12)');
});

test('diagnostic test 2x2 table', () => {
    const t = f.diagnosticTest(90, 10, 10, 90);
    near(t.sensitivity, 0.9, 1e-9);
    near(t.specificity, 0.9, 1e-9);
    near(t.lrPositive, 9, 1e-9);
    near(t.lrNegative, 0.1111, 1e-4);
    const low = f.diagnosticTest(20, 180, 10, 1820); // low prevalence: a good test, a poor PPV
    near(low.sensitivity, 0.6667, 1e-4);
    near(low.specificity, 0.91, 1e-9);
    near(low.ppv, 0.1, 1e-9);
    near(low.npv, 0.99454, 1e-5);
});

test('relative risk, odds ratio, NNT with 95% confidence intervals', () => {
    const r = f.riskMeasures(10, 100, 20, 100);
    near(r.rr, 0.5, 1e-9);
    near(r.or, 0.4444, 1e-4);
    near(r.riskDifference, -0.1, 1e-9);
    near(r.relativeChange, -0.5, 1e-9);
    near(r.nnt as number, 10, 1e-9);
    assert.equal(r.nnh, null);
    assert.ok(r.rrCi);
    near(r.rrCi![0], 0.2466, 1e-3);
    near(r.rrCi![1], 1.0136, 1e-3);
    const harm = f.riskMeasures(30, 100, 20, 100);
    near(harm.nnh as number, 10, 1e-9);
    assert.equal(f.riskMeasures(0, 50, 5, 50).orCi, null); // a zero cell: no log-scale interval
});

test('descriptive statistics with a t-based confidence interval', () => {
    const d = f.describe([2, 4, 4, 4, 5, 5, 7, 9]);
    assert.equal(d.n, 8);
    near(d.mean, 5, 1e-9);
    near(d.median, 4.5, 1e-9);
    assert.deepEqual(d.mode, [4]);
    near(d.variance, 4.5714, 1e-4);
    near(d.sd, 2.1381, 1e-4);
    near(d.se, 0.7559, 1e-4);
    near(d.t, 2.365, 1e-9);
    near(d.ci[0], 3.2122, 1e-3);
    near(d.ci[1], 6.7878, 1e-3);
    assert.equal(f.tCritical95(35), 2.021);
    assert.equal(f.tCritical95(500), 1.96);
});

test('sample size for a proportion and for a mean', () => {
    assert.deepEqual(f.sampleSizeProportion(0.5, 0.05), { n0: 385, n: 385 });
    assert.equal(f.sampleSizeProportion(0.5, 0.05, 95, 1000).n, 278);
    assert.equal(f.sampleSizeMean(10, 2), 97);
    assert.equal(f.sampleSizeProportion(0.5, 0.05, 99).n, 664);
});

test('rates, negative marking and spaced revision', () => {
    assert.equal(f.rate(30, 1000, 1000), 30);
    const s = f.negativeMarkingScore(80, 30, 250 / 120, 1 / 3);
    near(s.score, 145.833, 0.001);
    near(s.penalty, 20.833, 0.001);
    assert.deepEqual(f.revisionDates(utc('2026-11-14')).map(iso),
        ['2026-11-15', '2026-11-17', '2026-11-21', '2026-11-28', '2026-12-14']);
});

test("blood gases: Winter's formula, delta ratio, alveolar gas equation, A–a gradient, P/F and Berlin", () => {
    assert.deepEqual(f.wintersExpectedPaco2(12), { expected: 26, low: 24, high: 28 });
    assert.equal(f.wintersVerdict(25, 12), 'appropriate');
    assert.equal(f.wintersVerdict(28, 12), 'appropriate'); // the ± 2 range is inclusive
    assert.equal(f.wintersVerdict(30, 12), 'respiratory-acidosis');
    assert.equal(f.wintersVerdict(20, 12), 'respiratory-alkalosis');
    near(f.deltaRatio(30, 10), 18 / 14, 1e-9); // (30 − 12) ÷ (24 − 10)
    assert.equal(f.deltaRatioBand(0.3), 'normal-gap');
    assert.equal(f.deltaRatioBand(0.8), 'mixed');
    assert.equal(f.deltaRatioBand(1), 'high-gap');
    assert.equal(f.deltaRatioBand(2), 'high-gap');
    assert.equal(f.deltaRatioBand(2.5), 'with-alkalosis');
    near(f.alveolarPo2(0.21, 40), 0.21 * 713 - 50, 1e-9); // 99.73 mmHg at sea level
    near(f.alveolarPo2(0.21, 40, 630), 0.21 * 583 - 50, 1e-9); // lower barometric pressure
    near(f.aaGradient(0.21, 90, 40), 9.73, 1e-9);
    assert.deepEqual(f.expectedAaGradient(40), { mean: 2.5 + 0.21 * 40, upper: 14 });
    assert.equal(f.pfRatio(80, 0.5), 160);
    assert.equal(f.berlinCategory(100), 'severe');
    assert.equal(f.berlinCategory(160), 'moderate');
    assert.equal(f.berlinCategory(200), 'moderate');
    assert.equal(f.berlinCategory(300), 'mild');
    assert.equal(f.berlinCategory(301), null);
});

test('fractional excretion, reticulocyte index, ECG rate and CRL dating', () => {
    near(f.fractionalExcretion(20, 140, 100, 2), 40 / 14000 * 100, 1e-12); // FENa 0.29%
    near(f.fractionalExcretion(300, 60, 100, 2), 10, 1e-12); // FEUrea 10%
    const r = f.reticulocyteIndex(6, 25);
    near(r.corrected, 6 * 25 / 45, 1e-12);
    assert.equal(r.maturation, 2);
    near(r.rpi, 6 * 25 / 45 / 2, 1e-12);
    assert.equal(f.reticulocyteIndex(6, 35).maturation, 1.5);
    assert.equal(f.reticulocyteIndex(2, 40).maturation, 1);
    assert.equal(f.reticulocyteIndex(10, 15).maturation, 2.5);
    assert.equal(f.ecgHeartRate('large', 4), 75);
    assert.equal(f.ecgHeartRate('small', 20), 75);
    assert.equal(f.ecgHeartRate('large', 4, 50), 150);
    assert.equal(f.ecgHeartRate('count', 12, 25, 10), 72);
    assert.equal(f.ecgHeartRate('count', 7, 25, 6), 70);
    assert.equal(f.gestationalAgeFromCrl(45), 77); // 77.7 days → 11+0, the start of ISUOG's 45–84 mm window
    assert.equal(f.gestationalAgeFromCrl(84), 97); // 13+6, its end
    assert.equal(f.gestationalAgeFromCrl(10), 49);
    assert.deepEqual(f.acogRedate(60, 67), { redate: true, limit: 5, difference: 7 });
    assert.deepEqual(f.acogRedate(70, 76), { redate: false, limit: 7, difference: 6 });
    assert.equal(f.acogRedate(70, 78)!.redate, true);
    assert.equal(f.acogRedate(100, 95), null);
});

test("post-test probability and Cohen's kappa", () => {
    const p = f.postTestProbability(0.2, 5);
    near(p.preOdds, 0.25, 1e-12);
    near(p.postOdds, 1.25, 1e-12);
    near(p.post, 1.25 / 2.25, 1e-12);
    near(f.postTestProbability(0.5, 1).post, 0.5, 1e-12);
    const k = f.cohensKappa(20, 5, 10, 15); // the classic example: pₒ 0.7, pₑ 0.5
    near(k.observed, 0.7, 1e-12);
    near(k.chance, 0.5, 1e-12);
    near(k.kappa, 0.4, 1e-12);
    assert.equal(f.kappaStrength(0.4), 'Fair');
    assert.equal(f.kappaStrength(-0.1), 'Poor (less than chance)');
    assert.equal(f.kappaStrength(0.2), 'Slight');
    assert.equal(f.kappaStrength(0.61), 'Substantial');
    assert.equal(f.kappaStrength(0.85), 'Almost perfect');
});

test('6.0 formulas: fluids, lipids, iron, ABI, shock index, NEWS2 and pack-years', () => {
    const exudate = f.lightsCriteria(4.0, 6.5, 300, 400, 250);
    near(exudate.proteinRatio, 4 / 6.5, 1e-12);
    assert.equal(exudate.met.length, 3);
    assert.equal(exudate.exudate, true);
    assert.equal(f.lightsCriteria(2.0, 7.0, 100, 300, 250).exudate, false); // 0.29, 0.33, 0.4
    near(f.saag(3.0, 1.2), 1.8, 1e-12);
    near(f.mentzerIndex(65, 5.6), 65 / 5.6, 1e-12);
    assert.equal(f.friedewaldLdl(200, 50, 150), 120);
    near(f.friedewaldLdl(5.2, 1.3, 1.7, 'mmol'), 5.2 - 1.3 - 1.7 / 2.2, 1e-12);
    assert.equal(f.transferrinSaturation(60, 400), 15);
    near(f.ankleBrachialIndex(100, 130), 100 / 130, 1e-12);
    assert.equal(f.abiCategory(0.9), 'abnormal');
    assert.equal(f.abiCategory(0.95), 'borderline');
    assert.equal(f.abiCategory(1.0), 'normal');
    assert.equal(f.abiCategory(1.4), 'normal');
    assert.equal(f.abiCategory(1.41), 'non-compressible');
    assert.equal(f.shockIndex(120, 100), 1.2);
    assert.equal(f.packYears(10, 20), 10);
    const base = { rr: 16, spo2: 98, onOxygen: false, scale2: false, sbp: 120, pulse: 70, alert: true, temp: 37 };
    assert.deepEqual([f.news2(base).total, f.news2(base).risk], [0, 'low']);
    const ill = f.news2({ ...base, rr: 22, spo2: 95, sbp: 105, pulse: 95, temp: 38.5 }); // 2 + 1 + 0 + 1 + 1 + 0 + 1
    assert.deepEqual([ill.total, ill.risk], [6, 'medium']);
    assert.deepEqual([f.news2({ ...base, rr: 26 }).total, f.news2({ ...base, rr: 26 }).risk], [3, 'low-medium']); // a single 3
    assert.equal(f.news2({ ...base, alert: false, pulse: 135, sbp: 88 }).risk, 'high'); // 3 + 3 + 3
    // SpO2 scale 2: 88-92% scores 0; 93% or more scores only on oxygen
    assert.equal(f.news2({ ...base, scale2: true, spo2: 90 }).points.spo2, 0);
    assert.equal(f.news2({ ...base, scale2: true, spo2: 94 }).points.spo2, 0);
    assert.equal(f.news2({ ...base, scale2: true, spo2: 94, onOxygen: true }).points.spo2, 1);
    assert.equal(f.news2({ ...base, scale2: true, spo2: 97, onOxygen: true }).points.spo2, 3);
    assert.equal(f.news2({ ...base, scale2: true, spo2: 85 }).points.spo2, 2);
    assert.equal(f.news2({ ...base, spo2: 93 }).points.spo2, 2); // scale 1
});

test('6.0 formulas: normal distribution, chi-square, Wilson interval, herd immunity and guessing', () => {
    near(f.normalCdf(0), 0.5, 1e-9);
    near(f.normalCdf(1.96), 0.975, 1e-4);
    const z = f.zScore(130, 100, 15);
    assert.equal(z.z, 2);
    near(z.percentile, 97.725, 0.01);
    const chi = f.chiSquare2x2(20, 80, 10, 90); // ad − bc = 1000, N = 200
    near(chi.chi2, (200 * 1000 * 1000) / (100 * 100 * 30 * 170), 1e-9); // 3.92
    near(chi.chi2Yates, (200 * 900 * 900) / (100 * 100 * 30 * 170), 1e-9); // 3.18
    near(chi.p, 0.0477, 0.0005);
    near(chi.pYates, 0.0747, 0.0005);
    assert.equal(chi.minExpected, 15);
    const ci = f.proportionInterval(40, 100, 95);
    near(ci.wilson[0], 0.3094, 0.0005);
    near(ci.wilson[1], 0.4980, 0.0005);
    near(ci.wald[0], 0.4 - 1.96 * Math.sqrt(0.24 / 100), 1e-12);
    const h = f.herdImmunity(4, 0.9);
    assert.equal(h.threshold, 0.75);
    near(h.coverage, 0.75 / 0.9, 1e-12);
    const m = 250 / 120;
    near(f.guessValue(0.25, m), 0, 1e-12);
    near(f.guessValue(1 / 3, m), m / 9, 1e-12);
    near(f.guessValue(0.5, m), m / 3, 1e-12);
});

// ── the registry contract behind /tools/<slug> ──────────────────────────────

test('every calculator has a unique slug, metadata, limitations, FAQs and sources', () => {
    const slugs = CALCULATORS.map((c) => c.slug);
    assert.equal(new Set(slugs).size, slugs.length, 'duplicate slug');
    const categories = new Set(CATEGORIES.map((c) => c.id));
    for (const c of CALCULATORS) {
        assert.match(c.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, c.slug);
        assert.ok(c.summary.length > 40 && c.summary.length <= 160, `${c.slug}: summary of ${c.summary.length} characters`);
        assert.ok(categories.has(c.category), `${c.slug}: category`);
        assert.ok(c.keywords.length >= 2, `${c.slug}: keywords`);
        assert.ok(c.formula.length >= 1, `${c.slug}: formula`);
        assert.ok(c.limitations.length >= 1, `${c.slug}: limitations`);
        assert.ok(c.faqs.length >= 1, `${c.slug}: faqs`);
        if (c.slug !== 'pomodoro-timer') assert.ok(c.references.length >= 1, `${c.slug}: references`);
        for (const r of c.references) {
            assert.ok(r.text.length > 20, `${c.slug}: reference text`);
            if (r.url) assert.match(r.url, /^https:\/\//);
            if (r.pubmed) assert.ok(pubmedUrl(r.pubmed).startsWith('https://pubmed.ncbi.nlm.nih.gov/?term='));
        }
        for (const slug of c.related) assert.ok(toolCard(slug), `${c.slug}: related tool ${slug} does not exist`);
        assert.ok(c.compute || c.widget, `${c.slug}: nothing to render`);
    }
});

test('no calculator slug clashes with a tool that has its own page folder', () => {
    for (const c of CALCULATORS) assert.ok(!existsSync(path.join(FRONTEND, 'src', 'app', 'tools', c.slug)), `${c.slug} has a folder`);
    for (const t of CMS_TOOLS) assert.ok(existsSync(path.join(FRONTEND, 'src', 'app', 'tools', t.slug, 'page.tsx')), `${t.slug} has no page`);
    assert.equal(toolCards().length, CALCULATORS.length + CMS_TOOLS.length);
});

test('every calculator computes from its defaults (date tools once given a date)', () => {
    const dates: Record<string, Record<string, string>> = {
        'due-date-calculator': { lmp: '2026-01-01', on: '2026-03-01' },
        'corrected-age-calculator': { birth: '2026-01-01', on: '2026-07-01' },
        'revision-planner': { start: '2026-11-14' },
        'exam-countdown': { exam: '2999-01-01' },
    };
    for (const c of CALCULATORS) {
        if (!c.compute) continue;
        const result = runCalculator(c, { ...c.defaults, ...(dates[c.slug] ?? {}) });
        assert.ok(result && !('error' in result), `${c.slug}: ${result && 'error' in result ? result.error : 'no result'}`);
    }
});

test('registry results: values, errors and the score rules', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const get = (slug: string, values: Record<string, string | boolean>): any => {
        const def = getCalculator(slug)!;
        return runCalculator(def, { ...def.defaults, ...values });
    };
    const bmi = get('bmi-calculator', { weight: '70', height: '170' });
    assert.equal(bmi.primary.value, '24.2');
    assert.ok(bmi.items.some((i: { value: string }) => i.value === 'Overweight'));
    assert.match(get('bmi-calculator', { weight: '', height: '170' }).error, /weight/);
    assert.match(get('bmi-calculator', { weight: '900' }).error, /between/);
    assert.equal(get('glasgow-coma-scale-calculator', { eye: '3', verbal: 'T', motor: '5' }).primary.value, 'E3 VT M5');
    assert.equal(get('glasgow-coma-scale-calculator', { eye: '2', verbal: '2', motor: '4' }).primary.value, '8');
    assert.equal(get('wells-score-dvt-calculator', { alternative: true }).primary.value, '-2');
    assert.equal(get('wells-score-pe-calculator', { dvtSigns: true, hr: true }).primary.value, '4.5');
    assert.equal(get('cha2ds2-vasc-calculator', { age: '2', sex: '1', htn: true }).primary.value, '4');
    assert.equal(get('curb-65-calculator', { confusion: true, urea: true, age: true }).interpretation.level, 'high');
    assert.equal(get('qsofa-calculator', { rr: true, sbp: true }).primary.value, '2');
    assert.equal(get('apgar-score-calculator', { pulse: '1', respiration: '1' }).primary.value, '8');
    assert.equal(get('sensitivity-specificity-calculator', {}).primary.value, '90%');
    assert.equal(get('egfr-calculator', { scr: '1.0', age: '50', sex: 'female' }).primary.value, '69');
    assert.equal(get('sample-size-calculator', {}).primary.value, '385');
    assert.match(get('mean-arterial-pressure-calculator', { sbp: '80', dbp: '90' }).error, /below/);
    assert.match(get('relative-risk-odds-ratio-calculator', { e1: '200', n1: '100' }).error, /exceed/);
    assert.equal(get('vital-statistics-calculator', { type: 'mmr', num: '97', den: '100000' }).primary.value, '97');
    const bishopMax = { dilation: '3', effacement: '3', station: '3', consistency: '2', position: '2' };
    assert.equal(get('bishop-score-calculator', bishopMax).primary.value, '13');
    assert.equal(get('bishop-score-calculator', {}).interpretation.text, 'Unfavourable (6 or less).');
    assert.equal(get('alvarado-score-calculator', { tenderness: true, leucocytosis: true, migration: true, fever: true }).primary.value, '6');
    assert.equal(get('child-pugh-calculator', {}).items[0].value, 'Child-Pugh A');
    assert.equal(get('child-pugh-calculator', { bilirubin: '3', albumin: '3', inr: '2', ascites: '2' }).items[0].value, 'Child-Pugh C');
    assert.equal(get('burns-tbsa-calculator', { head: '1', frontTrunk: '0.5', perineum: '1' }).primary.value, '19');
    const meld = get('meld-score-calculator', { creatinine: '2.0', bilirubin: '3.0', inr: '1.5', sodium: '130', albumin: '2.5', sex: 'female' });
    assert.equal(meld.primary.value, '26');
    assert.ok(meld.items.some((i: { label: string; value: string }) => /MELD 3\.0/.test(i.label) && i.value === '28'));
    assert.equal(get('meld-score-calculator', { albumin: '' }).items.length, 1); // no MELD 3.0 without albumin
    assert.equal(get('medical-unit-converter', { analyte: 'creatinine', direction: 'toConventional', value: '88.4' }).primary.value, '1');
    assert.equal(get('medical-unit-converter', { analyte: 'glucose', value: '100' }).primary.value, '5.55');
    assert.equal(get('medical-unit-converter', { analyte: 'hba1c', value: '6.5' }).primary.value, '48');
    assert.equal(get('medical-unit-converter', { analyte: 'temperature', direction: 'toConventional', value: '37' }).primary.value, '98.6');
    assert.ok(get('medical-unit-converter', { analyte: 'urea', value: '30' }).items[0].value.startsWith('14'));
    assert.equal(get('mid-parental-height-calculator', { father: '175', mother: '160', sex: 'female' }).primary.value, '161');
});

test('registry results of the blood gas, kidney, blood, ECG, pregnancy and biostatistics additions', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const get = (slug: string, values: Record<string, string | boolean> = {}): any => {
        const def = getCalculator(slug)!;
        return runCalculator(def, { ...def.defaults, ...values });
    };
    const winters = get('winters-formula-calculator');
    assert.equal(winters.primary.value, '24–28');
    assert.equal(winters.interpretation.level, 'info');
    assert.match(get('winters-formula-calculator', { paco2: '35' }).interpretation.text, /respiratory acidosis/);
    assert.ok(get('winters-formula-calculator', { hco3: '25' }).notes[0].includes('not low'));

    assert.equal(get('delta-ratio-calculator').primary.value, '1.29');
    assert.match(get('delta-ratio-calculator').interpretation.text, /^1 to 2/);
    assert.match(get('delta-ratio-calculator', { hco3: '25' }).error, /below 24/);
    assert.match(get('delta-ratio-calculator', { cl: '120' }).error, /not above/); // gap 10
    assert.match(get('delta-ratio-calculator', { cl: '108', hco3: '10' }).interpretation.text, /^Below 1/); // gap 22: 10 ÷ 14

    const aa = get('a-a-gradient-calculator');
    assert.equal(aa.primary.value, '9.7');
    assert.equal(aa.interpretation.level, 'normal');
    assert.equal(get('a-a-gradient-calculator', { pao2: '60' }).interpretation.level, 'caution');
    assert.equal(get('a-a-gradient-calculator', { fio2: '40' }).interpretation, undefined); // age values are for room air
    assert.ok(get('a-a-gradient-calculator', { pao2: '150' }).notes.some((n: string) => /negative/.test(n)));

    const pf = get('pf-ratio-calculator');
    assert.equal(pf.primary.value, '160');
    assert.match(pf.interpretation.text, /moderate/);
    assert.equal(get('pf-ratio-calculator', { peep: false }).interpretation.level, 'info');
    assert.equal(get('pf-ratio-calculator', { pao2: '45' }).interpretation.level, 'high'); // 90

    const fena = get('fena-calculator');
    assert.equal(fena.primary.value, '0.29%');
    assert.match(fena.interpretation.text, /prerenal/);
    const afterDiuretic = get('fena-calculator', { una: '80', diuretic: true, purea: '60', uurea: '300' });
    assert.equal(afterDiuretic.items[0].value, '10%');
    assert.match(afterDiuretic.interpretation.text, /^FEUrea 35% or less/);
    assert.match(get('fena-calculator', { purea: '60' }).error, /both/);
    assert.ok(get('fena-calculator', { ucr: '1.5' }).notes.some((n: string) => /mg\/dL/.test(n)));

    const retic = get('reticulocyte-production-index-calculator');
    assert.equal(retic.primary.value, '1.67');
    assert.equal(retic.interpretation.level, 'caution');
    assert.equal(get('reticulocyte-production-index-calculator', { hct: '46' }).interpretation, undefined);

    assert.equal(get('post-test-probability-calculator').primary.value, '55.6%');
    const ppv = { pretest: '10', mode: 'sesp', sens: '90', spec: '80' }; // = PPV at 10% prevalence: 0.09 ÷ 0.27
    assert.equal(get('post-test-probability-calculator', ppv).primary.value, '33.3%');
    assert.equal(get('post-test-probability-calculator', { ...ppv, result: 'negative' }).primary.value, '1.4%'); // 1 − NPV
    assert.match(get('post-test-probability-calculator', { mode: 'sesp' }).error, /sensitivity/);

    const kappa = get('cohens-kappa-calculator');
    assert.equal(kappa.primary.value, '0.4');
    assert.equal(kappa.items[0].value, 'Fair');
    assert.match(get('cohens-kappa-calculator', { a: '10', b: '0', c: '0', d: '0' }).error, /undefined/);
    assert.match(get('cohens-kappa-calculator', { a: '0', b: '0', c: '0', d: '0' }).error, /counts/);

    assert.equal(get('ecg-heart-rate-calculator').primary.value, '75');
    assert.equal(get('ecg-heart-rate-calculator', { method: 'count10', value: '12' }).primary.value, '72');
    const fast = get('ecg-heart-rate-calculator', { speed: '50' });
    assert.equal(fast.primary.value, '150');
    assert.equal(fast.interpretation.level, 'caution');

    const crl = get('crl-gestational-age-calculator');
    assert.equal(crl.primary.value, '11 weeks 0 days');
    const dated = get('crl-gestational-age-calculator', { scan: '2026-03-10', lmp: '2026-01-01' }); // LMP age 68 days, scan 77
    assert.ok(dated.items.some((i: { value: string }) => /29 Sep/.test(i.value)), 'due date = scan + 203 days');
    assert.equal(dated.interpretation.level, 'caution'); // 9 days apart, limit 7 after 9+0 weeks
    assert.equal(get('crl-gestational-age-calculator', { scan: '2026-03-10', lmp: '2026-03-01' }).interpretation.level, 'caution');
    assert.match(get('crl-gestational-age-calculator', { scan: '2026-01-01', lmp: '2026-03-10' }).error, /before/);
    assert.ok(get('crl-gestational-age-calculator', { lmp: '2026-01-01' }).notes[0].includes('scan date'));
});

test('blog articles link the tools of their topic, precise matches only', () => {
    const slugs = (post: Parameters<typeof relatedToolsForPost>[0]) => relatedToolsForPost(post).map((t) => t.slug);
    assert.deepEqual(slugs({ title: 'Chronic kidney disease staging for UPSC CMS', category: 'General Medicine', tags: ['CKD'] }),
        ['egfr-calculator', 'creatinine-clearance-calculator', 'score-calculator']);
    assert.deepEqual(slugs({ title: 'PSM Biostatistics Formulas for UPSC CMS', category: 'PSM', tags: ['biostatistics'] }),
        ['sensitivity-specificity-calculator', 'mean-median-mode-sd-calculator', 'vital-statistics-calculator']);
    assert.deepEqual(slugs({ title: 'UPSC CMS salary: in-hand pay of a Medical Officer', category: 'Career' }),
        ['upsc-cms-salary-calculator', 'score-calculator', 'subject-weightage-analyzer']);
    assert.deepEqual(slugs({ title: 'Neonatal resuscitation essentials', category: 'Paediatrics' }), ['apgar-score-calculator']);
    assert.deepEqual(slugs({ title: 'How to stay motivated', category: 'Mindset', tags: ['motivation'] }), []);
    assert.equal(relatedToolsForPost({ title: 'Sepsis and pneumonia in the elderly', tags: ['ckd', 'dvt'] }, 2).length, 2);
    const layout = readFileSync(path.join(FRONTEND, 'src', 'components', 'BlogPostLayout.tsx'), 'utf8');
    assert.match(layout, /relatedToolsForPost\(post\)/);
    assert.match(layout, /aria-label="Medical disclaimer"/);
    for (const href of ['/editorial-policy', '/medical-review-policy', '/disclaimer']) {
        assert.ok(layout.includes(`href="${href}"`), href);
        assert.ok(existsSync(path.join(FRONTEND, 'src', 'app', href.slice(1), 'page.tsx')), `${href} page exists`);
    }
});

test('registry results of the 6.0 calculators', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const get = (slug: string, values: Record<string, string | boolean> = {}): any => {
        const def = getCalculator(slug)!;
        return runCalculator(def, { ...def.defaults, ...values });
    };
    assert.equal(get('lights-criteria-calculator').primary.value, 'Exudate');
    assert.equal(get('lights-criteria-calculator', { pProtein: '2', sProtein: '7', pLdh: '100', sLdh: '300' }).primary.value, 'Transudate');
    const saag = get('saag-calculator');
    assert.equal(saag.primary.value, '1.8');
    assert.match(saag.interpretation.text, /portal hypertension/);
    assert.match(get('saag-calculator', { ascites: '2.5' }).interpretation.text, /^Below 1\.1/);
    assert.match(get('mentzer-index-calculator').interpretation.text, /thalassaemia trait/);
    assert.match(get('mentzer-index-calculator', { mcv: '70', rbc: '4' }).interpretation.text, /iron deficiency/);
    assert.equal(get('ldl-cholesterol-friedewald-calculator').primary.value, '120');
    assert.equal(get('ldl-cholesterol-friedewald-calculator', { tg: '450' }).primary.value, 'Not valid');
    assert.match(get('ldl-cholesterol-friedewald-calculator', { hdl: '250' }).error, /HDL/);
    assert.equal(get('ldl-cholesterol-friedewald-calculator', { unit: 'mmol', tc: '5.2', hdl: '1.3', tg: '1.7' }).primary.value, '3.13');
    const tsat = get('transferrin-saturation-calculator');
    assert.equal(tsat.primary.value, '15');
    assert.equal(tsat.interpretation.level, 'caution');
    assert.match(get('transferrin-saturation-calculator', { iron: '500' }).error, /TIBC/);
    assert.equal(get('ankle-brachial-index-calculator').primary.value, '0.77');
    assert.equal(get('shock-index-calculator').interpretation.level, 'caution');
    assert.equal(get('heart-score-calculator').primary.value, '3');
    assert.equal(get('heart-score-calculator', { history: '2', ecg: '2', age: '2', risk: '2', troponin: '2' }).interpretation.level, 'high');
    const news = get('news2-calculator');
    assert.equal(news.primary.value, '6');
    assert.equal(news.table.rows.length, 7);
    assert.equal(get('ranson-criteria-calculator', { age: true, wbc: true, glucose: true }).interpretation.level, 'high');
    assert.equal(get('ranson-criteria-calculator').primary.value, '0');
    assert.equal(get('bisap-score-calculator', { bun: true, mental: true, sirs: true }).primary.value, '3');
    const gbs = get('glasgow-blatchford-score-calculator', { urea: '3', hb: '3', sbp: '2', pulse: true, melaena: true });
    assert.equal(gbs.primary.value, '10');
    assert.equal(gbs.interpretation.level, 'high');
    assert.equal(get('glasgow-blatchford-score-calculator').interpretation.level, 'normal');
    assert.equal(get('abcd2-score-calculator', { age: true, bp: true, clinical: '2', duration: '2', diabetes: true }).primary.value, '7');
    assert.equal(get('rcri-calculator', { surgery: true, ihd: true }).items[0].value, 'Class III');
    assert.equal(get('rcri-calculator').items[0].value, 'Class I');
    assert.equal(get('pack-years-calculator').primary.value, '10');
    const herd = get('herd-immunity-threshold-calculator');
    assert.equal(herd.primary.value, '75%');
    assert.equal(herd.items[0].value, '83.3%');
    assert.match(get('herd-immunity-threshold-calculator', { r0: '18', ve: '90' }).items[0].value, /not reachable/);
    const chi = get('chi-square-test-calculator');
    assert.equal(chi.primary.value, '3.922');
    assert.equal(chi.items[0].value, '0.048');
    assert.equal(chi.items[2].value, '0.075');
    assert.ok(get('chi-square-test-calculator', { a: '2', b: '3', c: '4', d: '5' }).notes[0].includes('Fisher'));
    const ci = get('confidence-interval-proportion-calculator');
    assert.equal(ci.primary.value, '40%');
    assert.equal(ci.items[0].value, '30.9% to 49.8%');
    assert.match(get('confidence-interval-proportion-calculator', { x: '120' }).error, /exceed/);
    assert.equal(get('z-score-percentile-calculator').items[0].value, '97.7');
    const guess = get('negative-marking-guess-calculator');
    assert.equal(guess.primary.value, '+0.23');
    assert.equal(guess.items[3].value, '+2.3 marks');
    assert.equal(get('negative-marking-guess-calculator', { sure: 'blind' }).primary.value, '+0');
    assert.equal(get('negative-marking-guess-calculator', { sure: 'two' }).primary.value, '+0.69');
    assert.equal(get('negative-marking-guess-calculator', { sure: 'own', p: '20' }).interpretation.level, 'caution');
    assert.match(get('negative-marking-guess-calculator', { sure: 'own' }).error, /chance/);
    assert.equal(get('vital-statistics-calculator', { type: 'sar', num: '6', den: '30' }).primary.value, '20');
});

test("each tool's practice button opens the UPSC CMS question bank on a subject the bank resolves", async () => {
    const { resolveSubjectParam } = await import('../../src/components/question/practiceData.ts');
    // The CMS subjects as the bank lists them (the resolver also accepts these slugs via its aliases).
    const cmsSubjects = ['General Medicine', 'General Surgery', 'Obstetrics & Gynaecology', 'Paediatrics', 'Community Medicine']
        .map((name, i) => ({ id: i + 1, name, count: 1 }));
    let linked = 0;
    for (const c of CALCULATORS) {
        if (!c.practice) continue;
        linked += 1;
        const url = new URL(c.practice.href, 'https://www.cracklabs.app');
        assert.equal(url.pathname, '/questions', `${c.slug}: practice link goes to the question bank`);
        assert.equal(url.searchParams.get('exam'), 'cms', c.slug);
        const subject = url.searchParams.get('subject');
        if (subject) assert.ok(resolveSubjectParam(subject, cmsSubjects), `${c.slug}: subject "${subject}" resolves`);
    }
    assert.ok(linked >= 28, `${linked} tools link to practice`);
});

test('blog links for the added tools, and the articles a tool page lists', () => {
    const slugs = (post: Parameters<typeof relatedToolsForPost>[0]) => relatedToolsForPost(post).map((t) => t.slug);
    assert.deepEqual(slugs({ title: 'Acute kidney injury: prerenal or intrinsic?', category: 'General Medicine' }), ['fena-calculator']);
    assert.deepEqual(slugs({ title: 'ABG interpretation made simple', category: 'Medicine', tags: ['acid-base'] }),
        ['anion-gap-calculator', 'winters-formula-calculator', 'delta-ratio-calculator']);
    assert.deepEqual(slugs({ title: 'ARDS: the Berlin definition', category: 'Medicine' }), ['pf-ratio-calculator', 'a-a-gradient-calculator']);
    assert.deepEqual(slugs({ title: 'ECG basics for UPSC CMS', category: 'Medicine' }), ['ecg-heart-rate-calculator', 'qtc-calculator', 'score-calculator']);
    assert.deepEqual(slugs({ title: 'Iron deficiency anaemia', category: 'Medicine' }),
        ['reticulocyte-production-index-calculator', 'transferrin-saturation-calculator']);
    assert.deepEqual(slugs({ title: 'Acute pancreatitis', category: 'Surgery' }), ['bisap-score-calculator', 'ranson-criteria-calculator']);
    assert.deepEqual(slugs({ title: 'Upper GI bleeding', category: 'Surgery' }), ['glasgow-blatchford-score-calculator']);
    assert.deepEqual(slugs({ title: 'Heat stroke in summer', category: 'Medicine' }), []); // "stroke" alone is not TIA
    assert.deepEqual(slugs({ title: 'Doctor burnout: early warning signs', category: 'Wellbeing' }), []);
    assert.deepEqual(slugs({ title: 'Negative marking strategy', category: 'Exam Strategy' }), ['negative-marking-guess-calculator']);
    assert.deepEqual(slugs({ title: 'The first trimester dating scan', category: 'Obstetrics' }), ['crl-gestational-age-calculator']);
    assert.ok(slugs({ title: "Cohen's kappa and inter-observer agreement", category: 'Biostatistics' }).includes('cohens-kappa-calculator'));
    assert.ok(slugs({ title: 'Likelihood ratios made easy', category: 'PSM' }).includes('post-test-probability-calculator'));
    assert.deepEqual(slugs({ title: 'Standards of care and hazards at work', category: 'Mindset' }), []); // no "ards" inside words

    const posts = [
        { slug: 'old-abg', title: 'ABG basics', category: 'Medicine', datePublished: '2025-01-01' },
        { slug: 'new-abg', title: 'Arterial blood gas interpretation', category: 'Medicine', datePublished: '2026-05-01' },
        { slug: 'dka', title: 'Diabetic ketoacidosis', category: 'Medicine', tags: ['metabolic acidosis'], datePublished: '2026-06-01' },
        { slug: 'electrolytes', title: 'Electrolytes', category: 'Medicine', datePublished: '2024-01-01' },
        { slug: 'motivation', title: 'Stay motivated', category: 'Mindset' },
    ];
    assert.deepEqual(postsForTool('winters-formula-calculator', posts).map((p) => p.slug), ['dka', 'new-abg', 'old-abg']); // newest first
    assert.deepEqual(postsForTool('winters-formula-calculator', posts, 2).map((p) => p.slug), ['dka', 'new-abg']);
    // osmolality is 4th of the DKA article's tools but 2nd of the electrolytes article's: that one comes first
    assert.deepEqual(postsForTool('serum-osmolality-calculator', posts).map((p) => p.slug), ['electrolytes', 'dka']);
    assert.deepEqual(postsForTool('pomodoro-timer', posts), []);

    const page = readFileSync(path.join(FRONTEND, 'src', 'app', 'tools', '[slug]', 'page.tsx'), 'utf8');
    assert.match(page, /postsForTool\(slug, await loadBlogCatalog\(\), 3\)/);
    assert.match(page, /<ArticleFeedback slug=\{slug\} kind="tool" \/>/);
    assert.match(page, /<ToolFavouriteButton slug=\{slug\} title=\{def\.title\} recordVisit \/>/);
    assert.match(page, /export const revalidate = 300;/);
});

test('8.0 formulas: ROX index, urine anion gap, Mifflin-St Jeor, calendar age and preterm corrected age', () => {
    near(f.roxIndex(92, 60, 28), 92 / 0.6 / 28, 1e-12);
    near(f.roxIndex(88, 100, 30), 88 / 30, 1e-12);
    assert.equal(f.urineAnionGap(40, 30, 100), -30);
    assert.equal(f.urineAnionGap(50, 40, 60), 30);
    assert.equal(f.mifflinStJeor(60, 160, 30, 'female'), 600 + 1000 - 150 - 161);
    assert.equal(f.mifflinStJeor(70, 175, 40, 'male'), 700 + 1093.75 - 200 + 5);
    // 31 January + 1 month has no 31st: February's last day anchors the count.
    assert.deepEqual(f.calendarAge(utc('2026-01-31'), utc('2026-03-01')), { months: 1, days: 1, totalDays: 29 });
    assert.deepEqual(f.calendarAge(utc('2026-01-15'), utc('2026-07-14')), { months: 5, days: 29, totalDays: 180 });
    assert.deepEqual(f.calendarAge(utc('2026-01-15'), utc('2026-01-15')), { months: 0, days: 0, totalDays: 0 });
    assert.equal(f.calendarAge(utc('2026-02-01'), utc('2026-01-01')).totalDays, -31);
    // Born at 32+0 weeks on 1 Jan 2026: 8 weeks early, term-equivalent date 26 Feb 2026.
    const baby = f.correctedAge(utc('2026-01-01'), 32 * 7, utc('2026-07-01'));
    assert.equal(baby.earlyDays, 56);
    assert.equal(iso(baby.termEquivalent), '2026-02-26');
    assert.deepEqual(baby.chronological, { months: 6, days: 0, totalDays: 181 });
    assert.deepEqual(baby.corrected, { months: 4, days: 5, totalDays: 125 });
    assert.equal(baby.postmenstrualDays, 224 + 181);
    assert.equal(f.correctedAge(utc('2026-01-01'), 41 * 7, utc('2026-02-01')).earlyDays, 0, 'no negative correction after 40 weeks');
    // "Today" is the reader's calendar date: in India at 01:30 the UTC date is still the day before.
    assert.equal(iso(todayUtc(new Date(2026, 10, 29, 1, 30))), '2026-11-29');
    assert.equal(iso(todayUtc(new Date(2026, 10, 29, 23, 59))), '2026-11-29');
});

test('articles link the 8.0 tools on precise topics only, after the tools they already listed', () => {
    const slugs = (post: Parameters<typeof relatedToolsForPost>[0]) => relatedToolsForPost(post).map((t) => t.slug);
    assert.deepEqual(slugs({ title: 'Pulmonary embolism: diagnosis', category: 'Medicine' }),
        ['wells-score-dvt-calculator', 'wells-score-pe-calculator', 'revised-geneva-score-calculator']);
    assert.deepEqual(slugs({ title: 'Croup in children', category: 'Paediatrics' }), ['westley-croup-score-calculator']);
    assert.deepEqual(slugs({ title: 'Minor head injury in adults', category: 'Surgery' }),
        ['glasgow-coma-scale-calculator', 'canadian-ct-head-rule-calculator']);
    assert.deepEqual(slugs({ title: 'Ankle sprain or fracture?', category: 'Orthopaedics' }), ['ottawa-ankle-rules-calculator']);
    assert.deepEqual(slugs({ title: 'Follow-up of preterm babies', category: 'Paediatrics' }), ['corrected-age-calculator']);
    assert.deepEqual(slugs({ title: 'Alcohol use disorders in primary care', category: 'Psychiatry' }),
        ['phq-9-calculator', 'gad-7-calculator', 'audit-c-calculator']);
    assert.deepEqual(slugs({ title: 'Alcohol use disorders in primary care', category: 'Medicine' }), ['audit-c-calculator']);
    assert.deepEqual(slugs({ title: 'Safe drinking water standards', category: 'PSM' }), ['vital-statistics-calculator'],
        'drinking water is not alcohol screening');
    assert.deepEqual(slugs({ title: 'Renal tubular acidosis', category: 'Medicine' }),
        ['anion-gap-calculator', 'serum-osmolality-calculator', 'urine-anion-gap-calculator']);
    assert.deepEqual(slugs({ title: 'High-flow nasal oxygen in the ward', category: 'Medicine' }), ['rox-index-calculator']);
    assert.deepEqual(slugs({ title: 'Energy requirements in pregnancy', category: 'PSM' }),
        ['due-date-calculator', 'vital-statistics-calculator', 'mifflin-st-jeor-calculator']);
});

test('registry results of the 8.0 scores: every band boundary and rule branch', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const get = (slug: string, values: Record<string, string | boolean> = {}): any => {
        const def = getCalculator(slug)!;
        return runCalculator(def, { ...def.defaults, ...values });
    };
    const item = (r: { items: { label: string; value: string }[] }, label: string) => r.items.find((i) => i.label === label)?.value;

    assert.equal(get('perc-rule-calculator').primary.value, 'Negative');
    const perc = get('perc-rule-calculator', { hormones: true });
    assert.equal(perc.primary.value, 'Positive');
    assert.equal(item(perc, 'Criteria present'), '1 of 8');
    assert.equal(getCalculator('perc-rule-calculator')!.inputs.length, 8);

    const geneva = (values: Record<string, string | boolean>) => get('revised-geneva-score-calculator', values);
    assert.equal(item(geneva({ hr: '3' }), 'Three-level'), 'Low clinical probability');
    assert.match(item(geneva({ hr: '3' }), 'Simplified score')!, /^1 of 9: low probability; PE unlikely/);
    assert.equal(item(geneva({ age: true, previous: true }), 'Three-level'), 'Intermediate clinical probability');
    assert.equal(item(geneva({ age: true, previous: true }), 'Two-level'), 'PE unlikely (0–5)');
    assert.equal(item(geneva({ previous: true, legPain: true }), 'Two-level'), 'PE likely (6 or more)');
    assert.match(item(geneva({ previous: true, legPain: true }), 'Simplified score')!, /^2 of 9: intermediate probability; PE unlikely \(0–2\)/);
    assert.equal(item(geneva({ previous: true, legPain: true, hr: '5' }), 'Three-level'), 'High clinical probability', '3 + 3 + 5 = 11');
    assert.equal(item(geneva({ previous: true, legPain: true, palpation: true }), 'Three-level'), 'Intermediate clinical probability', '10');
    const allGeneva = geneva({ age: true, previous: true, surgery: true, cancer: true, legPain: true, haemoptysis: true, palpation: true, hr: '5' });
    assert.equal(allGeneva.primary.value, '22');
    assert.match(item(allGeneva, 'Simplified score')!, /^9 of 9: high probability; PE likely/);

    assert.equal(item(get('spesi-calculator'), 'Risk of death within 30 days'), 'Low (0 points)');
    assert.equal(get('spesi-calculator', { sbp: true }).interpretation.level, 'high');

    assert.equal(get('sirs-criteria-calculator', { hr: true }).interpretation.level, 'normal');
    assert.equal(get('sirs-criteria-calculator', { hr: true, wbc: true }).primary.value, '2 of 4');
    assert.equal(get('sirs-criteria-calculator', { hr: true, wbc: true }).interpretation.level, 'caution');

    assert.equal(item(get('padua-prediction-score-calculator', { cancer: true }), 'Risk of VTE'), 'Low (below 4)');
    assert.equal(item(get('padua-prediction-score-calculator', { cancer: true, age: true }), 'Risk of VTE'), 'High (4 or more)');
    const allPadua = Object.fromEntries(getCalculator('padua-prediction-score-calculator')!.inputs.map((i) => [i.id, true]));
    assert.equal(get('padua-prediction-score-calculator', allPadua).primary.value, '20');

    const ottawa = (values: Record<string, boolean>) => get('ottawa-ankle-rules-calculator', values).primary.value;
    assert.equal(ottawa({ anklePain: true }), 'Not required');
    assert.equal(ottawa({ lateral: true }), 'Not required', 'tenderness without pain in the zone');
    assert.equal(ottawa({ anklePain: true, medial: true }), 'Ankle series');
    assert.equal(ottawa({ footPain: true, weight: true }), 'Foot series');
    assert.equal(ottawa({ footPain: true, navicular: true }), 'Foot series');
    assert.equal(ottawa({ anklePain: true, footPain: true, weight: true }), 'Ankle and foot series');

    assert.equal(get('canadian-ct-head-rule-calculator').primary.value, 'Not required');
    assert.equal(get('canadian-ct-head-rule-calculator', { mechanism: true }).interpretation.level, 'caution');
    assert.equal(get('canadian-ct-head-rule-calculator', { age: true, amnesia: true }).interpretation.level, 'high');
    assert.equal(item(get('canadian-ct-head-rule-calculator', { age: true, amnesia: true }), 'High-risk findings'), '1 of 5');

    const westley = (values: Record<string, string>) => item(get('westley-croup-score-calculator', values), 'Severity');
    // Bands of Johnson 2014 (BMJ Clin Evid): 0–2, 3–5, 6–11, 12 or more.
    assert.equal(westley({ stridor: '2' }), 'Mild (0–2)');
    assert.equal(westley({ stridor: '2', retractions: '1' }), 'Moderate (3–5)');
    assert.equal(westley({ stridor: '2', retractions: '3' }), 'Moderate (3–5)', '5');
    assert.equal(westley({ stridor: '2', retractions: '3', air: '1' }), 'Severe (6–11)', '6');
    assert.equal(westley({ cyanosis: '5', consciousness: '5', stridor: '1' }), 'Severe (6–11)', '11');
    assert.equal(westley({ cyanosis: '5', consciousness: '5', stridor: '2' }), 'Impending respiratory failure (12–17)');
    assert.ok(get('westley-croup-score-calculator').notes.some((n: string) => /cut-offs differ/.test(n)));

    assert.equal(get('audit-c-calculator', { q1: '0', q2: '4', q3: '4' }).primary.value, '0', 'never drinks: questions 2 and 3 score 0');
    assert.equal(item(get('audit-c-calculator', { q1: '2', q2: '1' }), 'Screen'), 'Negative (below 4)');
    assert.equal(item(get('audit-c-calculator', { q1: '2', q2: '1', sex: 'female' }), 'Screen'), 'Positive (3 or more)');
    assert.equal(item(get('audit-c-calculator', { q1: '4', q2: '4', q3: '4' }), 'Screen'), 'Positive (4 or more)');

    const corrected = get('corrected-age-calculator', { birth: '2026-01-01', gaWeeks: '32', on: '2026-07-01' });
    assert.equal(corrected.primary.label, 'Corrected age');
    assert.equal(corrected.primary.value, '4 months 5 days');
    assert.equal(item(corrected, 'Chronological age'), '6 months 0 days (25 weeks 6 days)');
    const neonate = get('corrected-age-calculator', { birth: '2026-01-01', gaWeeks: '28', on: '2026-02-01' });
    assert.equal(neonate.primary.label, 'Postmenstrual age');
    assert.equal(neonate.primary.value, '32 weeks 3 days');
    assert.match(neonate.interpretation.text, /26 Mar 2026/);
    assert.match(get('corrected-age-calculator', { birth: '2026-01-01', gaWeeks: '39', on: '2026-03-01' }).interpretation.text, /^Born at term/);
    assert.match(get('corrected-age-calculator', { birth: '2026-01-01', on: '2025-12-01' }).error, /before the date of birth/);
    assert.match(get('corrected-age-calculator', { birth: '' }).error, /date of birth/);
    assert.match(get('corrected-age-calculator', { birth: '2026-01-01', gaWeeks: '32.5', on: '2026-07-01' }).error, /completed weeks/);

    assert.equal(get('mifflin-st-jeor-calculator').primary.value, '1,289');
    assert.ok(!get('mifflin-st-jeor-calculator').notes.some((n: string) => /outside the ages/.test(n)));
    assert.ok(get('mifflin-st-jeor-calculator', { age: '80' }).notes.some((n: string) => /outside the ages/.test(n)), 'derived at 19–78');
    assert.equal(get('urine-anion-gap-calculator').primary.value, '-30');
    assert.equal(get('urine-anion-gap-calculator').interpretation.level, 'info');
    assert.equal(get('urine-anion-gap-calculator', { na: '60', k: '40', cl: '90' }).interpretation.level, 'caution');

    assert.equal(get('rox-index-calculator').primary.value, '5.48');
    assert.equal(get('rox-index-calculator').interpretation.level, 'normal');
    assert.equal(get('rox-index-calculator', { spo2: '88', fio2: '100', rr: '30', hours: '6' }).interpretation.level, 'high', '2.93 < 3.47');
    assert.equal(get('rox-index-calculator', { spo2: '88', fio2: '100', rr: '30', hours: '2' }).interpretation.level, 'caution', '2.85 ≤ 2.93 < 4.88');
    assert.match(get('rox-index-calculator', { fio2: '0.6' }).error, /between 21 and 100/, 'FiO₂ as a fraction is refused');
});

test('PHQ-9 and GAD-7: published wording, every band boundary, the item-9 safety prompt and the helpline', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const run = (slug: string, prefix: string, points: number[]): any => {
        const def = getCalculator(slug)!;
        return runCalculator(def, { ...def.defaults, ...Object.fromEntries(points.map((p, i) => [`${prefix}${i + 1}`, String(p)])) });
    };
    const phq = (points: number[]) => run('phq-9-calculator', 'phq', points);
    const gad = (points: number[]) => run('gad-7-calculator', 'gad', points);
    const phqDef = getCalculator('phq-9-calculator')!;
    const gadDef = getCalculator('gad-7-calculator')!;
    assert.equal(phqDef.inputs.length, 9);
    assert.equal(gadDef.inputs.length, 7);
    assert.match(phqDef.inputs[8].label, /^Thoughts that you would be better off dead or of hurting yourself in some way$/);
    assert.match(gadDef.inputs[0].label, /^Feeling nervous, anxious or on edge$/);
    assert.equal(phqDef.inputs[0].help, 'Over the last 2 weeks, how often have you been bothered by the following problems?');

    for (const [points, band] of [
        [[1, 1, 1, 1, 0, 0, 0, 0, 0], 'None to minimal (0–4)'], [[1, 1, 1, 1, 1, 0, 0, 0, 0], 'Mild (5–9)'],
        [[2, 2, 2, 2, 1, 0, 0, 0, 0], 'Mild (5–9)'], [[2, 2, 2, 2, 2, 0, 0, 0, 0], 'Moderate (10–14)'],
        [[3, 3, 3, 3, 2, 0, 0, 0, 0], 'Moderate (10–14)'], [[3, 3, 3, 3, 3, 0, 0, 0, 0], 'Moderately severe (15–19)'],
        [[3, 3, 3, 3, 3, 3, 1, 0, 0], 'Moderately severe (15–19)'], [[3, 3, 3, 3, 3, 3, 2, 0, 0], 'Severe (20–27)'],
    ] as [number[], string][]) {
        assert.equal(phq(points).items[0].value, band, points.join(''));
    }
    assert.equal(phq([3, 3, 3, 3, 3, 3, 3, 3, 3]).primary.value, '27');
    assert.match(phq([2, 2, 2, 2, 2, 0, 0, 0, 0]).interpretation.text, /10 or more needs a clinical assessment/);
    const calm = phq([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    assert.equal(calm.interpretation.level, 'normal');
    assert.ok(calm.notes.some((n: string) => /14416/.test(n)), 'the helpline is always shown');
    const selfHarm = phq([0, 0, 0, 0, 0, 0, 0, 0, 1]);
    assert.equal(selfHarm.interpretation.level, 'high', 'a positive item 9 is high whatever the total');
    assert.match(selfHarm.interpretation.text, /same-day assessment/);
    assert.match(selfHarm.notes[0], /Tele-MANAS .*14416 or 1800-89-14416.*112/);
    assert.equal(selfHarm.items[1].value, 'Positive: assess safety today');

    for (const [points, band] of [
        [[1, 1, 1, 1, 0, 0, 0], 'Minimal anxiety (0–4)'], [[1, 1, 1, 1, 1, 0, 0], 'Mild anxiety (5–9)'],
        [[2, 2, 2, 2, 2, 0, 0], 'Moderate anxiety (10–14)'], [[3, 3, 3, 3, 2, 0, 0], 'Moderate anxiety (10–14)'],
        [[3, 3, 3, 3, 3, 0, 0], 'Severe anxiety (15–21)'],
    ] as [number[], string][]) {
        assert.equal(gad(points).items[0].value, band, points.join(''));
    }
    assert.equal(gad([3, 3, 3, 3, 3, 3, 3]).primary.value, '21');
    assert.match(gad([2, 2, 2, 2, 2, 0, 0]).interpretation.text, /further evaluation is recommended/);
    assert.doesNotMatch(gad([1, 1, 1, 1, 1, 0, 0]).interpretation.text, /further evaluation/);

    const rel = (post: Parameters<typeof relatedToolsForPost>[0]) => relatedToolsForPost(post).map((t) => t.slug);
    assert.deepEqual(rel({ title: 'Psychiatry: common disorders', category: 'Subject Prep' }), ['phq-9-calculator', 'gad-7-calculator']);
    assert.ok(!rel({ title: 'ST depression on the ECG', category: 'Medicine' }).includes('phq-9-calculator'), 'ST depression is not a mood disorder');
});

test('the backend accepts feedback for exactly the tools of the catalog (blog_engine/tool_catalog.py)', () => {
    const source = readFileSync(path.join(FRONTEND, '..', 'backend', 'blog_engine', 'tool_catalog.py'), 'utf8');
    const block = (name: string) => {
        const m = source.match(new RegExp(`${name} = frozenset\\(\\{([^}]*)\\}\\)`));
        assert.ok(m, name);
        return [...m![1].matchAll(/"([a-z0-9-]+)"/g)].map((x) => x[1]).sort();
    };
    assert.deepEqual(block('CALCULATOR_SLUGS'), CALCULATORS.map((c) => c.slug).sort(), 'calculators: update tool_catalog.py');
    assert.deepEqual(block('CMS_TOOL_SLUGS'), CMS_TOOLS.map((t) => t.slug).sort(), 'UPSC CMS tools: update tool_catalog.py');
});

test('the sitemap lists /tools and every calculator; the footer links only existing tools', () => {
    const sitemap = readFileSync(path.join(FRONTEND, 'src', 'app', 'sitemap.ts'), 'utf8');
    assert.match(sitemap, /CALCULATOR_SLUGS\.map\(\(slug\) => \(\{ path: `\/tools\/\$\{slug\}`/);
    assert.match(sitemap, /\{ path: '\/tools', priority/);
    const footer = readFileSync(path.join(FRONTEND, 'src', 'components', 'Footer.tsx'), 'utf8');
    for (const [, slug] of footer.matchAll(/href: '\/tools\/([a-z0-9-]+)'/g)) assert.ok(toolCard(slug), `footer links /tools/${slug}`);
});
