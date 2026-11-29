/**
 * The Google Play app (a Trusted Web Activity): Digital Asset Links from environment variables (lib/assetLinks.ts,
 * /.well-known/assetlinks.json), the Play-app mode that sells no plans inside the app (lib/playApp.ts), and the
 * self-service account deletion Play requires (Settings card + the public /account-deletion page).
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/play-app.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetLinks, parseFingerprints } from '../../src/lib/assetLinks.ts';
import { openedByPlayApp, playAppSellsPlans } from '../../src/lib/playApp.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...parts: string[]) => readFileSync(path.join(FRONTEND, ...parts), 'utf8');

const FP = '14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5';

test('asset links: only a valid package and fingerprint produce a statement', () => {
    assert.deepEqual(assetLinks(undefined, FP), []);
    assert.deepEqual(assetLinks('app.cracklabs.twa', ''), []);
    assert.deepEqual(assetLinks('not a package', FP), []);
    assert.deepEqual(assetLinks('app.cracklabs.twa', `${FP.toLowerCase()}, nonsense`), [{
        relation: ['delegate_permission/common.handle_all_urls'],
        target: { namespace: 'android_app', package_name: 'app.cracklabs.twa', sha256_cert_fingerprints: [FP] },
    }]);
    // Two keys (Play App Signing + upload key), duplicates dropped.
    const other = FP.replace(/^14/, '15');
    assert.deepEqual(parseFingerprints(`${FP} ${other},${FP}`), [FP, other]);
    assert.match(read('next.config.ts'), /source: "\/\.well-known\/assetlinks\.json", destination: "\/api\/assetlinks"/);
    assert.match(read('src', 'app', 'api', 'assetlinks', 'route.ts'),
        /assetLinks\(process\.env\.ANDROID_APP_PACKAGE, process\.env\.ANDROID_APP_SHA256_FINGERPRINTS\)/);
});

test('the Play app is recognised by its start URL or referrer, and sells no plans by default', () => {
    assert.equal(openedByPlayApp('?app=android', ''), true);
    assert.equal(openedByPlayApp('app=android&x=1', ''), true);
    assert.equal(openedByPlayApp('', 'android-app://app.cracklabs.twa/'), true);
    assert.equal(openedByPlayApp('?app=ios', 'https://www.google.com/'), false);
    assert.equal(playAppSellsPlans(undefined), false);
    assert.equal(playAppSellsPlans('web'), true);
    // The plans page and the upgrade dialog follow it.
    assert.match(read('src', 'app', 'subscription', 'page.tsx'), /if \(hidePurchases\) return <PlayAppPlans \/>;/);
    const modal = read('src', 'components', 'paywall', 'UpgradeModal.tsx');
    assert.match(modal, /const \{ hidePurchases \} = usePlayApp\(\);/);
    assert.match(modal, /\{hidePurchases \? \(/);
    // The app mode lasts for the session only: a later browser visit is not the app.
    assert.match(read('src', 'lib', 'hooks', 'usePlayApp.ts'), /sessionStorage\.setItem\(PLAY_APP_SESSION_KEY, '1'\)/);
});

test('accounts can be deleted in Settings and the public page explains it', () => {
    assert.match(read('src', 'app', 'settings', 'page.tsx'), /<DeleteAccountCard \/>/);
    const card = read('src', 'components', 'settings', 'DeleteAccountCard.tsx');
    assert.match(card, /disabled=\{typed\.trim\(\) !== 'DELETE' \|\| busy\}/);
    assert.match(card, /authAPI\.deleteAccount\(\)/);
    assert.match(read('src', 'lib', 'api.ts'), /deleteAccount: \(\) => api\.post\('\/auth\/account\/delete\/', \{ confirm: 'DELETE' \}\)/);
    const page = read('src', 'app', 'account-deletion', 'page.tsx');
    assert.match(page, /Settings<\/Link> and scroll to <strong>Delete account<\/strong>/);
    assert.match(page, /support@cracklabs\.app/);
    assert.match(read('src', 'components', 'publicNavRoutes.ts'), /'\/account-deletion',/);
    // Not behind sign-in: Play reviewers and people who cannot sign in must reach it.
    assert.doesNotMatch(read('src', 'utils', 'supabase', 'middleware.ts'), /'\/account-deletion'/);
});
