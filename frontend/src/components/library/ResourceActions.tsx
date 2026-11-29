'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, BookmarkCheck, BookOpen, Check, Copy, Download, FolderPlus, Loader2, NotebookPen, Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { extractApiErrorMessage, getApiErrorCode } from '@/lib/api';
import { libraryAPI } from '@/lib/libraryApi';
import { formatBytes, type LibraryCitation, type LibraryCollection, type LibraryNote, type LibraryViewerState } from '@/lib/libraryShared';

interface Props {
    id: number;
    path: string;
    hasFile: boolean;
    fileSize: number | null;
    filePages: number | null;
    citation: LibraryCitation;
    aiSummary: string;
    aiSummaryAllowed: boolean;
}

function errorText(error: unknown, fallback: string): string {
    const data = (error as { response?: { data?: unknown } })?.response?.data;
    return extractApiErrorMessage(data, fallback);
}

/** Counts a reader once per browser session (server renders never count). */
function useViewPing(id: number) {
    useEffect(() => {
        const key = `library-viewed-${id}`;
        try {
            if (window.sessionStorage.getItem(key)) return;
            window.sessionStorage.setItem(key, '1');
        } catch {
            // Storage blocked: still count this open once.
        }
        libraryAPI.view(id).catch(() => undefined);
    }, [id]);
}

export function CitationBox({ citation }: { citation: LibraryCitation }) {
    const [copied, setCopied] = useState<string | null>(null);
    const styles: [keyof LibraryCitation, string][] = [['vancouver', 'Vancouver'], ['apa', 'APA'], ['bibtex', 'BibTeX']];
    const copy = async (key: keyof LibraryCitation) => {
        try {
            await navigator.clipboard.writeText(citation[key]);
            setCopied(key);
            window.setTimeout(() => setCopied(null), 1800);
        } catch {
            setCopied(null);
        }
    };
    return (
        <div className="space-y-2">
            {styles.map(([key, label]) => (
                <div key={key} className="rounded-xl border border-border p-3">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
                        <button type="button" onClick={() => copy(key)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs hover:bg-muted">
                            {copied === key ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                            {copied === key ? 'Copied' : 'Copy'}
                        </button>
                    </div>
                    <pre className="mt-1.5 whitespace-pre-wrap break-words font-sans text-sm">{citation[key]}</pre>
                </div>
            ))}
        </div>
    );
}

export function AiSummary({ id, initial, allowed }: { id: number; initial: string; allowed: boolean }) {
    const { user } = useAuth();
    const [summary, setSummary] = useState(initial);
    const [offline, setOffline] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    if (!allowed && !summary) return null;
    const run = async () => {
        setBusy(true);
        setError('');
        try {
            const { data } = await libraryAPI.summary(id);
            setSummary(data.summary);
            setOffline(Boolean(data.offline) || !data.ai_generated);
        } catch (err) {
            const code = getApiErrorCode(err);
            setError(code === 'ai_unavailable'
                ? 'The AI summary is not available right now. Your token was not used; please try again later.'
                : errorText(err, 'Could not make a summary.'));
        } finally {
            setBusy(false);
        }
    };
    return (
        <section aria-labelledby="ai-summary-title" className="rounded-2xl border border-border p-4 sm:p-5">
            <h2 id="ai-summary-title" className="flex items-center gap-2 font-semibold">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" /> Summary for revision
            </h2>
            {summary ? (
                <>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {offline ? 'The first sentences of the abstract (AI is offline).' : 'Written by AI from this record\'s abstract only. Check important facts in the source.'}
                    </p>
                    <div className="mt-3 whitespace-pre-line text-sm leading-relaxed">{summary}</div>
                </>
            ) : user ? (
                <>
                    <p className="mt-1 text-sm text-muted-foreground">A short, exam-focused summary made from the abstract only. The first summary of a record uses 1 AI token; after that it is free for everyone.</p>
                    <button type="button" onClick={run} disabled={busy} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60">
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                        Summarise the abstract
                    </button>
                </>
            ) : (
                <p className="mt-1 text-sm text-muted-foreground">Sign in to get a short AI summary of this abstract.</p>
            )}
            {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
        </section>
    );
}

export default function ResourceActions({ id, path, hasFile, fileSize, filePages, citation, aiSummary, aiSummaryAllowed }: Props) {
    const { user, loading } = useAuth();
    const [viewer, setViewer] = useState<LibraryViewerState | null>(null);
    const [collections, setCollections] = useState<LibraryCollection[]>([]);
    const [showCollections, setShowCollections] = useState(false);
    const [newCollection, setNewCollection] = useState('');
    const [notes, setNotes] = useState<LibraryNote[]>([]);
    const [noteText, setNoteText] = useState('');
    const [notePage, setNotePage] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    useViewPing(id);

    const loadViewer = useCallback(async () => {
        try {
            const [{ data }, notesRes] = await Promise.all([libraryAPI.detail(id), libraryAPI.notes(id)]);
            setViewer(data.viewer || null);
            setNotes(notesRes.data);
        } catch {
            setViewer(null);
        }
    }, [id]);

    useEffect(() => {
        if (!loading && user) void loadViewer();
    }, [loading, user, loadViewer]);

    const toggleBookmark = async () => {
        if (!viewer) return;
        setBusy(true);
        try {
            const res = viewer.bookmarked ? await libraryAPI.unbookmark(id) : await libraryAPI.bookmark(id);
            setViewer({ ...viewer, bookmarked: res.data.bookmarked });
        } catch (err) {
            setMessage(errorText(err, 'Could not update the bookmark.'));
        } finally {
            setBusy(false);
        }
    };

    const openCollections = async () => {
        setShowCollections((v) => !v);
        if (!collections.length) {
            try {
                setCollections((await libraryAPI.collections()).data);
            } catch (err) {
                setMessage(errorText(err, 'Could not load your collections.'));
            }
        }
    };

    const toggleCollection = async (collectionId: number) => {
        if (!viewer) return;
        const inIt = viewer.collections.includes(collectionId);
        try {
            if (inIt) await libraryAPI.removeFromCollection(collectionId, id);
            else await libraryAPI.addToCollection(collectionId, id);
            setViewer({ ...viewer, collections: inIt ? viewer.collections.filter((c) => c !== collectionId) : [...viewer.collections, collectionId] });
        } catch (err) {
            setMessage(errorText(err, 'Could not update the collection.'));
        }
    };

    const createCollection = async () => {
        const name = newCollection.trim();
        if (!name || !viewer) return;
        try {
            const { data } = await libraryAPI.createCollection(name);
            await libraryAPI.addToCollection(data.id, id);
            setCollections((list) => [...list, { ...data, count: 1 }]);
            setViewer({ ...viewer, collections: [...viewer.collections, data.id] });
            setNewCollection('');
        } catch (err) {
            setMessage(errorText(err, 'Could not create the collection.'));
        }
    };

    const addNote = async () => {
        const text = noteText.trim();
        if (!text) return;
        try {
            const page = Number.parseInt(notePage, 10);
            const { data } = await libraryAPI.addNote(id, text, Number.isFinite(page) && page > 0 ? page : null);
            setNotes((list) => [data, ...list]);
            setNoteText('');
            setNotePage('');
        } catch (err) {
            setMessage(errorText(err, 'Could not save the note.'));
        }
    };

    const removeNote = async (noteId: number) => {
        try {
            await libraryAPI.deleteNote(noteId);
            setNotes((list) => list.filter((n) => n.id !== noteId));
        } catch (err) {
            setMessage(errorText(err, 'Could not delete the note.'));
        }
    };

    const lastPage = viewer?.progress?.last_page || null;

    return (
        <div className="space-y-6">
            {hasFile ? (
                <div className="flex flex-wrap gap-2">
                    <Link href={`/library/read/${id}${lastPage ? `?page=${lastPage}` : ''}`} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
                        <BookOpen className="h-4 w-4" aria-hidden="true" /> {lastPage ? `Continue at page ${lastPage}` : 'Read here'}
                    </Link>
                    <a href={libraryAPI.fileUrl(id, true)} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted/50">
                        <Download className="h-4 w-4" aria-hidden="true" /> Download PDF{fileSize ? ` (${formatBytes(fileSize)}${filePages ? `, ${filePages} pages` : ''})` : ''}
                    </a>
                </div>
            ) : null}

            <section aria-labelledby="my-copy-title" className="rounded-2xl border border-border p-4 sm:p-5">
                <h2 id="my-copy-title" className="font-semibold">Save it</h2>
                {!user && !loading ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                        <Link href={`/login?next=${encodeURIComponent(path)}`} className="text-primary underline">Sign in</Link>
                        {' '}to bookmark this, add it to your collections and keep private notes.
                    </p>
                ) : viewer ? (
                    <>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" onClick={toggleBookmark} disabled={busy} aria-pressed={viewer.bookmarked}
                                className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted/50 disabled:opacity-60">
                                {viewer.bookmarked ? <BookmarkCheck className="h-4 w-4 text-primary" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
                                {viewer.bookmarked ? 'Bookmarked' : 'Bookmark'}
                            </button>
                            <button type="button" onClick={openCollections} aria-expanded={showCollections}
                                className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted/50">
                                <FolderPlus className="h-4 w-4" aria-hidden="true" /> Collections{viewer.collections.length ? ` (${viewer.collections.length})` : ''}
                            </button>
                            <Link href="/my-library" className="inline-flex items-center px-2 py-2 text-sm text-primary underline">My library</Link>
                        </div>
                        {showCollections ? (
                            <div className="mt-3 rounded-xl bg-muted/30 p-3">
                                {collections.length ? (
                                    <ul className="space-y-1.5">
                                        {collections.map((c) => (
                                            <li key={c.id}>
                                                <label className="flex items-center gap-2 text-sm">
                                                    <input type="checkbox" className="h-4 w-4" checked={viewer.collections.includes(c.id)} onChange={() => toggleCollection(c.id)} />
                                                    {c.name}
                                                </label>
                                            </li>
                                        ))}
                                    </ul>
                                ) : <p className="text-sm text-muted-foreground">No collections yet.</p>}
                                <div className="mt-3 flex gap-2">
                                    <label htmlFor="new-collection" className="sr-only">New collection name</label>
                                    <input id="new-collection" value={newCollection} onChange={(e) => setNewCollection(e.target.value)} maxLength={100}
                                        placeholder="New collection, e.g. PSM revision" className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" />
                                    <button type="button" onClick={createCollection} className="shrink-0 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground">Add</button>
                                </div>
                            </div>
                        ) : null}
                    </>
                ) : (
                    <p className="mt-1 text-sm text-muted-foreground">Loading…</p>
                )}
                {message ? <p role="alert" className="mt-2 text-sm text-destructive">{message}</p> : null}
            </section>

            {user && viewer ? (
                <section aria-labelledby="notes-title" className="rounded-2xl border border-border p-4 sm:p-5">
                    <h2 id="notes-title" className="flex items-center gap-2 font-semibold">
                        <NotebookPen className="h-4 w-4 text-primary" aria-hidden="true" /> My notes <span className="text-xs font-normal text-muted-foreground">(only you can see them)</span>
                    </h2>
                    <div className="mt-3 space-y-2">
                        <label htmlFor="note-text" className="sr-only">Note</label>
                        <textarea id="note-text" value={noteText} onChange={(e) => setNoteText(e.target.value)} maxLength={5000} rows={3}
                            placeholder="What to remember from this…" className="w-full rounded-lg border border-border bg-background p-3 text-sm" />
                        <div className="flex items-center gap-2">
                            {hasFile ? (
                                <>
                                    <label htmlFor="note-page" className="text-xs text-muted-foreground">Page</label>
                                    <input id="note-page" value={notePage} onChange={(e) => setNotePage(e.target.value.replace(/\D/g, ''))} inputMode="numeric"
                                        className="h-9 w-20 rounded-lg border border-border bg-background px-2 text-sm" />
                                </>
                            ) : null}
                            <button type="button" onClick={addNote} disabled={!noteText.trim()} className="ml-auto rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">Save note</button>
                        </div>
                    </div>
                    {notes.length ? (
                        <ul className="mt-4 space-y-2">
                            {notes.map((n) => (
                                <li key={n.id} className="flex items-start justify-between gap-3 rounded-xl bg-muted/30 p-3 text-sm">
                                    <span className="whitespace-pre-line">{n.page ? <span className="mr-1 font-semibold">p. {n.page}:</span> : null}{n.text}</span>
                                    <button type="button" onClick={() => removeNote(n.id)} aria-label="Delete note" className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive">
                                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </section>
            ) : null}

            <AiSummary id={id} initial={aiSummary} allowed={aiSummaryAllowed} />

            <section aria-labelledby="cite-title">
                <h2 id="cite-title" className="mb-2 font-semibold">Cite it</h2>
                <CitationBox citation={citation} />
            </section>
        </div>
    );
}
