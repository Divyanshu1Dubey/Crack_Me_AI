/**
 * The digital library's shared helpers and wiring: record paths and ids, the question-bank subject mapping, licence
 * wording for every access status, and the library's place in the nav, sidebar, footer, site map and login gate.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/library.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
    ACCESS_INFO, LIBRARY_SUBJECTS, libraryResourcePath, librarySearchHref, librarySubjectFor, parseResourceId,
    slugifyTitle,
} from '@/lib/libraryShared';
import { isPublicNavPath } from '@/components/publicNavRoutes';

const SRC = join(process.cwd(), 'src');
const read = (path: string) => readFileSync(join(SRC, path), 'utf8');

test('record paths carry the id and a clean slug, and any slug resolves to the id', () => {
    assert.equal(libraryResourcePath({ id: 42, title: 'Pre-eclampsia: diagnosis & management (2024 update)' }),
        '/library/42-pre-eclampsia-diagnosis-management-2024-update');
    assert.equal(libraryResourcePath({ id: 7, title: '' }), '/library/7');
    assert.equal(slugifyTitle('Sjögren’s syndrome — a review'), 'sjogren-s-syndrome-a-review');
    assert.ok(slugifyTitle('x'.repeat(200)).length <= 70);
    assert.equal(parseResourceId('42-anything-at-all'), 42);
    assert.equal(parseResourceId('42'), 42);
    for (const bad of ['', 'abc', '0', '-3', '12abc', '99999999999']) assert.equal(parseResourceId(bad), null, bad);
});

test('search links drop empty filters and encode the rest', () => {
    assert.equal(librarySearchHref({}), '/library/search');
    assert.equal(librarySearchHref({ q: 'heart failure', category: 'book,chapter', page: undefined, downloadable: true, sort: '' }),
        '/library/search?q=heart+failure&category=book%2Cchapter&downloadable=1');
});

test('question-bank subjects map to library subjects, specialties before broad subjects', () => {
    const cases: [string, string | null][] = [
        ['Preventive & Social Medicine', 'community-medicine'],
        ['PSM', 'community-medicine'],
        ['General Medicine', 'general-medicine'],
        ['Medicine', 'general-medicine'],
        ['Surgery', 'general-surgery'],
        ['Orthopaedic Surgery', 'orthopaedics'],
        ['ENT', 'ent'],
        ['Obstetrics & Gynaecology', 'obstetrics-gynaecology'],
        ['Paediatrics', 'paediatrics'],
        ['Pediatrics', 'paediatrics'],
        ['Forensic Medicine', 'forensic-medicine'],
        ['Anaesthesia', 'anaesthesia'],
        ['Anesthesiology', 'anaesthesia'],
        ['Fundamentals of Nursing', 'nursing'],
        ['Research Methodology', 'research-methods'],
        ['Biostatistics', 'research-methods'],
        ['', null],
        ['General Knowledge', null],
    ];
    for (const [name, slug] of cases) assert.equal(librarySubjectFor(name), slug, name);
    const slugs = new Set(LIBRARY_SUBJECTS.map((s) => s.slug));
    assert.equal(slugs.size, 21);
    for (const [, slug] of cases) if (slug) assert.ok(slugs.has(slug), slug);
});

test('every access status explains what a learner may do, without promising a download it cannot give', () => {
    for (const [key, info] of Object.entries(ACCESS_INFO)) {
        assert.ok(info.label && info.explain.length > 30, key);
    }
    assert.match(ACCESS_INFO.open_access.explain, /link/i);
    assert.doesNotMatch(ACCESS_INFO.open_access.explain, /share it/i);
    assert.match(ACCESS_INFO.download.explain, /share/i);
});

test('the library is public, the personal library needs a login, and both are wired in', () => {
    assert.ok(isPublicNavPath('/library'));
    assert.ok(isPublicNavPath('/library/subject/anatomy'));
    assert.ok(!isPublicNavPath('/my-library'));
    assert.match(read('utils/supabase/middleware.ts'), /'\/my-library'/);
    assert.match(read('components/Footer.tsx'), /href: '\/library'/);
    assert.match(read('lib/preferences.ts'), /id: 'library', href: '\/library'/);
    assert.match(read('components/CustomIcon.tsx'), /'library-shelf': Library/);
    const sitemap = read('app/sitemap.ts');
    assert.match(sitemap, /path: '\/library'/);
    assert.match(sitemap, /LIBRARY_SUBJECTS\.map/);
    assert.match(sitemap, /\.\.\.libraryRoutes/);
});

test('record pages index only records with text of their own; search and reader pages are never indexed', () => {
    assert.match(read('app/library/[id]/page.tsx'), /robots: r\.indexable \? \{ index: true, follow: true \} : \{ index: false, follow: true \}/);
    assert.match(read('app/library/search/page.tsx'), /robots: \{ index: false, follow: true \}/);
    assert.match(read('app/library/read/[id]/page.tsx'), /robots: \{ index: false, follow: false \}/);
    // No page nests a second <main> inside the root layout's.
    for (const page of ['app/library/page.tsx', 'app/library/search/page.tsx', 'app/library/[id]/page.tsx',
        'app/library/subject/[slug]/page.tsx', 'app/free-medical-books/page.tsx']) {
        assert.doesNotMatch(read(page), /<main[\s>]/, page);
    }
});
