'use client';

/**
 * Install the website as an app (lib/installApp.ts): registers the service worker (public/sw.js), keeps the
 * browser's install prompt (`beforeinstallprompt`: Chrome, Edge, Samsung Internet) for the install buttons, and
 * knows when the page already runs as an installed app. Browsers without a prompt (Safari, Firefox) get the
 * install steps from components/InstallAppButton.tsx instead of the old browser alert.
 */
import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { isInstalledDisplay } from '@/lib/installApp';

type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PWAContextType {
    /** The browser offered its install prompt (and the app is not installed). */
    canPrompt: boolean;
    /** Running as an installed app, or installed during this visit. */
    installed: boolean;
    /** Shows the browser's install prompt; 'unavailable' when the browser has none to show. */
    promptInstall: () => Promise<InstallOutcome>;
}

const PWAContext = createContext<PWAContextType>({
    canPrompt: false,
    installed: false,
    promptInstall: async () => 'unavailable',
});

export const usePWA = () => useContext(PWAContext);

export default function PWAProvider({ children }: { children: ReactNode }) {
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [installed, setInstalled] = useState(false);

    useEffect(() => {
        // The service worker makes the site installable and shows an offline page instead of the browser's
        // error. Not in development, where a worker would outlive code reloads.
        if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
            navigator.serviceWorker.register('/sw.js').catch(() => {
                /* installing still works where the browser does not need a worker */
            });
        }

        const standalone = window.matchMedia?.('(display-mode: standalone)');
        const syncInstalled = () => setInstalled(isInstalledDisplay(
            Boolean(standalone?.matches),
            (navigator as Navigator & { standalone?: boolean }).standalone,
        ));
        syncInstalled();
        standalone?.addEventListener?.('change', syncInstalled);

        const onPrompt = (e: Event) => {
            // Keep the prompt for our buttons instead of the browser's mini-infobar.
            e.preventDefault();
            setDeferredPrompt(e as BeforeInstallPromptEvent);
        };
        const onInstalled = () => {
            setInstalled(true);
            setDeferredPrompt(null);
        };
        window.addEventListener('beforeinstallprompt', onPrompt);
        window.addEventListener('appinstalled', onInstalled);
        return () => {
            standalone?.removeEventListener?.('change', syncInstalled);
            window.removeEventListener('beforeinstallprompt', onPrompt);
            window.removeEventListener('appinstalled', onInstalled);
        };
    }, []);

    const promptInstall = useCallback(async (): Promise<InstallOutcome> => {
        if (!deferredPrompt) return 'unavailable';
        // A prompt can be shown once; the browser fires a new event when it may be shown again.
        setDeferredPrompt(null);
        try {
            await deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            if (outcome === 'accepted') setInstalled(true);
            return outcome;
        } catch {
            return 'unavailable';
        }
    }, [deferredPrompt]);

    return (
        <PWAContext.Provider value={{ canPrompt: Boolean(deferredPrompt) && !installed, installed, promptInstall }}>
            {children}
        </PWAContext.Provider>
    );
}
