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
import { CALCULATORS, CATEGORIES, getCalculator, pubmedUrl, runCalculator } from '../../src/lib/medcalc/registry.ts';
import { CMS_TOOLS, toolCard, toolCards } from '../../src/lib/medcalc/catalog.ts';
import { relatedToolsForPost } from '../../src/lib/medcalc/blogLinks.ts';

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

test('the sitemap lists /tools and every calculator; the footer links only existing tools', () => {
    const sitemap = readFileSync(path.join(FRONTEND, 'src', 'app', 'sitemap.ts'), 'utf8');
    assert.match(sitemap, /CALCULATOR_SLUGS\.map\(\(slug\) => \(\{ path: `\/tools\/\$\{slug\}`/);
    assert.match(sitemap, /\{ path: '\/tools', priority/);
    const footer = readFileSync(path.join(FRONTEND, 'src', 'components', 'Footer.tsx'), 'utf8');
    for (const [, slug] of footer.matchAll(/href: '\/tools\/([a-z0-9-]+)'/g)) assert.ok(toolCard(slug), `footer links /tools/${slug}`);
});
