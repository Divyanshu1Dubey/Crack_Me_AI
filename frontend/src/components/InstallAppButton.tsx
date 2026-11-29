'use client';

/**
 * "Install app" / "Download App": installs the website as an app from the browser, no app store (lib/installApp.ts).
 * Where the browser has an install prompt (Chrome, Edge, Samsung Internet), one click opens it; elsewhere, or after
 * the prompt was dismissed, a dialog shows the steps for the visitor's phone or computer. Hidden once installed,
 * except the `block` variant, which then says so.
 */
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { CheckCircle2, Download, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePWA } from '@/components/PWAProvider';
import { analytics } from '@/lib/analytics';
import { detectInstallEnv, installSteps, type InstallEnv } from '@/lib/installApp';

type Variant = 'header' | 'icon' | 'block';

interface Props {
    variant?: Variant;
    /** Where the button is, for the analytics event (e.g. "header", "download_page"). */
    placement: string;
    className?: string;
    children?: ReactNode;
}

const DEVICE_NAME: Record<InstallEnv['platform'], string> = {
    ios: 'iPhone or iPad',
    android: 'Android phone',
    desktop: 'computer',
};

export default function InstallAppButton({ variant = 'block', placement, className = '', children }: Props) {
    const { canPrompt, installed, promptInstall } = usePWA();
    const [env, setEnv] = useState<InstallEnv | null>(null);
    const [open, setOpen] = useState(false);

    // The user agent is only known in the browser (server HTML renders the generic button).
    useEffect(() => {
        setEnv(detectInstallEnv(navigator.userAgent, navigator.maxTouchPoints));
    }, []);

    const onClick = async () => {
        analytics.event('cta_click', { cta: 'install_app', placement, prompt: canPrompt ? 'browser' : 'steps' });
        if (canPrompt) {
            const outcome = await promptInstall();
            analytics.event('cta_click', { cta: 'install_app_result', placement, outcome });
            if (outcome !== 'unavailable') return;
        }
        setOpen(true);
    };

    if (installed && variant !== 'block') return null;

    let trigger: ReactNode;
    if (variant === 'header') {
        trigger = (
            <Button variant="outline" size="sm" onClick={onClick} aria-label="Download the app"
                className={`gap-2 rounded-full border-primary/20 text-primary hover:bg-primary/10 ${className}`}>
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span className="hidden xl:inline">Download App</span>
            </Button>
        );
    } else if (variant === 'icon') {
        trigger = (
            <button type="button" onClick={onClick} aria-label="Install the app" title="Install the app"
                className={`flex items-center justify-center w-9 h-9 rounded-xl border border-border bg-background text-foreground hover:bg-muted transition-colors ${className}`}>
                <Download className="w-4 h-4" aria-hidden="true" />
            </button>
        );
    } else if (installed) {
        trigger = (
            <p className={`inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300 ${className}`}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> The app is installed on this device
            </p>
        );
    } else {
        trigger = (
            <Button size="lg" onClick={onClick} className={`gap-2 rounded-xl ${className}`}>
                <Download className="h-5 w-5" aria-hidden="true" />
                {children ?? 'Install the app'}
            </Button>
        );
    }

    const steps = env ? installSteps(env) : [];
    return (
        <>
            {trigger}
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Install CrackCMS{env ? ` on your ${DEVICE_NAME[env.platform]}` : ''}</DialogTitle>
                        <DialogDescription>
                            No Play Store or App Store needed: the app installs from your browser, opens full screen from your
                            home screen, and updates itself.
                        </DialogDescription>
                    </DialogHeader>
                    <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground">
                        {steps.map((step) => <li key={step}>{step}</li>)}
                    </ol>
                    <p className="text-xs text-muted-foreground">
                        Other devices: <Link href="/download" className="font-medium text-primary hover:underline" onClick={() => setOpen(false)}>see the steps for every phone and computer</Link>.
                    </p>
                </DialogContent>
            </Dialog>
        </>
    );
}
