'use client';

/**
 * Settings > Blocked learners: the learners whose discussion posts this learner hid (Report / Block in
 * components/DiscussionThread.tsx), with Unblock. Google Play's user-generated content policy.
 */
import { useEffect, useState } from 'react';
import { Ban } from 'lucide-react';
import { discussionsAPI } from '@/lib/api';

interface BlockedUser {
    blocked: number;
    /** The learner's public handle; null when the only name would come from their email address. */
    handle: string | null;
    created_at: string;
}

export default function BlockedUsersCard() {
    const [rows, setRows] = useState<BlockedUser[] | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let alive = true;
        discussionsAPI.blockedUsers()
            .then((res) => {
                if (alive) setRows(Array.isArray(res.data) ? res.data : []);
            })
            .catch(() => {
                if (!alive) return;
                setRows([]);
                setError('Could not load blocked learners.');
            });
        return () => {
            alive = false;
        };
    }, []);

    const unblock = async (userId: number) => {
        setError('');
        try {
            await discussionsAPI.unblock(userId);
            setRows((list) => (list || []).filter((r) => r.blocked !== userId));
        } catch {
            setError('Could not unblock. Please try again.');
        }
    };

    return (
        <div className="glass-card p-6">
            <h3 className="font-bold mb-2 flex items-center gap-2">
                <Ban className="w-5 h-5" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
                Blocked learners
            </h3>
            <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>
                You do not see discussion posts from learners you block. They are not told.
            </p>
            {rows === null ? (
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Loading…</p>
            ) : rows.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>You have not blocked anyone.</p>
            ) : (
                <ul className="space-y-2">
                    {rows.map((r) => (
                        <li key={r.blocked} className="flex items-center justify-between gap-3 text-sm">
                            <span>
                                {r.handle || 'Learner'}{' '}
                                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                                    · blocked {new Date(r.created_at).toLocaleDateString('en-IN')}
                                </span>
                            </span>
                            <button type="button" onClick={() => unblock(r.blocked)} className="btn-secondary text-xs">
                                Unblock
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
        </div>
    );
}
