/**
 * The Google Play app (a Trusted Web Activity, android/README.md) opens the site at its start URL with
 * `?app=android`, and Android reports it as the referrer (`android-app://<package>`). Inside it, Google Play's
 * payments policy applies to digital purchases (docs/mobile/PLAY_STORE_GUIDE.md): by default the app does not sell
 * plans (no Razorpay checkout, no "buy on the website" link); members still use everything they bought.
 *
 *   NEXT_PUBLIC_PLAY_APP_PURCHASES=web   shows the website's checkout inside the app too (only once the owner is
 *                                        enrolled in a Google Play programme that allows it; see the guide)
 *
 * Free of React and browser globals so Node tests can import it.
 */

export const PLAY_APP_PARAM = 'app';
export const PLAY_APP_VALUE = 'android';
export const PLAY_APP_SESSION_KEY = 'crack_play_app';

/** True for a page opened by the Play app: `?app=android`, or an `android-app://` referrer. */
export function openedByPlayApp(search: string, referrer: string): boolean {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    return params.get(PLAY_APP_PARAM) === PLAY_APP_VALUE || (referrer || '').startsWith('android-app://');
}

/** Whether plans may be sold inside the Play app (NEXT_PUBLIC_PLAY_APP_PURCHASES). */
export function playAppSellsPlans(setting: string | undefined): boolean {
    return (setting || '').trim().toLowerCase() === 'web';
}
