/**
 * Embeddable calculators (/embed/<slug>): other sites may frame only these pages; they carry no site chrome or
 * analytics, are not indexed, point their canonical at /tools/<slug>, and the copied snippet links back.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/embed.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { embedCode, isEmbedPath } from '../../src/lib/embed.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');

test('only /embed/ pages may be framed; every other page keeps X-Frame-Options DENY', () => {
    const config = JSON.parse(read('vercel.json')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
    const rule = (source: string) => config.headers.find((r) => r.source === source)!;
    const header = (source: string, key: string) => rule(source).headers.find((h) => h.key === key)?.value;
    assert.equal(header('/((?!ads/|embed/).*)', 'X-Frame-Options'), 'DENY');
    const embed = '/embed/(.*)';
    assert.equal(header(embed, 'X-Frame-Options'), undefined);
    assert.match(header(embed, 'Content-Security-Policy')!, /frame-ancestors \*/);
    assert.match(header(embed, 'Content-Security-Policy')!, /frame-src 'none'/);
    assert.doesNotMatch(header(embed, 'Content-Security-Policy')!, /googletagmanager|clarity|posthog/);
    assert.equal(header(embed, 'X-Robots-Tag'), 'noindex, follow');
    // the main pattern really excludes /embed/ and nothing else new
    const main = new RegExp(`^${rule('/((?!ads/|embed/).*)').source.replace('(?!', '(?!')}$`);
    assert.ok(main.test('/tools/bmi-calculator') && !main.test('/embed/bmi-calculator') && !main.test('/ads/x'));
});

test('embed pages: the whole calculator registry, noindex, canonical to the tool page, a link back', () => {
    const page = read('src', 'app', 'embed', '[slug]', 'page.tsx');
    assert.match(page, /CALCULATORS\.filter\(\(c\) => c\.compute \|\| c\.widget\)/);
    assert.match(page, /robots: \{ index: false, follow: true \}/);
    assert.match(page, /canonical: `\$\{siteUrl\}\/tools\/\$\{slug\}`/);
    assert.match(page, /Powered by/);
    assert.doesNotMatch(read('src', 'app', 'sitemap.ts'), /\/embed/);
});

test('the layout drops the chrome and analytics on /embed/ only', () => {
    assert.equal(isEmbedPath('/embed/bmi-calculator'), true);
    assert.equal(isEmbedPath('/tools/bmi-calculator'), false);
    assert.equal(isEmbedPath('/embedded-notes'), false);
    assert.equal(isEmbedPath(null), false);
    const layout = read('src', 'app', 'layout.tsx');
    const gated = layout.match(/<HideOnEmbed>([\s\S]*?)<\/HideOnEmbed>/g) ?? [];
    assert.equal(gated.length, 2);
    for (const part of ['<PostHogInit />', '<ClarityInit />', '<DatadogInit />', '<TrafficAnalytics />', '<PublicNav />', '<Footer />',
        '<ConsentBanner />', '<PaywallRoot />', '<StickyExamCta />', '<FloatingDock />']) {
        assert.ok(gated.some((g) => g.includes(part)), `${part} is hidden on embeds`);
    }
    assert.match(layout, /<main id="main-content">\{children\}<\/main>/);
});

test('the copied snippet frames /embed/ and links to the full tool page', () => {
    const code = embedCode('bmi-calculator', 'BMI calculator <with "Asian" cut-offs>', 'https://www.cracklabs.app');
    assert.match(code, /<iframe src="https:\/\/www\.cracklabs\.app\/embed\/bmi-calculator"/);
    assert.match(code, /<a href="https:\/\/www\.cracklabs\.app\/tools\/bmi-calculator">/);
    assert.doesNotMatch(code, /title="[^"]*[<>"&][^"]*" width/); // the title cannot break out of the attribute
    assert.match(read('src', 'app', 'tools', '[slug]', 'page.tsx'), /<EmbedSnippet slug=\{slug\} title=\{def\.title\} siteUrl=\{siteUrl\} \/>/);
});

test('the question of the day can be embedded too, linking back to /daily-question', () => {
    const code = embedCode('daily-question', 'UPSC CMS question of the day', 'https://www.cracklabs.app', { fullPath: '/daily-question', height: 560 });
    assert.match(code, /<iframe src="https:\/\/www\.cracklabs\.app\/embed\/daily-question"[^>]*height="560"/);
    assert.match(code, /<a href="https:\/\/www\.cracklabs\.app\/daily-question">UPSC CMS question of the day<\/a> by CrackCMS/);
    const embed = read('src', 'app', 'embed', 'daily-question', 'page.tsx');
    assert.match(embed, /export const revalidate = 3600;/);
    assert.match(embed, /robots: \{ index: false, follow: true \}/);
    assert.match(embed, /canonical: `\$\{siteUrl\}\/daily-question`/);
    assert.match(embed, /await loadDailyQuestion\(\)/);
    assert.doesNotMatch(embed, /explanation/i, 'no explanation text: the official key only');
    assert.match(read('src', 'app', 'daily-question', 'page.tsx'), /<EmbedSnippet slug="daily-question"/);
    assert.ok(isEmbedPath('/embed/daily-question'));
});
