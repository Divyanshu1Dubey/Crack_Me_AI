/**
 * The question bank opens on a daily mix of years, papers and subjects (lib/questionOrder.ts; backend
 * questions/views.py daily_mix_key) instead of the newest-imported block ("2013 · Community Medicine" over and over),
 * with a Sort choice and a colour per subject on every card.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/question-order.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SORT, SORT_OPTIONS, sortParams, subjectAccent } from '../../src/lib/questionOrder.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');

test('the bank opens mixed; newest and oldest read the papers in question order', () => {
    assert.equal(DEFAULT_SORT, 'mixed');
    assert.deepEqual(SORT_OPTIONS.map((o) => o.value), ['mixed', 'newest', 'oldest']);
    assert.deepEqual(sortParams('mixed'), { order: 'mixed' });
    assert.deepEqual(sortParams('newest'), { ordering: '-year,paper,display_number' });
    assert.deepEqual(sortParams('oldest'), { ordering: 'year,paper,display_number' });
});

test('every subject keeps one colour, and subjects get different ones', () => {
    assert.equal(subjectAccent('Community Medicine'), subjectAccent('  community medicine '));
    assert.match(subjectAccent(null), /^#[0-9a-f]{6}$/);
    const colours = new Set(['General Medicine', 'Paediatrics', 'Surgery', 'Gynaecology & Obstetrics',
        'Community Medicine'].map(subjectAccent));
    assert.ok(colours.size >= 3, `only ${colours.size} colours for five subjects`);
});

test('the question bank sends the sort with every page and shows the choice', () => {
    const bank = read('src', 'components', 'question', 'ExamQuestionBank.tsx');
    // The first page and every later page ask for the same order (pages must not repeat or skip).
    assert.equal((bank.match(/Object\.assign\(params, sortParams\(sortOrder\)\);/g) || []).length, 2);
    assert.match(bank, /bookmarkedOnly, sortOrder\]\);/);
    assert.match(bank, /aria-label="Sort questions"/);
    // Past-year questions come first in the mix; the practice questions (year 0) are one click away.
    assert.match(bank, /<option value="0">Practice \(not PYQ\)<\/option>/);
    assert.match(bank, /const accent = subjectAccent\(q\.subject_name\);/);
    assert.match(bank, /style=\{\{ borderLeftColor: accent, borderLeftWidth: 3 \}\}/);
    // Exam mode keeps the paper's own order: it never asks for the mix.
    const examMode = bank.slice(bank.indexOf('// Exam-mode: load ALL questions'), bank.indexOf('collectPages<Question>('));
    assert.doesNotMatch(examMode, /sortParams|order: 'mixed'/);
});
