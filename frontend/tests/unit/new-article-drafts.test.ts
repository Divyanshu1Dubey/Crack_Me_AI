/**
 * New researched articles (backend blog_engine.new_drafts): their text arrives as a proposal on an unpublished
 * draft. The revisions page tells new articles from rewrites, starts from an honest history note, never links an
 * unpublished draft as a live article, and says the post still has to be published after review.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/new-article-drafts.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultApplyNote } from '../../src/lib/blogEditorial.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');

test('the history note says whether the text is new and whether AI-assisted research was used', () => {
    assert.match(defaultApplyNote({ ai_assisted: true, is_new_article: true }), /^Article written with AI-assisted research/);
    assert.equal(defaultApplyNote({ ai_assisted: false, is_new_article: true }), 'First version of the article, with references.');
    assert.match(defaultApplyNote({ ai_assisted: true }), /^Article rewritten and expanded with AI-assisted research/);
    assert.equal(defaultApplyNote({ ai_assisted: false, is_new_article: false }), 'Article rewritten and expanded, with references.');
});

test('the revisions page filters by kind and never treats a draft as live', () => {
    const page = read('src', 'app', 'admin', 'blog', 'revisions', 'page.tsx');
    assert.match(page, /kind: kind \|\| undefined/);
    assert.match(page, /\{ value: 'new', label: 'New articles' \}/);
    assert.match(page, /defaultApplyNote\(res\.data\)/);
    assert.match(page, /row\.is_new_article \?/);
    assert.match(page, /\{detail\.post_is_published \? \(/, 'the Live article link only for a published post');
    assert.match(page, /still an unpublished draft: publish it from Blog posts after its review/);
});
