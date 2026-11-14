/**
 * The public corrections log (/corrections, lib/blog.ts loadCorrections / correctionsOf, lib/medcalc/corrections.ts),
 * the sources and images policy, and the admin "Review due" filter.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/corrections.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { correctionsOf } from '../../src/lib/blog.ts';
import { toolCard } from '../../src/lib/medcalc/catalog.ts';
import { TOOL_CORRECTIONS } from '../../src/lib/medcalc/corrections.ts';
import { blogListParams } from '../../src/app/admin/blog/blogForm.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');

test('the log keeps only "correction" lines, newest first', () => {
    const entries = correctionsOf([
        { slug: 'a-post', title: 'A', revisionLog: [
            { date: '2026-10-05', note: 'Corrected the cut-off.', kind: 'correction' },
            { date: '2026-10-09', note: 'Added a section.' },
            { date: '2026-10-10', note: 'Reviewed by a doctor.', kind: 'review' },
        ] },
        { slug: 'b-post', title: 'B', revisionLog: [{ date: '2026-11-01T08:00:00Z', note: 'Fixed a date.', kind: 'correction' }] },
        { slug: 'c-post', title: 'C' },
    ]);
    assert.deepEqual(entries, [
        { date: '2026-11-01', note: 'Fixed a date.', slug: 'b-post', title: 'B' },
        { date: '2026-10-05', note: 'Corrected the cut-off.', slug: 'a-post', title: 'A' },
    ]);
});

test('tool corrections name real tools with a date and a note', () => {
    for (const c of TOOL_CORRECTIONS) {
        assert.match(c.date, /^\d{4}-\d{2}-\d{2}$/, c.slug);
        assert.ok(toolCard(c.slug), `${c.slug} is a tool`);
        assert.ok(c.note.trim().length > 20, `${c.slug}: note`);
    }
});

test('the corrections page never shows "none" when the log could not be read', () => {
    const page = read('src', 'app', 'corrections', 'page.tsx');
    assert.match(page, /export const revalidate = 300;/);
    assert.match(page, /await loadCorrections\(\)/);
    assert.match(page, /return null;/);
    assert.match(page, /rows\.length === 0 && articles !== null/);
    assert.match(page, /could not be loaded just now/);
    assert.match(read('src', 'app', 'sitemap.ts'), /\{ path: '\/corrections', priority/);
    assert.match(read('src', 'components', 'Footer.tsx'), /href: '\/corrections'/);
});

test('the editorial policy states the sources and image rules and links the log and the library', () => {
    const policy = read('src', 'app', 'editorial-policy', 'page.tsx');
    assert.match(policy, /<h3 id="images">Images and diagrams<\/h3>/);
    assert.match(policy, /A picture being\s+online does not make it free to reuse/);
    assert.match(policy, /never invent authors,\s+editions, page numbers or quotations/);
    assert.match(policy, /href="\/corrections"/);
    assert.match(policy, /href="\/diagrams"/);
});

test('the admin list asks for the posts due for review', () => {
    const base = { page: 1, pageSize: 20, search: '', status: '' as const, category: '', ordering: '' };
    assert.equal(blogListParams({ ...base, reviewDue: true }).review, 'due');
    assert.equal(blogListParams(base).review, undefined);
    const admin = read('src', 'app', 'admin', 'blog', 'page.tsx');
    assert.match(admin, /aria-pressed=\{reviewDueOnly\}/);
    assert.match(admin, /row\.review_due_on <= todayIso\(\)/);
});
