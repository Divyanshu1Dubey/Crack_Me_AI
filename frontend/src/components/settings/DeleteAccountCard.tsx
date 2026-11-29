'use client';

/**
 * Settings > Delete account (backend accounts/account_deletion.py, POST /api/auth/account/delete/). Personal data
 * is deleted and the account closed; payment records are kept, as tax law requires, without the person. Typing
 * DELETE confirms. The public explanation and the route for people who cannot sign in: /account-deletion.
 */
import { useState } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { authAPI, extractApiErrorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { navigateAfterAuthChange } from '@/lib/authNavigation';

export default function DeleteAccountCard() {
    const { logout } = useAuth();
    const [open, setOpen] = useState(false);
    const [typed, setTyped] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const confirmDelete = async () => {
        setBusy(true);
        setError(null);
        try {
            await authAPI.deleteAccount();
            await logout();
            navigateAfterAuthChange('/account-deletion?done=1');
        } catch (err: unknown) {
            const data = (err as { response?: { data?: unknown } } | null)?.response?.data;
            setError(extractApiErrorMessage(data, 'Could not delete the account. Please try again or write to crackwith.ai@gmail.com.'));
            setBusy(false);
        }
    };

    return (
        <div className="glass-card p-6" style={{ borderColor: 'rgba(239,68,68,0.3)' }}>
            <h3 className="font-bold mb-2 flex items-center gap-2" style={{ color: '#ef4444' }}>
                <Trash2 className="w-5 h-5" aria-hidden="true" />
                Delete account
            </h3>
            <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
                Deletes your progress, notes, flashcards, bookmarks, discussions and AI chats, and closes your account. This
                cannot be undone. Payment records are kept, without your name or email, as tax law requires.{' '}
                <Link href="/account-deletion" className="font-medium underline">What is deleted</Link>
            </p>
            {!open ? (
                <button type="button" onClick={() => setOpen(true)} className="btn-secondary text-sm" style={{ color: '#ef4444' }}>
                    Delete my account
                </button>
            ) : (
                <div className="space-y-3">
                    <label htmlFor="delete-confirm" className="block text-sm font-medium">
                        Type <strong>DELETE</strong> to confirm
                    </label>
                    <input
                        id="delete-confirm"
                        value={typed}
                        onChange={(e) => setTyped(e.target.value)}
                        autoComplete="off"
                        className="input w-full max-w-xs"
                        placeholder="DELETE"
                    />
                    {error && <p role="alert" className="text-sm" style={{ color: '#ef4444' }}>{error}</p>}
                    <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={confirmDelete} disabled={typed.trim() !== 'DELETE' || busy}
                            className="btn-primary text-sm" style={{ background: '#dc2626' }}>
                            {busy ? 'Deleting…' : 'Permanently delete my account'}
                        </button>
                        <button type="button" onClick={() => { setOpen(false); setTyped(''); setError(null); }} disabled={busy}
                            className="btn-secondary text-sm">
                            Cancel
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
