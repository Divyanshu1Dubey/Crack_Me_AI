import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Trash2 } from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import { buildPageMetadata } from '@/lib/metadata';
import { siteName } from '@/lib/seo';
import DeletionDoneNotice from './DeletionDoneNotice';

// How to delete an account (Google Play asks for this web link, usable without the app). The deletion itself:
// Settings > Delete account (components/settings/DeleteAccountCard.tsx; backend accounts/account_deletion.py).
// A static page with its own canonical and og:url, so /account-deletion?done=1 is not a second indexable URL; the
// "account deleted" notice reads ?done=1 in the browser (DeletionDoneNotice).
export const metadata: Metadata = buildPageMetadata({
    title: 'Delete your account',
    description: `How to delete your ${siteName} account and what happens to your data.`,
    path: '/account-deletion',
});

// The address the whole site uses (Footer, contact page, privacy policy); cracklabs.app receives no mail.
const SUPPORT_EMAIL = 'crackwith.ai@gmail.com';

const DELETED = [
    'Your name, email address, phone number and profile (college, state, study preferences, photo)',
    'Your answers, test attempts, scores, streaks, badges and progress',
    'Your notes, flashcards, bookmarks, mistake notebook and quests',
    'Your discussion posts, votes, reports and blocks, AI tutor chats and feedback messages',
    'Your sign-in links (Google), sessions and registered devices',
];

const KEPT = [
    'Payment and subscription records, which tax law requires us to keep. They stay linked to an anonymous closed account, not to your name or email.',
    'Reports of errors in questions, without your name, so the correction can stay.',
];

export default function AccountDeletionPage() {
    return (
        <div className="min-h-screen bg-background text-foreground">
            <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
                <Breadcrumbs items={[{ name: 'Delete your account', path: '/account-deletion' }]} />
            </div>
            <div className="mx-auto max-w-3xl space-y-8 px-4 pb-16 pt-8 sm:px-6">
                <DeletionDoneNotice />
                <header>
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Your data
                    </p>
                    <h1 className="mt-2 text-3xl font-black tracking-tight">Delete your {siteName} account</h1>
                    <p className="mt-3 text-muted-foreground">
                        You can delete your account yourself at any time, on the website or in the {siteName} app for Android. Deleting it cannot be undone.
                    </p>
                </header>

                <section aria-labelledby="how-title" className="rounded-2xl border border-border p-6">
                    <h2 id="how-title" className="text-xl font-bold">How to delete it</h2>
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
                        <li>Sign in at <Link href="/login" className="font-medium text-primary hover:underline">cracklabs.app</Link> or open the app.</li>
                        <li>Open <Link href="/settings" className="font-medium text-primary hover:underline">Settings</Link> and scroll to <strong>Delete account</strong>.</li>
                        <li>Choose <strong>Delete my account</strong>, type <strong>DELETE</strong> and confirm. You are signed out and the account is closed at once.</li>
                    </ol>
                    <p className="mt-4 text-sm text-muted-foreground">
                        Cannot sign in? Write to <a href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20account`} className="font-medium text-primary hover:underline">{SUPPORT_EMAIL}</a>{' '}
                        from the email address of the account, with the subject &quot;Delete my account&quot;. We delete it and confirm by email.
                    </p>
                </section>

                <section aria-labelledby="deleted-title">
                    <h2 id="deleted-title" className="text-xl font-bold">What is deleted</h2>
                    <ul className="mt-3 space-y-2 text-sm">
                        {DELETED.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" /> {item}
                            </li>
                        ))}
                    </ul>
                </section>

                <section aria-labelledby="kept-title">
                    <h2 id="kept-title" className="text-xl font-bold">What is kept, and why</h2>
                    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                        {KEPT.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                    <p className="mt-4 text-sm text-muted-foreground">
                        More in our <Link href="/privacy-policy" className="font-medium text-primary hover:underline">privacy policy</Link>.
                    </p>
                </section>
            </div>
        </div>
    );
}
