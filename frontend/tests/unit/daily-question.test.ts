/**
 * /daily-question (lib/dailyQuestion.ts, components/DailyQuestionCard.tsx, backend questions.views_daily): a valid
 * payload or nothing, a subject link the question bank resolves, the answer hidden until the reader acts, and no
 * explanation text on the public page.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/daily-question.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dailyFromRecord, subjectPracticeHref } from '../../src/lib/dailyQuestion.ts';
import { resolveSubjectParam } from '../../src/components/question/practiceData.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');
const RECORD = {
    date: '2026-11-14', id: 4242, year: 2024, subject: 'General Medicine', question: 'Drug of choice for absence seizures?',
    options: { A: 'Phenytoin', B: 'Ethosuximide', C: 'Carbamazepine', D: 'Phenobarbital' }, answer: 'B',
    answer_source: 'UPSC official answer key',
};

test('only a complete payload becomes a daily question', () => {
    const q = dailyFromRecord(RECORD)!;
    assert.equal(q.answer, 'B');
    assert.equal(q.options.B, 'Ethosuximide');
    assert.equal(dailyFromRecord({ ...RECORD, answer: 'E' }), null);
    assert.equal(dailyFromRecord({ ...RECORD, options: { A: 'x', B: 'y', C: 'z' } }), null);
    assert.equal(dailyFromRecord({ ...RECORD, date: 'today' }), null);
    assert.equal(dailyFromRecord({ ...RECORD, question: '' }), null);
    assert.equal(dailyFromRecord(null), null);
});

test('the practice link opens the same subject in the question bank', () => {
    const href = subjectPracticeHref('General Medicine');
    assert.equal(href, '/questions?exam=cms&subject=General%20Medicine');
    const subject = new URL(href, 'https://www.cracklabs.app').searchParams.get('subject')!;
    assert.equal(resolveSubjectParam(subject, [{ id: 7, name: 'General Medicine', count: 1 }]), 7);
    assert.equal(subjectPracticeHref(''), '/questions?exam=cms');
});

test('the page refreshes daily, hides the answer until the reader acts and shows no explanation', () => {
    const page = read('src', 'app', 'daily-question', 'page.tsx');
    assert.match(page, /export const revalidate = 3600;/);
    assert.match(page, /await loadDailyQuestion\(\)/);
    assert.match(page, /not available right now/);
    assert.doesNotMatch(page, /explanation/i);
    const card = read('src', 'components', 'DailyQuestionCard.tsx');
    assert.match(card, /const done = revealed \|\| picked !== null;/);
    assert.match(card, /\{done \? \(/);
    assert.match(card, /official answer key/);
    assert.match(read('src', 'app', 'sitemap.ts'), /\{ path: '\/daily-question', priority/);
    assert.match(read('src', 'components', 'Footer.tsx'), /href: '\/daily-question'/);
});
