/**
 * Hosting the site outside Vercel (Railway runs `next start`, docs/DEPLOY_RAILWAY.md): next.config.ts sends the
 * security headers of vercel.json itself and redirects the bare domain to www, but only off Vercel, so nothing is
 * sent twice while both hosts exist. The Node version is pinned for Railway's builder (Railpack reads .nvmrc).
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/self-hosting.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonicalHostRedirects, securityHeaders } from '../../next.config.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');

test('off Vercel, Next.js sends exactly the security headers of vercel.json', () => {
    const rules = securityHeaders(false, path.join(FRONTEND, 'vercel.json'));
    assert.deepEqual(rules, JSON.parse(read('vercel.json')).headers);
    const site = rules.find((r) => r.source.startsWith('/((?!ads/'))!;
    const keys = new Map(site.headers.map((h) => [h.key, h.value]));
    assert.equal(keys.get('X-Frame-Options'), 'DENY');
    assert.match(keys.get('Content-Security-Policy') ?? '', /default-src 'self'/);
    assert.match(keys.get('Strict-Transport-Security') ?? '', /max-age=31536000/);
    assert.deepEqual(securityHeaders(true), [], 'Vercel applies vercel.json itself');
    assert.throws(() => securityHeaders(false, path.join(FRONTEND, 'no-such-vercel.json')), 'no build without the headers');
});

test('off Vercel, the bare domain redirects permanently to the www host', () => {
    const [rule, ...rest] = canonicalHostRedirects(false, new URL('https://www.cracklabs.app'));
    assert.equal(rest.length, 0);
    assert.deepEqual(rule.has, [{ type: 'host', value: 'cracklabs.app' }]);
    assert.equal(rule.destination, 'https://www.cracklabs.app/:path*');
    assert.equal(rule.permanent, true);
    assert.deepEqual(canonicalHostRedirects(true, new URL('https://www.cracklabs.app')), []);
    assert.deepEqual(canonicalHostRedirects(false, new URL('https://cracklabs.app')), [], 'an apex canonical host needs no redirect');
});

test('the config works when only frontend/ is copied, and Node is pinned', () => {
    const config = read('next.config.ts');
    assert.match(config, /existsSync\(path\.join\(parent, "frontend", "package\.json"\)\) \? parent : process\.cwd\(\)/);
    assert.match(config, /async headers\(\) \{\s+return securityHeaders\(\);/);
    assert.match(config, /async redirects\(\) \{\s+return canonicalHostRedirects\(\);/);
    assert.equal(read('.nvmrc').trim(), '22');
    const pkg = JSON.parse(read('package.json'));
    assert.equal(pkg.scripts.build, 'next build');
    assert.equal(pkg.scripts.start, 'next start', 'Railpack starts the "start" script; next start reads PORT');
});
