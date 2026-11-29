/**
 * The Google Play app (a Trusted Web Activity, android/README.md) opens the site at its start URL with
 * `?app=android`, and Android reports it as the referrer (`android-app://<package>`). A signed-out first launch is
 * redirected to /login?next=%2Fdashboard%3Fapp%3Dandroid, so the `next` parameter counts too.
 *
 * Inside the app (docs/mobile/PLAY_STORE_GUIDE.md) Google Play's payments policy applies to digital purchases, so by
 * default the app sells nothing: no plans, prices, coupons or checkout (members still use everything they bought),
 * and it shows no ads. The inline <head> script from playAppBootScript (app/layout.tsx) decides before the first
 * paint, keeps the answer for the session (sessionStorage, so a later visit in the ordinary browser is not the app)
 * and marks <html>:
 *
 *   data-play-app="1"           ads never load (components/AdSense.tsx, components/PartnerAd.tsx)
 *   data-play-app-sales="off"   every element marked `data-sale` is hidden (globals.css)
 *
 *   NEXT_PUBLIC_PLAY_APP_PURCHASES=web   sells inside the app too (only once the owner is enrolled in a Google Play
 *                                        programme that allows it; see the guide)
 *
 * Free of React and browser globals so Node tests can import it.
 */

export const PLAY_APP_PARAM = 'app';
export const PLAY_APP_VALUE = 'android';
export const PLAY_APP_SESSION_KEY = 'crack_play_app';
export const PLAY_APP_ATTR = 'data-play-app';
export const PLAY_APP_SALES_ATTR = 'data-play-app-sales';

function markedInQuery(search: string): boolean {
    const params = new URLSearchParams(search);
    if (params.get(PLAY_APP_PARAM) === PLAY_APP_VALUE) return true;
    const next = params.get('next') || '';
    const query = next.indexOf('?');
    return query >= 0 && new URLSearchParams(next.slice(query + 1)).get(PLAY_APP_PARAM) === PLAY_APP_VALUE;
}

/** True for a page opened by the Play app: `?app=android` (also inside `next`), or an `android-app://` referrer. */
export function openedByPlayApp(search: string, referrer: string): boolean {
    return markedInQuery(search || '') || (referrer || '').startsWith('android-app://');
}

/** Whether plans may be sold inside the Play app (NEXT_PUBLIC_PLAY_APP_PURCHASES). */
export function playAppSellsPlans(setting: string | undefined): boolean {
    return (setting || '').trim().toLowerCase() === 'web';
}

interface FlagStore {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

/** The session's flag: already set, or set now when this page was opened by the app (storage errors: this page only). */
export function rememberPlayApp(store: FlagStore | null | undefined, search: string, referrer: string): boolean {
    const opened = openedByPlayApp(search, referrer);
    try {
        if (store?.getItem(PLAY_APP_SESSION_KEY) === '1') return true;
        if (opened) store?.setItem(PLAY_APP_SESSION_KEY, '1');
    } catch {
        /* storage blocked: this page's own signals only */
    }
    return opened;
}

/** Whether <html> carries the Play-app mark (set by the boot script before the first paint). */
export function isPlayAppDocument(
    doc: { documentElement?: { hasAttribute(name: string): boolean } | null } | null | undefined,
): boolean {
    try {
        return Boolean(doc?.documentElement?.hasAttribute(PLAY_APP_ATTR));
    } catch {
        return false;
    }
}

/**
 * The inline <head> script (app/layout.tsx): rememberPlayApp's rules, then the <html> marks. Self-contained ES5, so
 * it runs before the page is painted and no price or ad flashes; `sellsPlans` = playAppSellsPlans(...) at build time.
 */
export function playAppBootScript(sellsPlans: boolean): string {
    const q = JSON.stringify;
    return [
        '(function(){try{',
        `var d=document,k=${q(PLAY_APP_SESSION_KEY)},s=null,on=false;`,
        'try{s=window.sessionStorage}catch(e){}',
        `function m(x){var p=new URLSearchParams(x);if(p.get(${q(PLAY_APP_PARAM)})===${q(PLAY_APP_VALUE)})return true;`,
        `var n=p.get('next')||'',i=n.indexOf('?');`,
        `return i>=0&&new URLSearchParams(n.slice(i+1)).get(${q(PLAY_APP_PARAM)})===${q(PLAY_APP_VALUE)}}`,
        "var o=m(location.search)||String(d.referrer||'').indexOf('android-app://')===0;",
        "try{on=!!s&&s.getItem(k)==='1';if(!on&&o&&s)s.setItem(k,'1')}catch(e){}",
        'if(on||o){',
        `d.documentElement.setAttribute(${q(PLAY_APP_ATTR)},'1');`,
        sellsPlans ? '' : `d.documentElement.setAttribute(${q(PLAY_APP_SALES_ATTR)},'off');`,
        '}}catch(e){}})();',
    ].join('');
}
