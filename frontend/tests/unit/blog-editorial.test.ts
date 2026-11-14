/**
 * The blog's editorial workflow on the frontend: the option lists mirror backend/blog_engine/editorial_options.py,
 * the status rules match the backend's, a medical review is read only from a well-formed API value, and the
 * article page carries the feedback, progress and save features.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/blog-editorial.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    ARTICLE_TYPES, EDITORIAL_STATUSES, FEEDBACK_COMMENT_MAX, FEEDBACK_REASONS, LIVE_STATUSES,
    articleTypeLabel, medicalReviewFromRecord, statusChoices, syncedStatus,
} from '../../src/lib/blogEditorial.ts';
import { postFromRecord, reviewerFromRecord } from '../../src/lib/blog.ts';
import { parseSavedArticles, toggleSavedArticle } from '../../src/lib/savedArticles.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');
const backend = read('backend/blog_engine/editorial_options.py');

function pyPairs(name: string): string[] {
    // The lists hold quoted values and tuples only: the first ']' closes the list (one-line lists included).
    const block = backend.match(new RegExp(`${name} = \\[([\\s\\S]*?)\\]`));
    assert.ok(block, name);
    return [...block![1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

test('the option lists are the backend lists', () => {
    assert.deepEqual(EDITORIAL_STATUSES.flatMap((s) => [s.value, s.label]), pyPairs('EDITORIAL_STATUS_CHOICES'));
    assert.deepEqual(ARTICLE_TYPES.flatMap((t) => [t.value, t.label]), pyPairs('ARTICLE_TYPE_CHOICES'));
    assert.deepEqual(FEEDBACK_REASONS.flatMap((r) => [r.value, r.label]), pyPairs('FEEDBACK_REASON_CHOICES'));
    assert.deepEqual(LIVE_STATUSES, pyPairs('LIVE_STATUSES'));
    assert.match(backend, new RegExp(`FEEDBACK_COMMENT_MAX = ${FEEDBACK_COMMENT_MAX}\\b`));
    assert.equal(EDITORIAL_STATUSES.length, 9);
    assert.equal(ARTICLE_TYPES.length, 20);
});

test('status choices follow the publish state; Medically reviewed only with a current review', () => {
    assert.deepEqual(statusChoices(true, false).map((s) => s.value), ['published', 'needs_update']);
    const unpublished = statusChoices(false, false).map((s) => s.value);
    assert.ok(!unpublished.includes('medically_reviewed'));
    assert.ok(!unpublished.includes('published'));
    assert.ok(unpublished.includes('archived'));
    assert.ok(statusChoices(false, true).some((s) => s.value === 'medically_reviewed'));
    assert.equal(syncedStatus(true, 'draft'), 'published');
    assert.equal(syncedStatus(false, 'needs_update'), 'draft');
    assert.equal(syncedStatus(false, 'source_verified'), 'source_verified');
    assert.equal(articleTypeLabel('revision_notes'), 'Revision notes');
    assert.equal(articleTypeLabel('nonsense'), '');
});

test('a medical review is read only from a complete API value', () => {
    assert.equal(medicalReviewFromRecord(null), undefined);
    assert.equal(medicalReviewFromRecord({ name: 'Dr A' }), undefined); // no date
    assert.equal(medicalReviewFromRecord({ name: '', reviewed_on: '2026-11-10' }), undefined);
    const review = medicalReviewFromRecord({
        slug: 'dr-a', name: 'Dr A', qualifications: 'MBBS, MD', specialty: 'Medicine', registration: '',
        profile_url: 'javascript:alert(1)', reviewed_on: '2026-11-10',
    });
    assert.equal(review?.name, 'Dr A');
    assert.equal(review?.profileUrl, ''); // only https links
});

test('posts from the API carry the type, AI disclosure, review and revision kinds', () => {
    const base = { slug: 'x', title: 'X', body: 'b', date_published: '2026-10-01' };
    const plain = postFromRecord(base)!;
    assert.equal(plain.medicalReview, undefined);
    assert.equal(plain.aiAssisted, undefined);
    const post = postFromRecord({
        ...base, article_type: 'disease_guide', ai_assisted: true,
        medical_review: { slug: 'dr-a', name: 'Dr A', reviewed_on: '2026-11-10' },
        revision_log: [{ date: '2026-11-01', note: 'Fixed a dose.', kind: 'correction' },
            { date: '2026-11-02', note: 'Odd kind.', kind: 'made-up' }],
    })!;
    assert.equal(post.articleType, 'disease_guide');
    assert.equal(post.aiAssisted, true);
    assert.equal(post.medicalReview?.reviewedOn, '2026-11-10');
    assert.deepEqual(post.revisionLog, [{ date: '2026-11-01', note: 'Fixed a dose.', kind: 'correction' },
        { date: '2026-11-02', note: 'Odd kind.' }]);
    // A reviewer profile the API did not mark public is never shown.
    assert.equal(reviewerFromRecord({ slug: 'dr-a', name: 'Dr A', is_public: false }), null);
    assert.equal(reviewerFromRecord({ slug: 'dr-a', name: 'Dr A', is_public: true, reviewed_posts: [] })?.name, 'Dr A');
});

test('saved articles: malformed storage is ignored, newest first, no duplicates', () => {
    assert.deepEqual(parseSavedArticles('not json'), []);
    assert.deepEqual(parseSavedArticles('[{"slug":"Bad Slug","title":"x"}]'), []);
    const a = { slug: 'a', title: 'A', savedAt: '2026-11-01' };
    const b = { slug: 'b', title: 'B', savedAt: '2026-11-02' };
    const list = toggleSavedArticle(toggleSavedArticle([], a, true), b, true);
    assert.deepEqual(list.map((x) => x.slug), ['b', 'a']);
    assert.deepEqual(toggleSavedArticle(list, a, true).map((x) => x.slug), ['a', 'b']);
    assert.deepEqual(toggleSavedArticle(list, a, false).map((x) => x.slug), ['b']);
});

test('the article page has feedback, reading progress, save, and honest review wording', () => {
    const layout = read('frontend/src/components/BlogPostLayout.tsx');
    assert.match(layout, /<ArticleFeedback slug=\{post\.slug\} \/>/);
    assert.match(layout, /<ReadingProgress targetId="post-body" \/>/);
    assert.match(layout, /<SaveArticleButton slug=\{post\.slug\} title=\{post\.title\} \/>/);
    assert.doesNotMatch(layout, /Every clinical claim in this article is anchored/);
    assert.match(layout, /href="#article-feedback"/);
    assert.doesNotMatch(read('frontend/src/content/authors.ts'), /reviews every article for clinical accuracy/);
    // /blog/saved and /blog/reviewer are pages, never post slugs (frontend form and backend serializer).
    assert.match(read('frontend/src/app/admin/blog/blogForm.ts'), /'saved', 'reviewer'/);
    assert.match(read('backend/blog_engine/serializers.py'), /"saved", "reviewer"/);
});
