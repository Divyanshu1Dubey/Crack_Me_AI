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

test('tool pages show the practice card (it renders nothing for tools without cases)', () => {
    const page = readFileSync(path.join(FRONTEND, 'src', 'app', 'tools', '[slug]', 'page.tsx'), 'utf8');
    assert.match(page, /<CalcPractice slug=\{slug\} \/>/);
    const card = readFileSync(path.join(FRONTEND, 'src', 'components', 'tools', 'CalcPractice.tsx'), 'utf8');
    assert.match(card, /if \(!PRACTICE_CASES\[slug\]\) return null;/);
    assert.doesNotMatch(card, /useEffect/, 'starts on a click: the server and browser render the same HTML');
});
