/**
 * The image library (src/lib/diagrams.ts, public/diagrams/*.svg): every diagram has its file, an accessible title and
 * description, a licence record and no claimed medical review; the tools and proposals that use them point at real
 * diagrams; an article figure renders with its caption.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/diagrams.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DIAGRAMS, diagramSrc, diagramsForTool, getDiagram } from '../../src/lib/diagrams.ts';
import { CALCULATOR_SLUGS } from '../../src/lib/medcalc/registry.ts';
import { BlogArticleBody } from '../../src/components/blog/blogArticleCore.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ROOT = path.resolve(FRONTEND, '..');

test('every library diagram has its SVG, an accessible title and description, and a licence record', () => {
    const files = readdirSync(path.join(FRONTEND, 'public', 'diagrams')).filter((f) => f.endsWith('.svg'));
    assert.deepEqual(files.map((f) => f.replace('.svg', '')).sort(), DIAGRAMS.map((d) => d.id).sort(), 'one file per entry');
    for (const d of DIAGRAMS) {
        const svg = readFileSync(path.join(FRONTEND, 'public', diagramSrc(d)), 'utf8');
        assert.match(svg, new RegExp(`viewBox="0 0 ${d.width} ${d.height}"`), `${d.id}: size matches the record`);
        assert.match(svg, /<title id="t">[^<]+<\/title>/, `${d.id}: title`);
        assert.match(svg, /<desc id="d">[^<]{40,}<\/desc>/, `${d.id}: description`);
        assert.match(svg, /role="img"/);
        assert.doesNotMatch(svg, /<script|on\w+=|href="http/i, `${d.id}: no script or external reference`);
        assert.ok(d.alt.length > 40 && d.caption.length > 40, `${d.id}: alt and caption`);
        assert.equal(d.license, 'CC BY-NC-SA 4.0');
        assert.equal(d.reviewStatus, 'Not yet reviewed by a doctor');
        assert.ok(d.basis.length >= 1 && d.creator && d.permission && d.attribution.includes('CrackCMS'));
        for (const slug of d.tools) assert.ok(CALCULATOR_SLUGS.includes(slug), `${d.id}: tool ${slug} exists`);
    }
    assert.equal(getDiagram('nope'), undefined);
    assert.deepEqual(diagramsForTool('qtc-calculator').map((d) => d.id), ['ecg-normal-complex']);
});

test('the oxygen curve is drawn from the Severinghaus equation (P50 ≈ 26.8 mmHg)', () => {
    const sat = (p: number) => 1 / (23400 / (p ** 3 + 150 * p) + 1);
    assert.ok(Math.abs(sat(26.8) - 0.5) < 0.005);
    assert.ok(Math.abs(sat(40) - 0.75) < 0.01);
    assert.ok(getDiagram('oxyhaemoglobin-dissociation-curve')!.caption.includes('26.8'));
});

test('proposals only reference diagrams that exist, and a figure renders with its caption', () => {
    const dir = path.join(ROOT, 'backend', 'blog_engine', 'seed_data', 'revisions');
    let used = 0;
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
        const body: string = JSON.parse(readFileSync(path.join(dir, file), 'utf8')).body;
        for (const m of body.matchAll(/\]\(\/diagrams\/([a-z0-9-]+)\.svg "/g)) {
            used += 1;
            assert.ok(getDiagram(m[1]), `${file}: ${m[1]} is in the library`);
            assert.ok(existsSync(path.join(FRONTEND, 'public', 'diagrams', `${m[1]}.svg`)));
        }
    }
    assert.ok(used >= 10, `${used} figures in the proposals`);
    const html = renderToStaticMarkup(createElement(BlogArticleBody, {
        markdown: '![Normal ECG beat](/diagrams/ecg-normal-complex.svg "One normal cardiac cycle")',
    }));
    assert.match(html, /<figure class="blog-figure"><img src="\/diagrams\/ecg-normal-complex\.svg" alt="Normal ECG beat"[^>]*\/><figcaption>One normal cardiac cycle<\/figcaption><\/figure>/);
});

test('tool pages show their diagrams and /diagrams is in the sitemap', () => {
    const toolPage = readFileSync(path.join(FRONTEND, 'src', 'app', 'tools', '[slug]', 'page.tsx'), 'utf8');
    assert.match(toolPage, /diagramsForTool\(def\.slug\)/);
    assert.match(readFileSync(path.join(FRONTEND, 'src', 'app', 'sitemap.ts'), 'utf8'), /'\/diagrams'/);
    assert.match(readFileSync(path.join(FRONTEND, 'src', 'app', 'diagrams', 'page.tsx'), 'utf8'), /'@type': 'ImageObject'/);
});
