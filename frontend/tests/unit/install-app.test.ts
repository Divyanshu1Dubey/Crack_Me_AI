/**
 * Installing the website as an app, with no app store (lib/installApp.ts, components/PWAProvider.tsx,
 * components/InstallAppButton.tsx, public/manifest.json, public/sw.js, app/download). The header's
 * "Download App" button was hidden on phones and, without a browser prompt, only showed an alert().
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/install-app.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    detectInstallEnv, installSteps, installSuggestionDue, isInstalledDisplay, INSTALL_SUGGESTION_SNOOZE_DAYS,
} from '../../src/lib/installApp.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');

const UA = {
    iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1',
    ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
    androidChrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
    samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36',
    edgeWindows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
    chromeWindows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    firefoxMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:127.0) Gecko/20100101 Firefox/127.0',
    safariMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
};

test('the device and browser are read from the user agent (an iPad says it is a Mac)', () => {
    assert.deepEqual(detectInstallEnv(UA.iphoneSafari), { platform: 'ios', browser: 'safari' });
    assert.deepEqual(detectInstallEnv(UA.iphoneChrome), { platform: 'ios', browser: 'chrome' });
    assert.deepEqual(detectInstallEnv(UA.ipad, 5), { platform: 'ios', browser: 'safari' });
    assert.deepEqual(detectInstallEnv(UA.safariMac, 0), { platform: 'desktop', browser: 'safari' });
    assert.deepEqual(detectInstallEnv(UA.androidChrome), { platform: 'android', browser: 'chrome' });
    assert.deepEqual(detectInstallEnv(UA.samsung), { platform: 'android', browser: 'samsung' });
    assert.deepEqual(detectInstallEnv(UA.edgeWindows), { platform: 'desktop', browser: 'edge' });
    assert.deepEqual(detectInstallEnv(UA.chromeWindows), { platform: 'desktop', browser: 'chrome' });
    assert.deepEqual(detectInstallEnv(UA.firefoxMac), { platform: 'desktop', browser: 'firefox' });
    assert.deepEqual(detectInstallEnv(''), { platform: 'desktop', browser: 'other' });
});

test('every device gets steps; the ones that cannot install say what to do instead', () => {
    assert.match(installSteps({ platform: 'ios', browser: 'safari' }).join(' '), /Share.*Add to Home Screen/);
    // Other iOS browsers: the share menu, else Safari.
    assert.match(installSteps({ platform: 'ios', browser: 'chrome' }).join(' '), /Open this page in Safari/);
    assert.doesNotMatch(installSteps({ platform: 'ios', browser: 'safari' }).join(' '), /Open this page in Safari/);
    assert.match(installSteps({ platform: 'android', browser: 'chrome' }).join(' '), /Install app/);
    assert.match(installSteps({ platform: 'android', browser: 'samsung' }).join(' '), /Add page to/);
    assert.match(installSteps({ platform: 'desktop', browser: 'edge' }).join(' '), /Install this site as an app/);
    assert.match(installSteps({ platform: 'desktop', browser: 'safari' }).join(' '), /Add to Dock/);
    assert.match(installSteps({ platform: 'desktop', browser: 'firefox' }).join(' '), /cannot install web apps yet/);
    for (const platform of ['ios', 'android', 'desktop'] as const) {
        assert.ok(installSteps({ platform, browser: 'other' }).length > 0, platform);
    }
});

test('installed apps and a recent "Not now" hide the suggestion', () => {
    assert.equal(isInstalledDisplay(true), true);
    assert.equal(isInstalledDisplay(false, true), true);
    assert.equal(isInstalledDisplay(false, undefined), false);
    const day = 24 * 60 * 60 * 1000;
    const now = Date.UTC(2026, 10, 29);
    assert.equal(installSuggestionDue(null, now), true);
    assert.equal(installSuggestionDue(now - day, now), false);
    assert.equal(installSuggestionDue(now - (INSTALL_SUGGESTION_SNOOZE_DAYS + 1) * day, now), true);
    assert.equal(installSuggestionDue(Number.NaN, now), true);
});

test('the manifest makes the site installable for every exam and opens on the dashboard', () => {
    const manifest = JSON.parse(read('public', 'manifest.json'));
    // The id keeps existing installs the same app (its start_url used to be "/").
    assert.equal(manifest.id, '/');
    assert.equal(manifest.start_url, '/dashboard');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.prefer_related_applications, false);
    // Google Play's app-name limit is 30 characters; the exams are in the description.
    assert.ok(manifest.name.length <= 30, manifest.name);
    assert.match(manifest.description, /NEET PG/);
    assert.ok(manifest.icons.some((i: { sizes: string }) => i.sizes === '192x192'));
    assert.ok(manifest.icons.some((i: { sizes: string }) => i.sizes === '512x512'));
    for (const shortcut of manifest.shortcuts) {
        assert.ok(existsSync(path.join(FRONTEND, 'src', 'app', ...shortcut.url.split('/').filter(Boolean), 'page.tsx')), shortcut.url);
    }
    assert.equal(existsSync(path.join(FRONTEND, 'public', 'site.webmanifest')), false, 'one manifest only');
    assert.match(read('src', 'app', 'layout.tsx'), /manifest: "\/manifest\.json"/);
});

test('the service worker only shows an offline page: it caches no pages, API answers or account data', () => {
    const sw = read('public', 'sw.js');
    assert.match(sw, /addEventListener\('fetch'/);
    assert.match(sw, /request\.mode !== 'navigate'/);
    assert.match(sw, /const OFFLINE_URL = '\/offline\.html'/);
    assert.doesNotMatch(sw, /cache\.put|cache\.addAll|\/api\//);
    assert.ok(existsSync(path.join(FRONTEND, 'public', 'offline.html')));
    const provider = read('src', 'components', 'PWAProvider.tsx');
    assert.doesNotMatch(provider, /alert\(/);
    assert.match(provider, /register\('\/sw\.js'\)/);
});

test('install is offered on phones, computers and public pages, and /download explains it', () => {
    assert.match(read('src', 'components', 'Header.tsx'), /<InstallAppButton variant="header" placement="header" \/>/);
    assert.match(read('src', 'components', 'Sidebar.tsx'), /<InstallAppButton variant="icon" placement="mobile_menu" \/>/);
    assert.match(read('src', 'components', 'PublicNav.tsx'), /<InstallAppButton variant="icon" placement="public_nav" \/>/);
    assert.match(read('src', 'app', 'dashboard', 'page.tsx'), /<InstallAppSuggestion \/>/);
    assert.match(read('src', 'app', '_landing', 'LandingPage.tsx'), /href="\/download"/);
    assert.match(read('src', 'components', 'Footer.tsx'), /href: '\/download'/);
    assert.match(read('src', 'app', 'sitemap.ts'), /path: '\/download'/);
    assert.match(read('src', 'components', 'publicNavRoutes.ts'), /'\/download',/);
    const page = read('src', 'app', 'download', 'page.tsx');
    assert.match(page, /installSteps\(way\.env\)/);
    assert.match(page, /<InstallAppButton variant="block" placement="download_page">/);
});
