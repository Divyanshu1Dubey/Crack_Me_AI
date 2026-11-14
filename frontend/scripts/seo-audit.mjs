#!/usr/bin/env node
/**
 * SEO health audit: crawls a running site (a local `next dev` / `next start`, or a preview) from its robots.txt and
 * sitemap, and reports technical SEO problems with a severity and the affected URLs.
 *
 *   node scripts/seo-audit.mjs --base http://localhost:3917 [--out ../docs/audit/seo] [--concurrency 3]
 *                              [--max-links 400] [--site https://www.cracklabs.app]
 *
 * Checks, per page: HTTP status and redirects; one non-empty <title> (length), meta description (length), canonical
 * (present, absolute, pointing at the page's own production URL), robots meta (a sitemap URL must be indexable),
 * <html lang>, exactly one <h1>, no skipped heading levels, <img> without alt, Open Graph title and image, and every
 * JSON-LD block (valid JSON, a @type, the fields Google needs for Article / JobPosting / BreadcrumbList / FAQPage).
 * Across pages: duplicate titles and descriptions, internal links that do not answer 200, sitemap entries that are not
 * canonical or not indexable, sitemap URLs listed twice. Public routes that are not in the sitemap are checked too
 * (they must be noindex or deliberately unlisted). No dependencies; Node 18+.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, value, index, all) => {
    if (value.startsWith('--')) acc.push([value.slice(2), all[index + 1] && !all[index + 1].startsWith('--') ? all[index + 1] : 'true']);
    return acc;
}, []));
const BASE = (args.base || 'http://localhost:3000').replace(/\/$/, '');
const SITE = (args.site || 'https://www.cracklabs.app').replace(/\/$/, '');
const OUT = args.out || '';
const CONCURRENCY = Number(args.concurrency || 3);
const MAX_LINKS = Number(args['max-links'] || 400);
// --sample N: every top-level page, and at most N pages under each parent path (/blog/*, /tools/*, /cms/pyq/* ...).
// Use it on a small machine or a dev server; run without it before a release.
const SAMPLE = Number(args.sample || 0);
const TIMEOUT_MS = Number(args.timeout || 240_000);

// Public routes that are not in the sitemap on purpose; each must answer 200 and say noindex.
const UNLISTED_NOINDEX = ['/blog/saved', '/newsletter/confirm', '/newsletter/unsubscribe', '/login', '/register', '/forgot-password'];

const issues = [];
const add = (severity, code, url, detail = '') => issues.push({ severity, code, url, detail });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** GET without following redirects; a refused connection (a dev server restarting) is retried twice after a pause. */
async function get(url, attempt = 0) {
    const started = Date.now();
    try {
        const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'User-Agent': 'crackcms-seo-audit' } });
        const location = res.headers.get('location');
        const type = res.headers.get('content-type') || '';
        const body = res.status >= 300 && res.status < 400 ? '' : await res.text();
        return { status: res.status, location, body, type, ms: Date.now() - started };
    } catch (error) {
        if (attempt < 2) { await sleep(20_000); return get(url, attempt + 1); }
        return { status: 0, location: null, body: '', type: '', ms: Date.now() - started, error: String(error?.message || error) };
    }
}

const toLocal = (url) => url.replace(SITE, BASE).replace(/^https?:\/\/(www\.)?cracklabs\.app/, BASE);
const pathOf = (url) => { try { return new URL(url, BASE).pathname; } catch { return url; } };
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function attr(tag, name) {
    const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
    return m ? decode(m[2] ?? m[3] ?? '') : null;
}

function analyse(url, html) {
    const page = { url, path: pathOf(url) };
    const jsonLd = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
    const markup = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
    const head = (markup.match(/<head[\s\S]*?<\/head>/i) || [markup])[0];

    const titles = [...head.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => decode(m[1].trim()));
    page.title = titles[0] || '';
    if (titles.length === 0 || !page.title) add('error', 'missing-title', url);
    if (titles.length > 1) add('warning', 'multiple-titles', url, String(titles.length));
    if (page.title.length > 70) add('info', 'long-title', url, `${page.title.length} chars: ${page.title.slice(0, 90)}`);

    const metas = [...head.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
    const meta = (key, value) => metas.find((t) => (attr(t, key) || '').toLowerCase() === value);
    const description = meta('name', 'description');
    page.description = description ? attr(description, 'content') || '' : '';
    if (!page.description) add('error', 'missing-description', url);
    else if (page.description.length > 170) add('info', 'long-description', url, `${page.description.length} chars`);
    else if (page.description.length < 50) add('warning', 'short-description', url, `${page.description.length} chars`);

    const robots = metas.filter((t) => (attr(t, 'name') || '').toLowerCase() === 'robots').map((t) => (attr(t, 'content') || '').toLowerCase());
    page.noindex = robots.some((r) => r.includes('noindex'));

    const canonicals = [...head.matchAll(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi)].map((m) => attr(m[0], 'href') || '');
    page.canonical = canonicals[0] || '';
    if (!page.canonical) add('error', 'missing-canonical', url);
    else if (!/^https:\/\//.test(page.canonical)) add('error', 'relative-canonical', url, page.canonical);
    else if (pathOf(page.canonical).replace(/\/$/, '') !== page.path.replace(/\/$/, '')) add('warning', 'canonical-elsewhere', url, page.canonical);
    if (canonicals.length > 1) add('error', 'multiple-canonicals', url, String(canonicals.length));

    if (!/<html[^>]*\slang=/i.test(markup)) add('warning', 'missing-lang', url);
    if (!meta('property', 'og:title')) add('warning', 'missing-og-title', url);
    if (!meta('property', 'og:image')) add('warning', 'missing-og-image', url);

    const h1s = (markup.match(/<h1\b/gi) || []).length;
    if (h1s === 0) add('error', 'missing-h1', url);
    if (h1s > 1) add('warning', 'multiple-h1', url, String(h1s));
    const levels = [...markup.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
    for (let i = 1; i < levels.length; i += 1) {
        if (levels[i] > levels[i - 1] + 1) { add('info', 'skipped-heading-level', url, `h${levels[i - 1]} → h${levels[i]}`); break; }
    }
    const imgs = [...markup.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
    const noAlt = imgs.filter((t) => attr(t, 'alt') === null).length;
    if (noAlt) add('warning', 'img-without-alt', url, `${noAlt} of ${imgs.length}`);

    for (const block of jsonLd) {
        let data;
        try { data = JSON.parse(block); } catch { add('error', 'jsonld-invalid-json', url); continue; }
        const nodes = [];
        const walk = (n) => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { if (n['@graph']) walk(n['@graph']); else nodes.push(n); } };
        walk(data);
        for (const node of nodes) {
            const type = [].concat(node['@type'] || []);
            if (!type.length) { add('error', 'jsonld-missing-type', url); continue; }
            const need = (fields) => fields.filter((f) => node[f] === undefined || node[f] === '' || (Array.isArray(node[f]) && !node[f].length));
            let missing = [];
            if (type.some((t) => ['Article', 'MedicalWebPage', 'BlogPosting', 'NewsArticle'].includes(t))) missing = need(['headline', 'datePublished']);
            if (type.includes('JobPosting')) missing = need(['title', 'description', 'datePosted', 'hiringOrganization', 'jobLocation']);
            if (type.includes('BreadcrumbList')) missing = need(['itemListElement']);
            if (type.includes('FAQPage')) missing = need(['mainEntity']);
            if (missing.length) add('error', 'jsonld-missing-fields', url, `${type.join('/')}: ${missing.join(', ')}`);
        }
    }

    page.links = [...markup.matchAll(/<a\b[^>]*\shref=["']([^"'#]+)[^"']*["']/gi)]
        .map((m) => decode(m[1]))
        .filter((href) => href.startsWith('/') && !href.startsWith('//') || href.startsWith(SITE))
        .map((href) => pathOf(href.startsWith(SITE) ? href.replace(SITE, BASE) : `${BASE}${href}`))
        .filter((p) => !p.startsWith('/_next') && !p.startsWith('/api/'));
    return page;
}

async function pool(items, worker) {
    const results = [];
    let next = 0;
    await Promise.all(Array.from({ length: Math.max(1, CONCURRENCY) }, async () => {
        while (next < items.length) {
            const index = next; next += 1;
            results[index] = await worker(items[index], index);
        }
    }));
    return results;
}

async function main() {
    const robots = await get(`${BASE}/robots.txt`);
    const disallow = [...robots.body.matchAll(/^Disallow:\s*(\S+)/gim)].map((m) => m[1]);
    const sitemap = await get(`${BASE}/sitemap.xml`);
    if (sitemap.status !== 200) { console.error(`sitemap.xml answered ${sitemap.status}`); process.exit(2); }
    const listed = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1].trim()));
    const seen = new Set();
    for (const url of listed) {
        if (seen.has(url)) add('error', 'sitemap-duplicate', url);
        seen.add(url);
        if (!url.startsWith(SITE)) add('error', 'sitemap-foreign-origin', url);
        if (disallow.some((d) => pathOf(url).startsWith(d))) add('error', 'sitemap-disallowed', url);
    }
    const lastmods = [...sitemap.body.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
    const nowIsh = lastmods.filter((d) => Math.abs(Date.now() - Date.parse(d)) < 10 * 60_000).length;
    if (nowIsh > 20) add('warning', 'sitemap-lastmod-is-now', `${BASE}/sitemap.xml`, `${nowIsh} of ${lastmods.length} entries claim to have changed in the last 10 minutes`);

    let urls = [...seen];
    if (SAMPLE > 0) {
        const perParent = new Map();
        urls = urls.filter((url) => {
            const segments = pathOf(url).split('/').filter(Boolean);
            if (segments.length < 2) return true;
            const parent = segments.slice(0, -1).join('/');
            perParent.set(parent, (perParent.get(parent) || 0) + 1);
            return perParent.get(parent) <= SAMPLE;
        });
        console.error(`sampling: ${urls.length} of ${seen.size} sitemap URLs (at most ${SAMPLE} per parent path)`);
    }
    console.error(`crawling ${urls.length} sitemap URLs + ${UNLISTED_NOINDEX.length} unlisted pages from ${BASE} ...`);
    const pages = [];
    let done = 0;
    await pool([...urls.map((u) => ({ url: u, listed: true })), ...UNLISTED_NOINDEX.map((p) => ({ url: `${SITE}${p}`, listed: false }))], async ({ url, listed }) => {
        const res = await get(toLocal(url));
        done += 1;
        if (done % 25 === 0) console.error(`  ${done} pages`);
        if (res.status !== 200) {
            add('error', listed ? 'sitemap-url-not-200' : 'unlisted-page-not-200', url, res.location ? `${res.status} → ${res.location}` : `${res.status} ${res.error || ''}`);
            return;
        }
        if (res.ms > 15_000) add('info', 'slow-page', url, `${(res.ms / 1000).toFixed(1)} s (dev servers compile on first request)`);
        if (!res.type.includes('text/html')) {
            if (listed) add('warning', 'sitemap-non-html', url, res.type || 'no content-type');
            return;
        }
        const page = analyse(url, res.body);
        page.listed = listed;
        page.ms = res.ms;
        if (listed && page.noindex) add('error', 'sitemap-url-noindex', url);
        if (!listed && !page.noindex) add('warning', 'unlisted-page-indexable', url);
        pages.push(page);
    });

    for (const field of ['title', 'description']) {
        const by = new Map();
        for (const p of pages.filter((x) => x.listed && x[field])) by.set(p[field], [...(by.get(p[field]) || []), p.url]);
        for (const [value, list] of by) if (list.length > 1) add('warning', `duplicate-${field}`, list[0], `${list.length} pages: "${value.slice(0, 80)}" (${list.slice(1, 4).join(', ')}${list.length > 4 ? ', …' : ''})`);
    }

    const known = new Set(pages.map((p) => p.path.replace(/\/$/, '') || '/'));
    const linkSources = new Map();
    for (const p of pages) for (const l of p.links) {
        const key = l.replace(/\/$/, '') || '/';
        if (!known.has(key) && !linkSources.has(key)) linkSources.set(key, p.url);
    }
    const toCheck = [...linkSources.keys()].filter((p) => !disallow.some((d) => p.startsWith(d))).slice(0, MAX_LINKS);
    console.error(`checking ${toCheck.length} other internal link targets ...`);
    await pool(toCheck, async (p) => {
        const res = await get(`${BASE}${p}`);
        if (res.status === 404 || res.status === 0 || res.status >= 500) add('error', 'broken-internal-link', `${SITE}${p}`, `${res.status} (linked from ${linkSources.get(p)})`);
        else if (res.status >= 300 && res.status < 400) add('info', 'internal-link-redirects', `${SITE}${p}`, `${res.status} → ${res.location} (linked from ${linkSources.get(p)})`);
    });

    const order = { error: 0, warning: 1, info: 2 };
    issues.sort((a, b) => order[a.severity] - order[b.severity] || a.code.localeCompare(b.code));
    const byCode = new Map();
    for (const i of issues) byCode.set(`${i.severity}|${i.code}`, [...(byCode.get(`${i.severity}|${i.code}`) || []), i]);
    const lines = [`# SEO health audit`, '', `Base: ${BASE} · production origin: ${SITE} · ${new Date().toISOString()}`, '',
        `Pages crawled: ${pages.length} (${seen.size} in the sitemap${SAMPLE ? `, sampled at most ${SAMPLE} per parent path` : ''}) · internal link targets checked: ${toCheck.length}`, '',
        '| Severity | Issue | Count | Examples |', '|---|---|---|---|'];
    for (const [key, list] of byCode) {
        const [severity, code] = key.split('|');
        lines.push(`| ${severity} | ${code} | ${list.length} | ${list.slice(0, 3).map((i) => `${pathOf(i.url)}${i.detail ? ` (${i.detail.replace(/\|/g, '/')})` : ''}`).join('<br>')} |`);
    }
    const summary = lines.join('\n');
    console.log(summary);
    if (OUT) {
        mkdirSync(OUT, { recursive: true });
        writeFileSync(path.join(OUT, 'seo-audit.md'), `${summary}\n`);
        writeFileSync(path.join(OUT, 'seo-audit.json'), JSON.stringify({ base: BASE, site: SITE, pages: pages.map(({ links, ...p }) => p), issues }, null, 1));
    }
    process.exitCode = issues.some((i) => i.severity === 'error') ? 1 : 0;
}

main();
