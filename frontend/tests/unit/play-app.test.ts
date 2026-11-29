/**
 * The Google Play app (a Trusted Web Activity): Digital Asset Links from environment variables (lib/assetLinks.ts,
 * /.well-known/assetlinks.json); the Play-app mode that sells nothing and shows no ads inside the app (lib/playApp.ts,
 * the <head> boot script, data-sale); the reporting Google Play requires (AI answers, discussion posts and blocks);
 * and the self-service account deletion Play requires (Settings card + the public /account-deletion page).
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
import {
    PLAY_APP_ATTR, PLAY_APP_SALES_ATTR, PLAY_APP_SESSION_KEY, isPlayAppDocument, openedByPlayApp, playAppBootScript,
    playAppSellsPlans, rememberPlayApp,
} from '../../src/lib/playApp.ts';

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
    // Several keys (Play's app signing keys + the upload key), duplicates dropped.
    const other = FP.replace(/^14/, '15');
    assert.deepEqual(parseFingerprints(`${FP} ${other},${FP}`), [FP, other]);
    assert.match(read('next.config.ts'), /source: "\/\.well-known\/assetlinks\.json", destination: "\/api\/assetlinks"/);
    assert.match(read('src', 'app', 'api', 'assetlinks', 'route.ts'),
        /assetLinks\(process\.env\.ANDROID_APP_PACKAGE, process\.env\.ANDROID_APP_SHA256_FINGERPRINTS\)/);
});

test('the Play app is recognised by its start URL, the sign-in redirect or its referrer', () => {
    assert.equal(openedByPlayApp('?app=android', ''), true);
    assert.equal(openedByPlayApp('app=android&x=1', ''), true);
    // A signed-out first launch: /dashboard?app=android -> /login?next=/dashboard?app=android.
    assert.equal(openedByPlayApp(`?next=${encodeURIComponent('/dashboard?app=android')}`, ''), true);
    assert.equal(openedByPlayApp('', 'android-app://app.cracklabs.twa/'), true);
    assert.equal(openedByPlayApp('?app=ios', 'https://www.google.com/'), false);
    assert.equal(openedByPlayApp(`?next=${encodeURIComponent('/dashboard')}`, ''), false);
    assert.equal(playAppSellsPlans(undefined), false);
    assert.equal(playAppSellsPlans('web'), true);
});

/** Runs the <head> boot script against a fake browser; returns the <html> marks and the session flag. */
function runBoot(script: string, search: string, referrer: string, stored: string | null = null) {
    const marks: Record<string, string> = {};
    const store = new Map<string, string>(stored ? [[PLAY_APP_SESSION_KEY, stored]] : []);
    const sessionStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, v); },
    };
    const document = { referrer, documentElement: { setAttribute: (n: string, v: string) => { marks[n] = v; } } };
    new Function('window', 'document', 'location', script)({ sessionStorage }, document, { search });
    return { marks, flag: store.get(PLAY_APP_SESSION_KEY) ?? null };
}

test('the boot script marks <html> before the first paint and keeps the app mode for the session', () => {
    const script = playAppBootScript(false);
    const cases: Array<[string, string, string | null]> = [
        ['?app=android', '', null],
        [`?next=${encodeURIComponent('/dashboard?app=android')}`, '', null],
        ['', 'android-app://app.cracklabs.twa/', null],
        ['', '', '1'],                         // a later page of the same app session
        ['', 'https://www.google.com/', null], // the ordinary browser
        ['?app=web', '', null],
    ];
    for (const [search, referrer, stored] of cases) {
        const { marks, flag } = runBoot(script, search, referrer, stored);
        const store = new Map<string, string>(stored ? [[PLAY_APP_SESSION_KEY, stored]] : []);
        const expected = rememberPlayApp({
            getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, v); },
        }, search, referrer);
        // The inline script and lib/playApp.ts follow the same rules.
        assert.equal(PLAY_APP_ATTR in marks, expected, `${search} ${referrer}`);
        assert.equal(flag === '1', expected, `${search} ${referrer}`);
        if (expected) assert.equal(marks[PLAY_APP_SALES_ATTR], 'off');
    }
    // NEXT_PUBLIC_PLAY_APP_PURCHASES=web: still the app (no ads), but sales are not hidden.
    const selling = runBoot(playAppBootScript(true), '?app=android', '');
    assert.deepEqual(selling.marks, { [PLAY_APP_ATTR]: '1' });
    // Storage blocked: the page's own signals still count.
    assert.equal(rememberPlayApp({ getItem: () => { throw new Error('blocked'); }, setItem: () => {} }, '?app=android', ''), true);
    assert.equal(isPlayAppDocument({ documentElement: { hasAttribute: (n) => n === PLAY_APP_ATTR } }), true);
    assert.equal(isPlayAppDocument(undefined), false);
    assert.match(read('src', 'app', 'layout.tsx'),
        /<Script id="play-app-boot" strategy="beforeInteractive">\s*\{playAppBootScript\(playAppSellsPlans\(process\.env\.NEXT_PUBLIC_PLAY_APP_PURCHASES\)\)\}/);
});

test('nothing is sold and no ads load inside the Play app', () => {
    assert.match(read('src', 'app', 'globals.css'), /html\[data-play-app-sales="off"\] \[data-sale\] \{\s*display: none !important;/);
    // Every price and purchase call to action outside the plans page carries data-sale.
    assert.match(read('src', 'app', '_landing', 'LandingPage.tsx'), /<section data-sale className="relative px-4 py-24/);
    assert.match(read('src', 'app', 'dashboard', 'page.tsx'), /<p data-sale [^>]*>Unlock from ₹129\/month →<\/p>/);
    const banner = read('src', 'components', 'paywall', 'UsageBanner.tsx');
    assert.equal((banner.match(/data-sale/g) || []).length, 3);
    assert.match(read('src', 'app', 'tokens', 'page.tsx'), /<div data-sale className="mb-8">/);
    for (const file of [['src', 'components', 'question', 'ExamQuestionBank.tsx'], ['src', 'app', 'tests', '[id]', 'page.tsx']]) {
        assert.match(read(...file), /<Link data-sale href="\/tokens"/, file.join('/'));
    }
    // The plans page and the upgrade dialog sell nothing in the app.
    assert.match(read('src', 'app', 'subscription', 'page.tsx'), /if \(hidePurchases\) return <PlayAppPlans \/>;/);
    const modal = read('src', 'components', 'paywall', 'UpgradeModal.tsx');
    assert.match(modal, /const \{ hidePurchases \} = usePlayApp\(\);/);
    assert.match(modal, /\{hidePurchases \? \(/);
    // No ads: the store listing declares none.
    assert.match(read('src', 'components', 'AdSense.tsx'), /if \(!configured \|\| isPlayAppDocument\(document\)\) return;/);
    assert.match(read('src', 'components', 'PartnerAd.tsx'), /if \(!ENABLED \|\| isPlayAppDocument\(document\)\) return;/);
});

test('AI answers and discussion posts can be reported, and learners blocked, inside the app', () => {
    const feedback = read('src', 'components', 'ai', 'AiAnswerFeedback.tsx');
    assert.match(feedback, /aiAPI\.feedback\(\{/);
    assert.match(feedback, /report_reason: helpful \? '' : `\$\{source\}: \$\{reason\}`/);
    assert.match(read('src', 'lib', 'api.ts'), /feedback: \(data: \{[^}]*\}\) =>\s*api\.post\('\/ai\/feedback\/', data\)/);
    assert.match(read('src', 'app', 'ai-tutor', 'page.tsx'), /<AiAnswerFeedback query=\{messages\[i - 1\]\.content\} response=\{msg\.content\} source="ai_tutor" \/>/);
    assert.match(read('src', 'app', 'generate', 'page.tsx'), /source="question_generator"/);

    const thread = read('src', 'components', 'DiscussionThread.tsx');
    assert.match(thread, /discussionsAPI\.report\(post\.id, reason, details\.trim\(\)\)/);
    assert.match(thread, /discussionsAPI\.blockAuthor\(post\.id\)/);
    assert.match(thread, /if \(post\.is_own\) return null;/);
    assert.equal((thread.match(/<PostActions post=\{/g) || []).length, 2, 'threads and replies');
    assert.match(thread, /posts must follow the <Link href="\/terms"/);
    const api = read('src', 'lib', 'api.ts');
    assert.match(api, /report: \(id: number, reason: string, details\?: string\) =>\s*api\.post\(`\/questions\/discussions\/\$\{id\}\/report\/`/);
    assert.match(api, /blockAuthor: \(id: number\) => api\.post\(`\/questions\/discussions\/\$\{id\}\/block\/`\)/);
    assert.match(api, /unblock: \(userId: number\) => api\.delete\(`\/questions\/blocked-users\/\$\{userId\}\/`\)/);
    assert.match(read('src', 'app', 'settings', 'page.tsx'), /<BlockedUsersCard \/>/);
});

test('the app says it is independent, and the policies match how deletion and renewal work', () => {
    assert.match(read('src', 'components', 'Footer.tsx'),
        /is an independent study platform\. It is not affiliated with, endorsed by or acting for UPSC/);
    const privacy = read('src', 'app', 'privacy-policy', 'page.tsx');
    assert.match(privacy, /<Link href="\/account-deletion">Delete your account<\/Link>/);
    assert.match(privacy, /Payment and subscription records are kept,\s+as tax law requires/);
    const refund = read('src', 'app', 'refund-policy', 'page.tsx');
    assert.doesNotMatch(refund, /auto-renew/i);
    assert.match(refund, /do\s+not renew automatically/);
});

test('accounts can be deleted in Settings and the public page explains it', () => {
    assert.match(read('src', 'app', 'settings', 'page.tsx'), /<DeleteAccountCard \/>/);
    const card = read('src', 'components', 'settings', 'DeleteAccountCard.tsx');
    assert.match(card, /disabled=\{typed\.trim\(\) !== 'DELETE' \|\| busy\}/);
    assert.match(card, /authAPI\.deleteAccount\(\)/);
    assert.match(read('src', 'lib', 'api.ts'), /deleteAccount: \(\) => api\.post\('\/auth\/account\/delete\/', \{ confirm: 'DELETE' \}\)/);
    const page = read('src', 'app', 'account-deletion', 'page.tsx');
    assert.match(page, /Settings<\/Link> and scroll to <strong>Delete account<\/strong>/);
    // The address every page uses: cracklabs.app has no mail servers, so support@cracklabs.app bounced.
    assert.match(page, /const SUPPORT_EMAIL = 'crackwith\.ai@gmail\.com';/);
    for (const file of [page, card, read('src', 'app', 'subscription', 'page.tsx')]) {
        assert.doesNotMatch(file, /support@cracklabs\.app/);
    }
    assert.match(page, /in the \{siteName\} app for Android/);
    assert.match(read('src', 'components', 'publicNavRoutes.ts'), /'\/account-deletion',/);
    // Not behind sign-in: Play reviewers and people who cannot sign in must reach it.
    assert.doesNotMatch(read('src', 'utils', 'supabase', 'middleware.ts'), /'\/account-deletion'/);
});
