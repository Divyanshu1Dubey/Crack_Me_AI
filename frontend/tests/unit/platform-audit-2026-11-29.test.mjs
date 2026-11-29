// Regression tests for the fixes made after the platform audit of 2026-11-29
// (docs/audit/PLATFORM_AUDIT_2026-11-29.md, "Fixed on 2026-11-29"): titles and
// descriptions that fit search results, no review or topper claims that did
// not happen, correct subject weights, dateModified never before
// datePublished, the blog breadcrumb, the 404 page, no nested <main>, a static
// /account-deletion, security.txt and the CSP.
// Run (from frontend/): node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/platform-audit-2026-11-29.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FRONTEND = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel) => readFileSync(path.join(FRONTEND, rel), 'utf8');

const titles = await import('../../src/lib/seoTitles.ts');
const meta = await import('../../src/lib/metadata.ts');
const seo = await import('../../src/lib/seo.ts');
const bank = await import('../../src/lib/bankStats.ts');
const { UPSC_CMS_PATTERN } = await import('../../src/lib/examPatterns.ts');
const { CMS_BOOKS } = await import('../../src/lib/bookDeepDiveData.ts');
const subjects = await import('../../src/lib/subjectHubData.ts');
const { CMS_CUTOFFS } = await import('../../src/lib/cutoffData.ts');
const { getAllCmsYears } = await import('../../src/lib/pyqYearData.ts');
const strategies = await import('../../src/lib/strategyData.ts');
const comparisons = await import('../../src/lib/comparisonData.ts');

function walk(dir) {
    if (!existsSync(dir)) return [];
    return readdirSync(dir).flatMap((name) => {
        const p = path.join(dir, name);
        return statSync(p).isDirectory() ? walk(p) : [p];
    });
}

const fullTitle = (pagePart) => `${pagePart}${titles.TITLE_SUFFIX}`;

test('template pages: titles fit in 65 characters with " | CrackCMS", descriptions in 160, main keyword kept', () => {
    assert.equal(titles.MAX_PAGE_TITLE_LENGTH, 54);
    const long = [];
    const check = (t, d, keyword) => {
        if (fullTitle(t).length > 65) long.push(`title ${fullTitle(t).length}: ${t}`);
        if (d !== undefined && d.length > 160) long.push(`description ${d.length}: ${d}`);
        if (keyword && !t.includes(keyword)) long.push(`"${t}" lost "${keyword}"`);
    };
    for (const b of Object.values(CMS_BOOKS)) {
        check(titles.bookPageTitle(b), titles.bookPageDescription(b), 'UPSC CMS');
        assert.doesNotMatch(titles.bookPageDescription(b), /topper/i, b.bookSlug);
    }
    for (const slug of subjects.getAllCmsSubjects()) {
        const s = subjects.getCmsSubject(slug);
        check(titles.subjectHubTitle(s), titles.subjectHubDescription(s), 'UPSC CMS');
    }
    for (const c of Object.values(CMS_CUTOFFS)) check(titles.cutoffPageTitle(c), undefined, `UPSC CMS ${c.year} Cutoff`);
    for (const year of [...getAllCmsYears(), 2025, 2026, 2009]) {
        check(titles.pyqYearPageTitle({ examName: 'UPSC CMS', year }), undefined, `UPSC CMS ${year} Previous Year Questions`);
    }
    for (const s of Object.values(strategies.ALL_STRATEGIES)) check(titles.strategyPageTitle(s), s.description, s.strategyTitle);
    for (const c of [comparisons.CMS_VS_NEETPG, comparisons.NEETPG_VS_USMLE, comparisons.FMGE_VS_NEXT]) {
        check(c.metaTitle ?? titles.comparisonPageTitle(c), c.metaDescription, `${c.examAName} vs ${c.examBName}`);
    }
    assert.deepEqual(long, []);
    // fitTitle keeps the first candidate that fits.
    assert.equal(titles.fitTitle('x'.repeat(55), 'short'), 'short');
    assert.equal(titles.fitTitle('x'.repeat(54), 'short'), 'x'.repeat(54));
    // A cycle with no published cutoff does not promise category-wise marks.
    assert.doesNotMatch(titles.cutoffPageTitle({ examName: 'UPSC CMS', year: 2030, cutoffs: [] }), /Qualifying Marks/);
});

test('site titles: the default fits, no page names the brand twice, /subscription covers every exam', () => {
    assert.ok(fullTitle(seo.siteTitle).length <= 65 + titles.TITLE_SUFFIX.length && seo.siteTitle.length <= 65, seo.siteTitle);
    assert.ok(seo.siteDescription.length <= 160, `${seo.siteDescription.length}: ${seo.siteDescription}`);
    for (const route of ['/register', '/contact', '/subscription']) {
        assert.doesNotMatch(seo.pageMetadata[route].title, /CrackCMS/, `${route} (the template adds the brand)`);
        assert.ok(seo.pageMetadata[route].description.length <= 160, route);
    }
    assert.match(seo.pageMetadata['/subscription'].title, /every exam/);
    assert.doesNotMatch(`${seo.pageMetadata['/subscription'].title} ${seo.pageMetadata['/subscription'].description}`, /for UPSC CMS/);
    // A title that already names the brand renders once (no template); an own suffix is dropped.
    assert.deepEqual(meta.pageTitle('Download the CrackCMS app'), { absolute: 'Download the CrackCMS app' });
    assert.deepEqual(meta.pageTitle('About CrackCMS — AI-Assisted Medical Exam Preparation'), { absolute: 'About CrackCMS — AI-Assisted Medical Exam Preparation' });
    assert.equal(meta.pageTitle('Medical Officer Exam Preparation | CrackCMS'), 'Medical Officer Exam Preparation');
    assert.equal(meta.pageTitle('Privacy Policy'), 'Privacy Policy');
    assert.deepEqual(meta.buildPageMetadata({ title: 'CrackCMS Blog — Strategy', description: 'd', path: '/blog' }).title, { absolute: 'CrackCMS Blog — Strategy' });
    for (const f of ['src/components/GuideLayout.tsx', 'src/components/ExamLandingLayout.tsx', 'src/components/LegalLayout.tsx']) {
        assert.match(read(f), /title: pageTitle\(/, f);
    }
    // Blog posts: the site's " | CrackCMS" template instead of their own " — CrackCMS Blog".
    assert.match(read('src/app/blog/layout.tsx'), /title: \{ default: '[^']+', template: `%s \| \$\{siteName\}` \}/);
    assert.match(read('src/app/blog/[slug]/page.tsx'), /title: post\.title,/);
    assert.doesNotMatch(read('src/app/blog/[slug]/page.tsx'), /\$\{post\.title\} — CrackCMS Blog/);
    // The guides the audit measured at 82-87 characters.
    for (const f of walk(path.join(FRONTEND, 'src/app/guides')).filter((p) => p.endsWith('page.tsx'))) {
        const m = readFileSync(f, 'utf8').match(/^const title = '([^']+)';/m);
        if (m) assert.ok(fullTitle(m[1]).length <= 65, `${path.relative(FRONTEND, f)}: ${m[1]}`);
    }
});

test('no review, credential or topper claim that did not happen', () => {
    for (const f of ['src/components/SubjectHubLayout.tsx', 'src/components/CutoffLayout.tsx', 'src/components/StrategyLayout.tsx',
        'src/components/BookDeepDiveLayout.tsx']) {
        assert.doesNotMatch(read(f), /reviewedBy|credentials|verdict from a topper/, f);
    }
    // The editorial team is an Organization (part of the site's), with no job title or credential.
    const team = meta.editorialTeamSchema({ name: 'CrackCMS Editorial Team', url: 'https://www.cracklabs.app/blog/author/crackcms-editorial' });
    assert.equal(team['@type'], 'Organization');
    assert.deepEqual(team.parentOrganization, { '@id': `${seo.siteUrl}/#organization` });
    assert.equal(team.jobTitle, undefined);
    assert.equal(team.hasCredential, undefined);
    assert.equal(meta.articleSchema({ headline: 'h', description: 'd', path: '/blog/x', datePublished: '2026-01-01',
        dateModified: '2026-01-02', authorName: 'CrackCMS Editorial Team', authorType: 'Organization' }).author['@type'], 'Organization');
    const layout = read('src/components/BlogPostLayout.tsx');
    assert.match(layout, /authorType: authorIsTeam \? 'Organization' : 'Person'/);
    assert.match(layout, /authorIsTeam\s*\? editorialTeamSchema\(/);
    assert.doesNotMatch(read('src/content/authors.ts'), /role: 'Clinical Content Editors/);
    // AI tutor copy: no "trained on" copyrighted textbooks (what the tutor indexes is unchanged).
    const offenders = walk(path.join(FRONTEND, 'src')).filter((f) => /\.(tsx?)$/.test(f) && !f.includes(`${path.sep}content${path.sep}blog${path.sep}`))
        .filter((f) => /\btrained on\b/i.test(readFileSync(f, 'utf8')))
        .map((f) => path.relative(FRONTEND, f));
    assert.deepEqual(offenders, []);
    assert.doesNotMatch(read('src/app/guides/ini-cet-complete-guide/page.tsx'), /\bPIMER\b/);
});

test('6-month plan FAQ: subject weights from the official pattern, the last ten papers in the bank', () => {
    const faqs = strategies.CMS_STRATEGY_6M.faqs.map((f) => f.a).join('\n');
    const share = (n) => `${Math.round((n / UPSC_CMS_PATTERN.totalQuestions) * 100)}%`;
    const q = Object.fromEntries(UPSC_CMS_PATTERN.papers.flatMap((p) => p.subjects).map((s) => [s.name, s.questions]));
    assert.match(faqs, new RegExp(`General Medicine \\(${q['General Medicine']} of the 240 questions, ${share(q['General Medicine'])}\\)`));
    assert.match(faqs, new RegExp(`PSM \\(${q['Preventive & Social Medicine']} questions, ${share(q['Preventive & Social Medicine'])}\\)`));
    assert.match(faqs, new RegExp(`Surgery and Obstetrics & Gynaecology \\(${q.Surgery} questions each, ${share(q.Surgery)}\\)`));
    assert.doesNotMatch(faqs, /PSM \(13%\)|Surgery \(36%\)|2014-2023|toppers use|most CMS qualifiers/);
    assert.match(faqs, new RegExp(`last 10 UPSC CMS papers \\(${bank.CMS_PYQ_LATEST_YEAR - 9}–${bank.CMS_PYQ_LATEST_YEAR}\\)`));
});

test('dateModified is never before datePublished; the blog breadcrumb names the category page', () => {
    assert.equal(meta.dateModifiedFor('2026-09-01', '2026-07-21'), '2026-09-01');
    assert.equal(meta.dateModifiedFor('2025-01-01', '2026-11-29'), '2026-11-29');
    assert.equal(meta.formatIsoDateLong('2026-11-29'), '29 November 2026');
    for (const f of ['SubjectHubLayout.tsx', 'CutoffLayout.tsx', 'StrategyLayout.tsx', 'BookDeepDiveLayout.tsx', 'PyqYearLandingLayout.tsx']) {
        const src = read(`src/components/${f}`);
        assert.match(src, /dateModified: dateModifiedFor\(/, f);
        assert.doesNotMatch(src, /dateModified: '\d{4}/, f);
    }
    const layout = read('src/components/BlogPostLayout.tsx');
    assert.match(layout, /\{ name: post\.category, path: categorySlug \? `\/blog\/category\/\$\{categorySlug\}` : '\/blog' \}/);
    assert.doesNotMatch(layout, /\{ name: post\.category, path: '\/blog' \}/);
});

test('404: a Server Component with its own title and a single robots tag (Next adds noindex)', () => {
    const src = read('src/app/not-found.tsx');
    assert.doesNotMatch(src, /^['"]use client['"]/m);
    assert.match(src, /title: 'Page not found'/);
    assert.match(src, /robots: null/);
    assert.doesNotMatch(src, /href="\/questions"/, 'the second button is a public page');
});

test('one <main> landmark: only the root layout renders it; /login has an H1 in its server HTML', () => {
    const offenders = walk(path.join(FRONTEND, 'src/app'))
        .filter((f) => f.endsWith('.tsx') && path.relative(FRONTEND, f).split(path.sep).join('/') !== 'src/app/layout.tsx')
        .filter((f) => /<main[\s>]|<\/main>/.test(readFileSync(f, 'utf8').replace(/\{\/\*[\s\S]*?\*\/\}/g, '')))
        .map((f) => path.relative(FRONTEND, f));
    assert.deepEqual(offenders, []);
    assert.match(read('src/app/login/page.tsx'), /<h1 className="sr-only">Log in to CrackCMS<\/h1>/);
    // /subscription: h1, then h2 sections (it skipped from h1 to h3).
    const sub = read('src/app/subscription/page.tsx');
    const pageBody = sub.slice(sub.indexOf('Premium Membership Hub'));
    assert.doesNotMatch(pageBody.slice(0, pageBody.indexOf('<h2')), /<h3[\s>]/);
});

test('/account-deletion: static, with its own canonical and og:url; ?done=1 is read in the browser', () => {
    const page = read('src/app/account-deletion/page.tsx');
    assert.doesNotMatch(page, /searchParams/);
    assert.match(page, /buildPageMetadata\(\{[\s\S]*path: '\/account-deletion',/);
    assert.match(page, /<DeletionDoneNotice \/>/);
    const built = meta.buildPageMetadata({ title: 'Delete your account', description: 'd', path: '/account-deletion' });
    assert.equal(built.alternates.canonical, `${seo.siteUrl}/account-deletion`);
    assert.equal(built.openGraph.url, `${seo.siteUrl}/account-deletion`);
    const notice = read('src/app/account-deletion/DeletionDoneNotice.tsx');
    assert.match(notice, /^'use client';/);
    assert.match(notice, /new URLSearchParams\(window\.location\.search\)\.get\('done'\) === '1'/);
});

test('security.txt (RFC 9116): contact, a future expiry within a year, language and canonical URL', () => {
    const txt = read('public/.well-known/security.txt');
    assert.match(txt, /^Contact: mailto:crackwith\.ai@gmail\.com$/m);
    assert.match(txt, /^Preferred-Languages: en$/m);
    assert.match(txt, /^Canonical: https:\/\/www\.cracklabs\.app\/\.well-known\/security\.txt$/m);
    const expires = new Date(txt.match(/^Expires: (\S+)$/m)[1]);
    assert.ok(!Number.isNaN(expires.getTime()));
    // RFC 9116 asks for less than a year ahead: renew the file before it expires.
    assert.ok(expires > new Date(), `security.txt expired on ${expires.toISOString()}: set a new Expires (at most a year ahead)`);
    assert.ok(expires.getTime() - Date.now() <= 367 * 24 * 3600 * 1000, 'Expires is at most a year ahead');
});

test('CSP: no retired hosts, plugins blocked; X-Powered-By off', () => {
    const config = JSON.parse(read('vercel.json'));
    const csp = (source) => config.headers.find((r) => r.source === source).headers.find((h) => h.key === 'Content-Security-Policy').value;
    for (const source of ['/((?!ads/|embed/).*)', '/embed/(.*)']) {
        const value = csp(source);
        assert.doesNotMatch(value, /supabase|ondigitalocean/, source);
        assert.match(value, /object-src 'none'/, source);
        // No upgrade-insecure-requests: next.config.ts sends these headers on `next dev` too, where the directive
        // upgrades same-origin http://localhost requests to https and breaks local runs and the Playwright tests.
        // Production is https-only already (HSTS and the canonical redirects).
        assert.doesNotMatch(value, /upgrade-insecure-requests/, source);
        // Not part of this step: removing these needs a report-only trial (Razorpay, GTM, Giscus).
        assert.match(value, /script-src 'self' 'unsafe-inline' 'unsafe-eval'/, source);
    }
    assert.match(csp('/((?!ads/|embed/).*)'), /connect-src 'self' https:\/\/accounts\.google\.com\/gsi\/ https:\/\/api\.cracklabs\.app /);
    assert.match(read('next.config.ts'), /poweredByHeader: false,/);
});
