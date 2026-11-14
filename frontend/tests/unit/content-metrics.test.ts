/**
 * The "Content and trust" panel of /admin/analytics-dashboard (components/admin/ContentTrustPanel.tsx) reads the
 * counts of backend analytics/content_metrics.py: the field names agree, nothing is invented for Search Console.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/content-metrics.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const panel = readFileSync(path.join(FRONTEND, 'src', 'components', 'admin', 'ContentTrustPanel.tsx'), 'utf8');
const backend = readFileSync(path.join(FRONTEND, '..', 'backend', 'analytics', 'content_metrics.py'), 'utf8');

test('every count the panel shows is one the backend returns', () => {
    const used = [...panel.matchAll(/data\.(?:articles|jobs|newsletter|proposals)\.(\w+)/g)].map((m) => m[1]);
    assert.ok(used.length >= 15, `${used.length} counts`);
    for (const name of new Set(used)) assert.ok(backend.includes(`'${name}'`), `backend returns ${name}`);
    assert.match(backend, /'search_console': \{'connected': False/);
});

test('the panel says Search Console is not connected and shows no search numbers', () => {
    assert.match(panel, /Search Console: not connected\./);
    assert.doesNotMatch(panel, /impressions\s*[:=]|clicks\s*[:=]|ctr\s*[:=]/i);
    const page = readFileSync(path.join(FRONTEND, 'src', 'app', 'admin', 'analytics-dashboard', 'page.tsx'), 'utf8');
    assert.match(page, /<ContentTrustPanel \/>/);
    assert.match(readFileSync(path.join(FRONTEND, 'src', 'lib', 'api.ts'), 'utf8'), /getContentMetrics: \(\) =>\s*api\.get\('\/analytics\/admin\/content-metrics\/'/);
});
