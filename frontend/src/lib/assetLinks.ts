/**
 * Digital Asset Links for the Android app, a Trusted Web Activity (android/README.md): the statement that lets
 * the Play Store app with this package name and signing certificate open the site full screen, without a browser
 * bar. Served at /.well-known/assetlinks.json (next.config.ts rewrite -> app/api/assetlinks/route.ts) from two
 * environment variables on the frontend host:
 *
 *   ANDROID_APP_PACKAGE               the app's package name, e.g. app.cracklabs.twa
 *   ANDROID_APP_SHA256_FINGERPRINTS   SHA-256 certificate fingerprints, comma-separated: every app signing key
 *                                     Play Console shows (Protected with Play > Play Store protection > Manage
 *                                     Play app signing; Google asks for all of them), plus the upload key to test a
 *                                     build installed outside Play
 *
 * Until both are set (and valid) the list is empty, so no app is trusted by mistake. Free of imports for Node tests.
 */

export interface AssetLink {
    relation: string[];
    target: { namespace: 'android_app'; package_name: string; sha256_cert_fingerprints: string[] };
}

// 32 bytes as colon-separated upper-case hex, the form Play Console and keytool print.
const FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
// Android package names: at least two segments, each starting with a letter.
const PACKAGE = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;

/** The valid fingerprints in a comma- or space-separated list (upper-cased; others dropped). */
export function parseFingerprints(raw: string | undefined | null): string[] {
    return Array.from(new Set(
        (raw || '').split(/[\s,]+/).map((f) => f.trim().toUpperCase()).filter((f) => FINGERPRINT.test(f)),
    ));
}

/** The assetlinks.json body for the configured app, or [] when it is not (fully) configured. */
export function assetLinks(pkg: string | undefined | null, rawFingerprints: string | undefined | null): AssetLink[] {
    const packageName = (pkg || '').trim();
    const fingerprints = parseFingerprints(rawFingerprints);
    if (!PACKAGE.test(packageName) || fingerprints.length === 0) return [];
    return [{
        relation: ['delegate_permission/common.handle_all_urls'],
        target: { namespace: 'android_app', package_name: packageName, sha256_cert_fingerprints: fingerprints },
    }];
}
