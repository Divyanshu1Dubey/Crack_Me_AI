'use client';

/**
 * Inside the Google Play app (lib/playApp.ts)? The <head> boot script has usually marked <html> on the app's first
 * page and remembers it for the session (sessionStorage), so a later visit in the ordinary browser is not the app.
 * `hidePurchases`: nothing is sold in the app (Google Play's payments policy) unless NEXT_PUBLIC_PLAY_APP_PURCHASES=web.
 */
import { useEffect, useState } from 'react';
import { isPlayAppDocument, playAppSellsPlans, rememberPlayApp } from '@/lib/playApp';

export function usePlayApp(): { inPlayApp: boolean; hidePurchases: boolean } {
    const [inPlayApp, setInPlayApp] = useState(false);

    useEffect(() => {
        let store: Storage | null = null;
        try {
            store = window.sessionStorage;
        } catch {
            store = null;
        }
        setInPlayApp(isPlayAppDocument(document) || rememberPlayApp(store, window.location.search, document.referrer));
    }, []);

    return { inPlayApp, hidePurchases: inPlayApp && !playAppSellsPlans(process.env.NEXT_PUBLIC_PLAY_APP_PURCHASES) };
}
