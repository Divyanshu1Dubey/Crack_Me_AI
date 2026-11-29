/**
 * Central government pay (src/lib/centralPay.ts) for the UPSC CMS salary pages: the official rates as checked on
 * 2026-11-29, gross pay worked out by hand, and the outdated figures the pages used to state.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/central-pay.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    DA, HRA_RATES, NPA, PAY_LEVEL_ENTRY, TRANSPORT_ALLOWANCE, basicAfterYears, grossMonthlyPay, npaFor, rupees,
} from '../../src/lib/centralPay.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');

test('the rates are the official ones as checked (DA 63% from 1 July 2026; HRA 30/20/10; NPA 20% within ₹2,37,500)', () => {
    assert.equal(DA.rate, 0.63);
    assert.equal(DA.from, '1 July 2026');
    assert.match(DA.source.url, /^https:\/\/www\.pib\.gov\.in\/PressReleasePage\.aspx\?PRID=2329485$/);
    assert.deepEqual(HRA_RATES, { X: 0.30, Y: 0.20, Z: 0.10 });
    assert.deepEqual(TRANSPORT_ALLOWANCE, { higherCities: 7200, elsewhere: 3600 });
    assert.equal(NPA.rate, 0.20);
    assert.equal(NPA.ceiling, 237500);
    assert.deepEqual(PAY_LEVEL_ENTRY, { '10': 56100, '11': 67700, '12': 78800, '13': 123100 });
});

test('gross monthly pay, worked by hand', () => {
    // Level 10 entry, NPA, X city, higher transport allowance:
    // 56,100 + 11,220 + 63% of 67,320 (42,411.6) + 30% of 56,100 (16,830) + 7,200 × 1.63 (11,736) = 1,38,297.6
    assert.deepEqual(grossMonthlyPay({ basic: 56100, city: 'X', higherTransportCity: true, withNpa: true }),
        { basic: 56100, npa: 11220, da: 42412, hra: 16830, transport: 11736, total: 138298 });
    // Z city, the other transport rate: 56,100 + 11,220 + 42,411.6 + 5,610 + 3,600 × 1.63 (5,868) = 1,21,209.6
    assert.equal(grossMonthlyPay({ basic: 56100, city: 'Z', higherTransportCity: false, withNpa: true }).total, 121210);
    assert.equal(grossMonthlyPay({ basic: 56100, city: 'X', higherTransportCity: true, withNpa: true, governmentHousing: true }).hra, 0);
    // Without NPA, DA is on basic pay only: 63% of 56,100 = 35,343.
    assert.equal(grossMonthlyPay({ basic: 56100, city: 'Y', higherTransportCity: false, withNpa: false }).da, 35343);
});

test('NPA stops at the ceiling; increments are 3% a year, rounded to ₹100', () => {
    assert.equal(npaFor(56100), 11220);
    assert.equal(npaFor(200000), 37500, 'basic pay plus NPA may not exceed ₹2,37,500');
    assert.equal(npaFor(240000), 0);
    assert.equal(basicAfterYears(56100, 0), 56100);
    assert.equal(basicAfterYears(56100, 1), 57800);
    assert.equal(rupees(138298), '₹1,38,298');
});

test('the salary pages state the current rates, not the outdated ones', () => {
    for (const file of [['src', 'app', 'cms', 'salary', 'page.tsx'], ['src', 'app', 'tools', 'upsc-cms-salary-calculator', 'page.tsx'],
        ['src', 'app', 'tools', 'upsc-cms-salary-calculator', 'SalaryCalculator.tsx']]) {
        const source = read(...file);
        const name = file.join('/');
        assert.ok(source.includes("from '@/lib/centralPay'"), `${name} reads the rates from lib/centralPay.ts`);
        // 46% DA, 24/16/8% HRA, a ₹500 "medical allowance", DGHS at "Level 17" or "Secretary-level" had no current source.
        assert.doesNotMatch(source, /46%|0\.46|24-30%|8-24%|0\.24|Medical Allowance|medical: 500|Level 17|Secretary-level/, name);
        // ADMO is the Railways' entry post through CMS, not a Level 12 promotion.
        assert.doesNotMatch(source, /ADMO[^'\n]{0,40}Level 12|Level 12 \(ADMO/, name);
    }
});
