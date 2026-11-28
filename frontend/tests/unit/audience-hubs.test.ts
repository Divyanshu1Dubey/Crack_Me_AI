/**
 * The audience hubs (/mbbs, /interns, /institutions): every tool, diagram and practice link they show resolves, the
 * articles they pick match the subject only, and the pages are wired into the sitemap, search, nav and footer.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/audience-hubs.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    INTERN_SITUATIONS, MBBS_GROUPS, MBBS_SUBJECTS, PARTNERSHIP_CONTACT_HREF, neetPgPracticeHref, postsForSubject,
} from '../../src/lib/audienceHubs.ts';
import { getDiagram } from '../../src/lib/diagrams.ts';
import { toolCard } from '../../src/lib/medcalc/catalog.ts';
import { isPublicNavPath } from '../../src/components/publicNavRoutes.ts';
import { SITE_PAGES } from '../../src/lib/siteSearch.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');
const HUBS = ['/mbbs', '/interns', '/institutions'];

test('the MBBS hub lists the 19 subjects once each, every group used, every tool and diagram real', () => {
    assert.equal(MBBS_SUBJECTS.length, 19);
    assert.equal(new Set(MBBS_SUBJECTS.map((s) => s.slug)).size, 19, 'duplicate subject');
    for (const group of MBBS_GROUPS) assert.ok(MBBS_SUBJECTS.some((s) => s.group === group.id), `${group.id} is empty`);
    for (const s of MBBS_SUBJECTS) {
        assert.match(s.slug, /^[a-z]+(-[a-z]+)*$/, s.slug);
        assert.ok(s.covers.length > 20 && s.covers.endsWith('.'), `${s.slug}: covers`);
        for (const slug of s.tools) assert.ok(toolCard(slug), `${s.slug}: tool ${slug} does not exist`);
        for (const id of s.diagrams) assert.ok(getDiagram(id), `${s.slug}: diagram ${id} does not exist`);
    }
});

test("each subject's practice link opens the NEET PG bank on a subject the bank resolves", async () => {
    const { resolveSubjectParam } = await import('../../src/components/question/practiceData.ts');
    // The NEET PG subjects as the bank's seed names them (backend/fixtures/neet_pg_fixture.json).
    const fixture = JSON.parse(read('..', 'backend', 'fixtures', 'neet_pg_fixture.json')) as { model?: string; fields?: { name?: string } }[];
    const names = fixture.filter((r) => r.model === 'questions.subject').map((r) => r.fields!.name!);
    assert.equal(names.length, 19);
    const options = names.map((name, i) => ({ id: i + 1, name, count: 1 }));
    const resolved = new Set<number>();
    for (const s of MBBS_SUBJECTS) {
        const url = new URL(neetPgPracticeHref(s), 'https://www.cracklabs.app');
        assert.equal(url.pathname, '/questions/neet-pg/practice');
        const id = resolveSubjectParam(url.searchParams.get('subject'), options);
        assert.ok(id, `${s.slug} does not resolve to a NEET PG subject`);
        resolved.add(id!);
    }
    assert.equal(resolved.size, 19, 'two subjects open the same bank subject');
});

test('articles are matched to the subject only', () => {
    const post = (slug: string, title: string, subcategory?: string, tags: string[] = []) => ({ slug, title, category: 'Subject Prep', subcategory, tags });
    const posts = [
        post('a', 'Brachial plexus made easy', 'Anatomy'),
        post('b', 'Cardiac cycle for exams', 'Physiology'),
        post('c', 'Otitis media in children', 'ENT', ['paediatrics']),
        post('d', 'Management of shock', 'General Medicine'),
        post('e', 'One year to the exam', 'Strategy & Plans', ['timetable']),
    ];
    const find = (slug: string) => MBBS_SUBJECTS.find((s) => s.slug === slug)!;
    assert.deepEqual(postsForSubject(find('anatomy'), posts).map((p) => p.slug), ['a']);
    assert.deepEqual(postsForSubject(find('physiology'), posts).map((p) => p.slug), ['b']);
    assert.deepEqual(postsForSubject(find('ent'), posts).map((p) => p.slug), ['c']);
    assert.deepEqual(postsForSubject(find('paediatrics'), posts).map((p) => p.slug), ['c']);
    assert.deepEqual(postsForSubject(find('general-medicine'), posts).map((p) => p.slug), ['d']);
    assert.deepEqual(postsForSubject(find('community-medicine'), posts), [], '"management" is not PSM; "year" is not ENT');
    assert.equal(postsForSubject(find('anatomy'), [...posts, post('f', 'Embryology basics'), post('g', 'Histology slides')], 2).length, 2);
});

test('the interns page groups real tools, and every new 8.0 score is on a hub', () => {
    const ids = INTERN_SITUATIONS.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const s of INTERN_SITUATIONS) {
        assert.ok(s.tools.length > 0, `${s.id} is empty`);
        for (const slug of s.tools) assert.ok(toolCard(slug), `${s.id}: tool ${slug} does not exist`);
    }
    const onHubs = new Set([...INTERN_SITUATIONS.flatMap((s) => s.tools), ...MBBS_SUBJECTS.flatMap((s) => s.tools)]);
    for (const slug of ['perc-rule-calculator', 'revised-geneva-score-calculator', 'spesi-calculator', 'sirs-criteria-calculator',
        'padua-prediction-score-calculator', 'ottawa-ankle-rules-calculator', 'canadian-ct-head-rule-calculator',
        'westley-croup-score-calculator', 'audit-c-calculator', 'corrected-age-calculator', 'mifflin-st-jeor-calculator',
        'urine-anion-gap-calculator', 'rox-index-calculator']) {
        assert.ok(onHubs.has(slug), `${slug} is on no hub`);
    }
});

test('the hubs are public pages in the sitemap, the site search, the public nav and the footer', () => {
    const sitemap = read('src', 'app', 'sitemap.ts');
    const footer = read('src', 'components', 'Footer.tsx');
    for (const hub of HUBS) {
        assert.ok(existsSync(path.join(FRONTEND, 'src', 'app', hub.slice(1), 'page.tsx')), `${hub} has no page`);
        assert.ok(isPublicNavPath(hub), `${hub} lacks the public nav`);
        assert.ok(sitemap.includes(`{ path: '${hub}',`), `${hub} is not in the sitemap`);
        assert.ok(SITE_PAGES.some((p) => p.href === hub), `${hub} is not in the site search`);
        assert.ok(footer.includes(`href: '${hub}'`), `${hub} is not in the footer`);
    }
});

test('the hub pages export only what Next.js allows, and the partnership link prefills the contact form', () => {
    for (const hub of HUBS) {
        const source = read('src', 'app', hub.slice(1), 'page.tsx');
        for (const [, name] of source.matchAll(/^export (?:const|function|async function) (\w+)/gm)) {
            assert.ok(['metadata', 'revalidate', 'dynamic', 'generateMetadata'].includes(name), `${hub} exports ${name}`);
        }
    }
    const url = new URL(PARTNERSHIP_CONTACT_HREF, 'https://www.cracklabs.app');
    assert.equal(url.pathname, '/contact');
    const contact = read('src', 'app', 'contact', 'page.tsx');
    assert.ok(contact.includes(`'${url.searchParams.get('subject')}': 'Institution partnership`), 'the contact page has no preset for it');
});
