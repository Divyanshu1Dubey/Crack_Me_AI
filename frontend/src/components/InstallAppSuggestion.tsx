'use client';

/**
 * A small card on phones suggesting to install the app (lib/installApp.ts). Shown only where installing works:
 * on Android once the browser offers its install prompt, on iPhone and iPad always (Safari never prompts, so the
 * button shows the steps). Hidden on computers, once installed, and for 14 days after "Not now".
 */
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import InstallAppButton from '@/components/InstallAppButton';
import { usePWA } from '@/components/PWAProvider';
import { detectInstallEnv, installSuggestionDue } from '@/lib/installApp';

const DISMISSED_KEY = 'install_suggestion_dismissed_at';

export default function InstallAppSuggestion() {
    const { canPrompt, installed } = usePWA();
    const [show, setShow] = useState(false);

    useEffect(() => {
        let dismissedAt: number | null = null;
        try {
            const raw = localStorage.getItem(DISMISSED_KEY);
            dismissedAt = raw ? Number(raw) : null;
        } catch {
            /* storage unavailable: show it */
        }
        const env = detectInstallEnv(navigator.userAgent, navigator.maxTouchPoints);
        const installable = canPrompt || env.platform === 'ios';
        setShow(env.platform !== 'desktop' && installable && !installed && installSuggestionDue(dismissedAt, Date.now()));
    }, [canPrompt, installed]);

    if (!show) return null;

    const dismiss = () => {
        try {
            localStorage.setItem(DISMISSED_KEY, String(Date.now()));
        } catch {
            /* the card still closes */
        }
        setShow(false);
    };

    return (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-3 md:hidden">
            <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">Install CrackCMS on your phone</p>
                <p className="text-xs text-muted-foreground">Open it from your home screen like an app. No Play Store needed.</p>
            </div>
            <InstallAppButton variant="block" placement="dashboard_suggestion" className="h-9 px-3 text-sm">Install</InstallAppButton>
            <button type="button" onClick={dismiss} aria-label="Not now"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
                <X className="h-4 w-4" aria-hidden="true" />
            </button>
        </div>
    );
}
