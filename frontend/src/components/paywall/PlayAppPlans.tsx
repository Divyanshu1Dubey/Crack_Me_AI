'use client';

/**
 * /subscription inside the Google Play app (lib/playApp.ts): plans are not sold in the app, per Google Play's
 * payments policy, and the page does not point to another way to pay. A member sees their active plan; everything
 * they bought works in the app as on the website.
 */
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import { Crown } from 'lucide-react';
import { useAuth } from '@/lib/auth';

function formatDate(iso: string | null | undefined): string | null {
    if (!iso) return null;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function PlayAppPlans() {
    const { user } = useAuth();
    const plan = user?.subscription_info;
    const active = plan?.is_active === true;
    const until = formatDate(plan?.expires_at);
    return (
        <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950">
            <Sidebar />
            <div className="main-content">
                <Header />
                <div className="page-container mx-auto max-w-2xl px-4 py-8">
                    <h1 className="flex items-center gap-2 text-2xl font-bold">
                        <Crown className="h-7 w-7 text-amber-500" aria-hidden="true" /> Your plan
                    </h1>
                    <div className="mt-6 rounded-2xl border border-border bg-card p-6">
                        {active ? (
                            <>
                                <p className="font-semibold">{plan?.plan_display_name || 'Premium'} is active{until ? ` until ${until}` : ''}.</p>
                                <p className="mt-2 text-sm text-muted-foreground">
                                    Every answer and explanation, the mock tests and your AI tutor credits work here exactly as on the website.
                                </p>
                            </>
                        ) : (
                            <>
                                <p className="font-semibold">Plans are not sold in the Android app.</p>
                                <p className="mt-2 text-sm text-muted-foreground">
                                    You can keep practising with the free questions and tests. If you already have a plan, sign in with the same
                                    account and it works here too.
                                </p>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
