/**
 * Installing the website as an app (a progressive web app: public/manifest.json + public/sw.js), with no app
 * store. Chrome, Edge and Samsung Internet on Android and on computers can show their own install prompt
 * (`beforeinstallprompt`, components/PWAProvider.tsx); Safari and Firefox never do, so the install button shows
 * the steps for the visitor's device instead. Free of React and browser globals so Node tests can import it.
 */

export type InstallPlatform = 'ios' | 'android' | 'desktop';
export type InstallBrowser = 'safari' | 'chrome' | 'edge' | 'samsung' | 'firefox' | 'other';

export interface InstallEnv {
    platform: InstallPlatform;
    browser: InstallBrowser;
}

/**
 * The visitor's platform and browser from the user agent. iPadOS 13+ reports itself as a Mac: a "Macintosh"
 * with a touch screen (`maxTouchPoints` > 1) is an iPad.
 */
export function detectInstallEnv(userAgent: string, maxTouchPoints = 0): InstallEnv {
    const ua = userAgent || '';
    const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
    const platform: InstallPlatform = ios ? 'ios' : /Android/i.test(ua) ? 'android' : 'desktop';
    let browser: InstallBrowser = 'other';
    // Order matters: Edge and Samsung Internet also say "Chrome", every iOS browser also says "Safari".
    if (/EdgA?\/|EdgiOS\//i.test(ua)) browser = 'edge';
    else if (/SamsungBrowser\//i.test(ua)) browser = 'samsung';
    else if (/Firefox\/|FxiOS\//i.test(ua)) browser = 'firefox';
    else if (/CriOS\/|Chrome\//i.test(ua)) browser = 'chrome';
    else if (/Safari\//i.test(ua)) browser = 'safari';
    return { platform, browser };
}

/** Steps to install when the browser shows no install prompt of its own (or it was dismissed). */
export function installSteps({ platform, browser }: InstallEnv): string[] {
    if (platform === 'ios') {
        const steps = [
            'Tap the Share button (the square with an arrow pointing up).',
            'Scroll down and tap "Add to Home Screen".',
            'Tap "Add". CrackCMS now opens from your home screen like any other app.',
        ];
        // Since iOS 16.4 other browsers can add to the home screen too; older iOS needs Safari.
        return browser === 'safari'
            ? steps
            : [...steps, 'No "Add to Home Screen" in the share menu? Open this page in Safari and add it from there.'];
    }
    if (platform === 'android') {
        if (browser === 'samsung') {
            return ['Tap the menu (☰) at the bottom of the screen.', 'Tap "Add page to", then "Home screen".'];
        }
        return [
            'Open the browser menu (⋮) at the top right.',
            'Tap "Install app" or "Add to Home screen".',
            'Confirm with "Install" or "Add". The app icon appears on your home screen.',
        ];
    }
    // Computers
    if (browser === 'safari') return ['In the menu bar choose File, then "Add to Dock" (macOS Sonoma or later).'];
    if (browser === 'edge') return ['Open the menu (…) at the top right.', 'Choose Apps, then "Install this site as an app".'];
    if (browser === 'firefox') {
        return ['Firefox on computers cannot install web apps yet: open this page in Chrome, Edge or Safari and install it there.'];
    }
    return [
        'Click the install icon at the right end of the address bar,',
        'or open the browser menu (⋮) and choose "Install CrackCMS" (in recent versions under "Cast, save and share").',
    ];
}

/** True when the page runs as an installed app (`display-mode: standalone`, or Safari's `navigator.standalone`). */
export function isInstalledDisplay(standaloneMediaMatches: boolean, navigatorStandalone?: boolean): boolean {
    return standaloneMediaMatches || navigatorStandalone === true;
}

/** How long a dismissed install suggestion stays hidden. */
export const INSTALL_SUGGESTION_SNOOZE_DAYS = 14;

/** Whether the dashboard's install suggestion may show again, given when it was dismissed (ms since epoch). */
export function installSuggestionDue(dismissedAt: number | null, now: number): boolean {
    if (!dismissedAt || !Number.isFinite(dismissedAt)) return true;
    return now - dismissedAt >= INSTALL_SUGGESTION_SNOOZE_DAYS * 24 * 60 * 60 * 1000;
}
