'use client';
import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { discussionsAPI } from '@/lib/api';
import { MessageSquare, ThumbsUp, ThumbsDown, Send, ChevronDown, ChevronUp, Flag, Ban } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface Discussion {
    id: number;
    /** The author's account id (Block hides every post by it). */
    user: number;
    /** The author's chosen handle; null when the only name would come from their email address. */
    username: string | null;
    text: string;
    upvotes: number;
    downvotes: number;
    reply_count: number;
    user_vote: 'up' | 'down' | null;
    is_pinned: boolean;
    created_at: string;
    /** The viewer's own post: no Report / Block on it. */
    is_own?: boolean;
}

/** Shown for an author without a public handle. */
const ANONYMOUS_AUTHOR = 'Learner';

/** The name shown on a post: the author's handle, else the neutral label. */
function authorName(username: unknown): string {
    return typeof username === 'string' && username.trim() ? username.trim() : ANONYMOUS_AUTHOR;
}

/**
 * The viewer's vote after POST .../vote/. The response carries the new
 * counts and a `status` (voted / vote_switched / already_voted /
 * vote_removed), not `user_vote`.
 */
function voteAfter(data: unknown, voteType: 'up' | 'down', previous: 'up' | 'down' | null): 'up' | 'down' | null {
    const status = data && typeof data === 'object' ? (data as { status?: unknown }).status : undefined;
    if (status === 'vote_removed') return null;
    if (status === 'voted' || status === 'vote_switched' || status === 'already_voted') return voteType;
    return previous;
}

const REPORT_REASONS = [
    { value: 'spam', label: 'Spam or advertising' },
    { value: 'abuse', label: 'Harassment, hate or abuse' },
    { value: 'sexual_violent', label: 'Sexual or violent content' },
    { value: 'harmful_medical', label: 'Harmful or dangerous medical advice' },
    { value: 'other', label: 'Something else' },
] as const;

/**
 * Report a post or block its author (Google Play's user-generated content policy). Reports go to the moderators
 * (Django admin > Discussion reports); a post reported by several learners is hidden until they decide. Blocks are
 * listed, and lifted, in Settings (components/settings/BlockedUsersCard.tsx).
 */
function PostActions({ post, onHidden, onBlocked }: {
    post: Discussion;
    onHidden: () => void;
    onBlocked: (userId: number) => void;
}) {
    const id = useId();
    const [panel, setPanel] = useState<'none' | 'report' | 'block'>('none');
    const [reason, setReason] = useState<string>('abuse');
    const [details, setDetails] = useState('');
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState('');

    if (post.is_own) return null;

    const open = (next: 'report' | 'block') => {
        setNote('');
        setPanel(next);
    };

    const report = async () => {
        setBusy(true);
        try {
            const res = await discussionsAPI.report(post.id, reason, details.trim());
            setPanel('none');
            setNote('Thanks. Our team will review this post.');
            if (res.data?.hidden) onHidden();
        } catch {
            setNote('Could not send the report. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    const block = async () => {
        setBusy(true);
        try {
            await discussionsAPI.blockAuthor(post.id);
            onBlocked(post.user);
        } catch {
            setNote('Could not block this learner. Please try again.');
            setBusy(false);
        }
    };

    return (
        <div className="mt-1">
            {panel === 'none' && (
                <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                    <button type="button" onClick={() => open('report')} className="inline-flex items-center gap-1 hover:text-destructive">
                        <Flag className="w-3 h-3" aria-hidden="true" /> Report
                    </button>
                    <button type="button" onClick={() => open('block')} className="inline-flex items-center gap-1 hover:text-destructive">
                        <Ban className="w-3 h-3" aria-hidden="true" /> Block
                    </button>
                </div>
            )}
            {panel === 'report' && (
                <div className="mt-1 space-y-2 rounded-md border p-2 text-xs">
                    <label htmlFor={`${id}-reason`} className="block font-medium">Why are you reporting this post?</label>
                    <select
                        id={`${id}-reason`}
                        value={reason}
                        onChange={e => setReason(e.target.value)}
                        className="w-full rounded border bg-background px-2 py-1.5"
                    >
                        {REPORT_REASONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                    </select>
                    <textarea
                        aria-label="More details (optional)"
                        placeholder="Anything else we should know? (optional)"
                        value={details}
                        onChange={e => setDetails(e.target.value)}
                        maxLength={1000}
                        rows={2}
                        className="w-full rounded border bg-background px-2 py-1.5"
                    />
                    <div className="flex gap-2">
                        <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={report} disabled={busy}>Send report</Button>
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPanel('none')} disabled={busy}>Cancel</Button>
                    </div>
                </div>
            )}
            {panel === 'block' && (
                <div className="mt-1 space-y-2 rounded-md border p-2 text-xs">
                    <p>Hide every post from {authorName(post.username)}? They are not told, and you can undo this in Settings.</p>
                    <div className="flex gap-2">
                        <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={block} disabled={busy}>Block</Button>
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPanel('none')} disabled={busy}>Cancel</Button>
                    </div>
                </div>
            )}
            {note && <p role="status" className="mt-1 text-[11px] text-muted-foreground">{note}</p>}
        </div>
    );
}

export default function DiscussionThread({ questionId }: { questionId: number }) {
    const [discussions, setDiscussions] = useState<Discussion[]>([]);
    const [loading, setLoading] = useState(true);
    const [newComment, setNewComment] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [replies, setReplies] = useState<Record<number, Discussion[]>>({});
    const [replyTo, setReplyTo] = useState<number | null>(null);
    const [replyText, setReplyText] = useState('');
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 60000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            setExpanded(false);
            setDiscussions([]);
            setLoading(true);
            discussionsAPI.list(questionId)
                .then(res => {
                    const data = Array.isArray(res.data) ? res.data : res.data?.results || [];
                    setDiscussions(data);
                })
                .catch(() => setDiscussions([]))
                .finally(() => setLoading(false));
        }, 0);

        return () => clearTimeout(timer);
    }, [questionId]);

    const handlePost = async () => {
        if (!newComment.trim()) return;
        setSubmitting(true);
        try {
            const res = await discussionsAPI.create({ question: questionId, text: newComment });
            setDiscussions([res.data, ...discussions]);
            setNewComment('');
        } catch { /* ignore */ }
        setSubmitting(false);
    };

    const handleReply = async (parentId: number) => {
        if (!replyText.trim()) return;
        setSubmitting(true);
        try {
            const res = await discussionsAPI.create({ question: questionId, text: replyText, parent: parentId });
            setReplies({ ...replies, [parentId]: [...(replies[parentId] || []), res.data] });
            setReplyText('');
            setReplyTo(null);
            // Update reply count
            setDiscussions(discussions.map(d => d.id === parentId ? { ...d, reply_count: d.reply_count + 1 } : d));
        } catch { /* ignore */ }
        setSubmitting(false);
    };

    const handleVote = async (id: number, voteType: 'up' | 'down') => {
        try {
            const res = await discussionsAPI.vote(id, voteType);
            setDiscussions(discussions.map(d => d.id === id ? { ...d, upvotes: res.data.upvotes, downvotes: res.data.downvotes, user_vote: voteAfter(res.data, voteType, d.user_vote) } : d));
        } catch { /* ignore */ }
    };

    const loadReplies = async (id: number) => {
        try {
            const res = await discussionsAPI.replies(id);
            const data = Array.isArray(res.data) ? res.data : res.data?.results || [];
            setReplies({ ...replies, [id]: data });
        } catch { /* ignore */ }
    };

    // After Report (a post now hidden) or Block: drop what the viewer should no longer see.
    const hidePost = (id: number) => {
        setDiscussions(list => list.filter(d => d.id !== id));
        setReplies(all => {
            const next: Record<number, Discussion[]> = {};
            for (const [key, list] of Object.entries(all)) next[Number(key)] = list.filter(r => r.id !== id);
            return next;
        });
    };

    const blockAuthor = (userId: number) => {
        setDiscussions(list => list.filter(d => d.user !== userId));
        setReplies(all => {
            const next: Record<number, Discussion[]> = {};
            for (const [key, list] of Object.entries(all)) next[Number(key)] = list.filter(r => r.user !== userId);
            return next;
        });
    };

    const timeAgo = (dateStr: string) => {
        const diff = now - new Date(dateStr).getTime();
        const mins = Math.floor(diff / 60000);
        if (mins < 60) return `${mins}m ago`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs}h ago`;
        const days = Math.floor(hrs / 24);
        return `${days}d ago`;
    };

    return (
        <div className="mt-4 border-t pt-4">
            <button
                onClick={() => setExpanded(!expanded)}
                className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors w-full"
            >
                <MessageSquare className="w-4 h-4" />
                <span>Discussion ({discussions.length})</span>
                {expanded ? <ChevronUp className="w-4 h-4 ml-auto" /> : <ChevronDown className="w-4 h-4 ml-auto" />}
            </button>

            {expanded && (
                <div className="mt-3 space-y-3">
                    {/* Post new */}
                    <div className="flex gap-2">
                        <input
                            type="text"
                            className="flex-1 rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                            placeholder="Share your thoughts on this question..."
                            aria-label="Write a comment"
                            value={newComment}
                            onChange={e => setNewComment(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handlePost()}
                        />
                        <Button size="sm" onClick={handlePost} disabled={submitting || !newComment.trim()} aria-label="Post comment">
                            <Send className="w-4 h-4" aria-hidden="true" />
                        </Button>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                        Be kind and stay on topic: posts must follow the <Link href="/terms" className="underline">Terms</Link>.
                        Use Report or Block on any post that breaks them.
                    </p>

                    {loading ? (
                        <p className="text-xs text-muted-foreground animate-pulse">Loading...</p>
                    ) : discussions.length === 0 ? (
                        <p className="text-xs text-muted-foreground text-center py-3">No comments yet. Be the first!</p>
                    ) : (
                        <div className="space-y-2 max-h-100 overflow-y-auto pr-1">
                            {discussions.map(d => (
                                <div key={d.id} className={`rounded-lg border p-3 ${d.is_pinned ? 'border-primary/30 bg-primary/5' : ''}`}>
                                    <div className="flex items-center gap-2 mb-1">
                                        <div aria-hidden="true" className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                                            {authorName(d.username).charAt(0).toUpperCase()}
                                        </div>
                                        <span className="text-xs font-medium">{authorName(d.username)}</span>
                                        <span className="text-[10px] text-muted-foreground">{timeAgo(d.created_at)}</span>
                                        {d.is_pinned && <Badge variant="outline" className="text-[9px] px-1">Pinned</Badge>}
                                    </div>
                                    <p className="text-sm leading-relaxed mb-2">{d.text}</p>
                                    <div className="flex items-center gap-3 text-xs">
                                        <button
                                            onClick={() => handleVote(d.id, 'up')}
                                            className={`flex items-center gap-1 transition-colors ${d.user_vote === 'up' ? 'text-emerald-500' : 'text-muted-foreground hover:text-emerald-500'}`}
                                        >
                                            <ThumbsUp className="w-3.5 h-3.5" /> {d.upvotes}
                                        </button>
                                        <button
                                            onClick={() => handleVote(d.id, 'down')}
                                            className={`flex items-center gap-1 transition-colors ${d.user_vote === 'down' ? 'text-red-500' : 'text-muted-foreground hover:text-red-500'}`}
                                        >
                                            <ThumbsDown className="w-3.5 h-3.5" /> {d.downvotes}
                                        </button>
                                        <button
                                            onClick={() => {
                                                if (replyTo === d.id) { setReplyTo(null); }
                                                else { setReplyTo(d.id); if (!replies[d.id]) loadReplies(d.id); }
                                            }}
                                            className="text-muted-foreground hover:text-foreground transition-colors"
                                        >
                                            <MessageSquare className="w-3.5 h-3.5 inline mr-0.5" />
                                            {d.reply_count > 0 ? `${d.reply_count} replies` : 'Reply'}
                                        </button>
                                    </div>
                                    <PostActions post={d} onHidden={() => hidePost(d.id)} onBlocked={blockAuthor} />

                                    {/* Replies */}
                                    {replyTo === d.id && (
                                        <div className="mt-2 pl-4 border-l-2 border-muted space-y-2">
                                            {replies[d.id]?.map(r => (
                                                <div key={r.id} className="rounded p-2 bg-muted/50">
                                                    <div className="flex items-center gap-1.5 mb-0.5">
                                                        <span className="text-[11px] font-medium">{authorName(r.username)}</span>
                                                        <span className="text-[10px] text-muted-foreground">{timeAgo(r.created_at)}</span>
                                                    </div>
                                                    <p className="text-xs leading-relaxed">{r.text}</p>
                                                    <PostActions post={r} onHidden={() => hidePost(r.id)} onBlocked={blockAuthor} />
                                                </div>
                                            ))}
                                            <div className="flex gap-2">
                                                <input
                                                    type="text"
                                                    className="flex-1 rounded border bg-background px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                                                    placeholder="Write a reply..."
                                                    value={replyText}
                                                    onChange={e => setReplyText(e.target.value)}
                                                    onKeyDown={e => e.key === 'Enter' && handleReply(d.id)}
                                                />
                                                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleReply(d.id)} disabled={submitting || !replyText.trim()}>
                                                    Reply
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
