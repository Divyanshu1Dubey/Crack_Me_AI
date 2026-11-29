'use client';

/**
 * Inside the Google Play app (lib/playApp.ts)? The first page of an app session carries `?app=android` (or an
 * android-app:// referrer); the flag then lasts for the session (sessionStorage), so a later visit in the ordinary
 * browser is not treated as the app. `hidePurchases`: plans are not sold in the app (Google Play's payments policy).
 */
import { useEffect, useState } from 'react';
import { PLAY_APP_SESSION_KEY, openedByPlayApp, playAppSellsPlans } from '@/lib/playApp';

export function usePlayApp(): { inPlayApp: boolean; hidePurchases: boolean } {
    const [inPlayApp, setInPlayApp] = useState(false);

    useEffect(() => {
        let flagged = false;
        try {
            flagged = sessionStorage.getItem(PLAY_APP_SESSION_KEY) === '1';
            if (!flagged && openedByPlayApp(window.location.search, document.referrer)) {
                sessionStorage.setItem(PLAY_APP_SESSION_KEY, '1');
                flagged = true;
            }
        } catch {
            flagged = openedByPlayApp(window.location.search, document.referrer);
        }
        setInPlayApp(flagged);
    }, []);

    return { inPlayApp, hidePurchases: inPlayApp && !playAppSellsPlans(process.env.NEXT_PUBLIC_PLAY_APP_PURCHASES) };
}
