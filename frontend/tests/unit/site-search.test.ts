/**
 * Site search (/search, lib/siteSearch.ts): queries are normalised the way students type them, results rank the
 * obvious match first, every listed page exists, results pages are noindex, and the search is reachable from the
 * public nav and the footer.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/site-search.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    SITE_PAGES,
    articleDocs,
    diagramDocs,
    groupHits,
    queryWords,
    searchSite,
    toolDocs,
    words,
} from '../../src/lib/siteSearch.ts';
import { isPublicNavPath } from '../../src/components/publicNavRoutes.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');

const POSTS = [
    { slug: 'deep-dive-tuberculosis', title: 'Tuberculosis: a deep dive', description: 'Diagnosis and the national programme.', excerpt: '', category: 'Subject Prep', subcategory: 'Medicine', tags: ['tuberculosis', 'ntep'] },
    { slug: 'paediatrics-growth-milestones-upsc-cms', title: 'Growth and developmental milestones', description: 'Milestones for paediatrics revision.', excerpt: '', category: 'Subject Prep', subcategory: 'Paediatrics', tags: ['paediatrics'] },
];
const DOCS = [...SITE_PAGES, ...toolDocs(), ...diagramDocs(), ...articleDocs(POSTS)];
const top = (q: string) => searchSite(DOCS, q)[0];

test('queries are read the way students type them', () => {
    assert.deepEqual(queryWords('What is the anemia approach?'), ['anaemia', 'approach']);
    assert.deepEqual(words("Light's criteria calculators"), ['light', 'criteria', 'calculator']);
    assert.deepEqual(queryWords('pediatric EKG'), ['paediatric', 'ecg']);
    assert.equal(queryWords('the of and').length, 0);
    assert.equal(queryWords('one two three four five six seven eight nine ten').length, 8, 'at most eight words');
    assert.deepEqual(queryWords('x '.repeat(60) + 'sepsis'), [], 'only the first 100 characters are read');
});

test('the obvious match ranks first', () => {
    assert.equal(top('anion gap').href, '/tools/anion-gap-calculator');
    assert.equal(top("light's criteria").href, '/tools/lights-criteria-calculator');
    assert.equal(top('UPSC CMS cut-off').href, '/cms/cutoff');
    assert.equal(top('cms exam pattern').href, '/cms/exam-pattern');
    assert.equal(top('government doctor openings').href, '/government-doctor-jobs/openings');
    assert.equal(top('tuberculosis').href, '/blog/deep-dive-tuberculosis');
    assert.equal(top('pediatric milestones').href, '/blog/paediatrics-growth-milestones-upsc-cms');
});

test('a stray word does not empty the results, but nonsense finds nothing', () => {
    assert.equal(top('anion gap xyzzy').href, '/tools/anion-gap-calculator');
    assert.deepEqual(searchSite(DOCS, 'xyzzy plugh'), []);
    assert.deepEqual(searchSite(DOCS, ''), []);
});

test('results group in a fixed order and diagrams link to their place on /diagrams', () => {
    const groups = groupHits(searchSite(DOCS, 'ecg'));
    const kinds = groups.map((g) => g.kind);
    assert.ok(kinds.includes('tool') && kinds.includes('diagram'), kinds.join());
    assert.deepEqual(kinds, [...kinds].sort((a, b) => ['page', 'tool', 'article', 'diagram'].indexOf(a) - ['page', 'tool', 'article', 'diagram'].indexOf(b)));
    for (const doc of diagramDocs()) assert.match(doc.href, /^\/diagrams#[a-z0-9-]+$/);
});

test('every listed page exists, and every tool links to its own page', () => {
    for (const page of SITE_PAGES) {
        const file = path.join(FRONTEND, 'src', 'app', ...page.href.split('/').filter(Boolean), 'page.tsx');
        assert.ok(existsSync(file), `${page.href} has no page`);
        assert.ok(page.description.length > 20 && page.description.length <= 160, page.href);
    }
    const hrefs = new Set();
    for (const tool of toolDocs()) {
        assert.match(tool.href, /^\/tools\/[a-z0-9-]+$/);
        assert.ok(!hrefs.has(tool.href), `${tool.href} twice`);
        hrefs.add(tool.href);
    }
});

test('the results page is noindex, uses a plain GET form and only published articles', () => {
    const page = read('src', 'app', 'search', 'page.tsx');
    assert.match(page, /noindex: true/);
    assert.match(page, /<form role="search" action=\{PATH\} method="get"/);
    assert.match(page, /name="q"/);
    assert.match(page, /await loadBlogCatalog\(\)/);
    assert.ok(isPublicNavPath('/search'));
    for (const p of ['/daily-question', '/diagrams', '/corrections']) assert.ok(isPublicNavPath(p), p);
    assert.match(read('src', 'components', 'PublicNav.tsx'), /href="\/search"/);
    assert.match(read('src', 'components', 'Footer.tsx'), /href: '\/search'/);
});
