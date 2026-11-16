/**
 * "Practise this calculation" (src/lib/medcalc/practiceCases.ts, components/tools/CalcPractice): every generator
 * makes cases the calculator can compute, the answers parse, and the checker's tolerance is sensible.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/practice-cases.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRACTICE_CASES, isCloseEnough, parseAnswer, seededRng, withUnit } from '../../src/lib/medcalc/practiceCases.ts';
import { getCalculator, runCalculator } from '../../src/lib/medcalc/registry.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('every generator makes computable cases with a numeric answer (300 seeds each)', () => {
    assert.ok(Object.keys(PRACTICE_CASES).length >= 15);
    for (const [slug, make] of Object.entries(PRACTICE_CASES)) {
        const def = getCalculator(slug);
        assert.ok(def, `${slug} is a calculator`);
        let computed = 0;
        for (let seed = 1; seed <= 300; seed += 1) {
            const c = make(seededRng(seed));
            assert.ok(c.prompt.length > 20 && c.prompt.endsWith('?'), `${slug}: prompt`);
            const result = runCalculator(def!, { ...def!.defaults, ...c.values });
            assert.ok(result && !('error' in result), `${slug} seed ${seed}: ${result && 'error' in result ? result.error : 'no result'}`);
            const answer = c.answerFrom ? c.answerFrom(result as never) : (result as { primary: { value: string } }).primary.value;
            assert.ok(Number.isFinite(parseAnswer(answer)), `${slug} seed ${seed}: answer ${answer}`);
            computed += 1;
        }
        assert.equal(computed, 300);
    }
});

test('the generator is reproducible and varies its numbers', () => {
    const a = PRACTICE_CASES['anion-gap-calculator'](seededRng(42));
    const b = PRACTICE_CASES['anion-gap-calculator'](seededRng(42));
    assert.deepEqual(a, b);
    const prompts = new Set(Array.from({ length: 20 }, (_, i) => PRACTICE_CASES['bmi-calculator'](seededRng(i + 1)).prompt));
    assert.ok(prompts.size > 15);
    const kinds = new Set(Array.from({ length: 60 }, (_, i) => String(PRACTICE_CASES['vital-statistics-calculator'](seededRng(i + 1)).values.type)));
    assert.deepEqual([...kinds].sort(), ['cbr', 'cfr', 'imr', 'mmr', 'sar']);
});

test('answers parse and the checker allows rounding but not mistakes', () => {
    assert.equal(parseAnswer('1,234.5'), 1234.5);
    assert.equal(parseAnswer('12.5%'), 12.5);
    assert.equal(parseAnswer('26 mmHg'), 26);
    assert.equal(parseAnswer('+0.23'), 0.23);
    assert.ok(Number.isNaN(parseAnswer('–')));
    assert.ok(isCloseEnough(101.9, 100));
    assert.ok(!isCloseEnough(103, 100));
    assert.ok(isCloseEnough(0.31, 0.29));
    assert.ok(!isCloseEnough(0.4, 0.29));
    assert.ok(isCloseEnough(1.75, 1.8), 'an exact answer beside a rounded one is not lost to floating point');
    assert.ok(!isCloseEnough(1.7, 1.8));
    assert.ok(!isCloseEnough(NaN, 1));
    assert.equal(withUnit('26 mmHg', 'mmHg'), '26 mmHg');
    assert.equal(withUnit('12.5%', '%'), '12.5%');
    assert.equal(withUnit('30', 'per 1,000 live births'), '30 per 1,000 live births');
    // Winter's answer is the centre of the range, read from the result's items
    const w = PRACTICE_CASES['winters-formula-calculator'](seededRng(3));
    const def = getCalculator('winters-formula-calculator')!;
    const res = runCalculator(def, { ...def.defaults, ...w.values });
    assert.equal(parseAnswer(w.answerFrom!(res as never)), 1.5 * Number(w.values.hco3) + 8);
});

test('the added generators: 31 tools, answers that match the textbook formula', () => {
    assert.ok(Object.keys(PRACTICE_CASES).length >= 31);
    const solve = (slug: string, seed: number) => {
        const c = PRACTICE_CASES[slug](seededRng(seed));
        const def = getCalculator(slug)!;
        const res = runCalculator(def, { ...def.defaults, ...c.values });
        return { c, answer: parseAnswer(c.answerFrom ? c.answerFrom(res as never) : (res as { primary: { value: string } }).primary.value) };
    };
    for (let seed = 1; seed <= 40; seed += 1) {
        // Wald lower limit: p - 1.96 * sqrt(p(1 - p) / n), in per cent
        const ci = solve('confidence-interval-proportion-calculator', seed);
        const p = Number(ci.c.values.x) / Number(ci.c.values.n);
        assert.ok(isCloseEnough(ci.answer, 100 * (p - 1.96 * Math.sqrt((p * (1 - p)) / Number(ci.c.values.n)))), `CI seed ${seed}`);
        // Delta ratio: (AG - 12) / (24 - HCO3)
        const dr = solve('delta-ratio-calculator', seed);
        const v = dr.c.values;
        const ag = Number(v.na) - Number(v.cl) - Number(v.hco3);
        assert.ok(isCloseEnough(dr.answer, (ag - 12) / (24 - Number(v.hco3))), `delta ratio seed ${seed}`);
        // Post-test probability from the odds: pre/(1 - pre) * LR, back to a probability
        const pt = solve('post-test-probability-calculator', seed);
        const pre = Number(pt.c.values.pretest) / 100;
        const odds = (pre / (1 - pre)) * Number(pt.c.values.lr);
        assert.ok(isCloseEnough(pt.answer, (100 * odds) / (1 + odds)), `post-test seed ${seed}`);
        // SAAG is always positive: ascitic albumin below serum albumin
        const saag = solve('saag-calculator', seed);
        assert.ok(Number(saag.c.values.ascites) < Number(saag.c.values.serum) && saag.answer > 0, `SAAG seed ${seed}`);
    }
    // Pack-years and the ECG rules a student does in their head
    const pack = solve('pack-years-calculator', 7);
    // the tool shows one decimal (1.75 → 1.8); the checker accepts both
    assert.ok(isCloseEnough(pack.answer, (Number(pack.c.values.perDay) / 20) * Number(pack.c.values.years)));
    for (let seed = 1; seed <= 20; seed += 1) {
        const ecg = solve('ecg-heart-rate-calculator', seed);
        const n = Number(ecg.c.values.value);
        assert.ok(isCloseEnough(ecg.answer, ecg.c.values.method === 'large' ? 300 / n : 1500 / n), `ECG seed ${seed}`);
    }
});

test('tool pages show the practice card (it renders nothing for tools without cases)', () => {
    const page = readFileSync(path.join(FRONTEND, 'src', 'app', 'tools', '[slug]', 'page.tsx'), 'utf8');
    assert.match(page, /<CalcPractice slug=\{slug\} \/>/);
    const card = readFileSync(path.join(FRONTEND, 'src', 'components', 'tools', 'CalcPractice.tsx'), 'utf8');
    assert.match(card, /if \(!PRACTICE_CASES\[slug\]\) return null;/);
    assert.doesNotMatch(card, /useEffect/, 'starts on a click: the server and browser render the same HTML');
});
