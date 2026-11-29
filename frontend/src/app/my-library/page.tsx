'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { BookOpen, Bookmark, FolderOpen, History, Library, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import ResourceCard from '@/components/library/ResourceCard';
import { useAuth } from '@/lib/auth';
import { extractApiErrorMessage } from '@/lib/api';
import { libraryAPI, type LibraryMe } from '@/lib/libraryApi';
import { libraryResourcePath, type LibraryCard, type LibraryCollection } from '@/lib/libraryShared';

type Tab = 'bookmarks' | 'collections' | 'history';

function errorText(error: unknown, fallback: string): string {
    return extractApiErrorMessage((error as { response?: { data?: unknown } })?.response?.data, fallback);
}

function Empty({ children }: { children: ReactNode }) {
    return <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{children}</p>;
}

export default function MyLibraryPage() {
    const { user, loading } = useAuth();
    const [tab, setTab] = useState<Tab>('bookmarks');
    const [data, setData] = useState<LibraryMe | null>(null);
    const [error, setError] = useState('');
    const [openCollection, setOpenCollection] = useState<(LibraryCollection & { items: LibraryCard[] }) | null>(null);
    const [newName, setNewName] = useState('');
    const [renaming, setRenaming] = useState<{ id: number; name: string } | null>(null);

    const load = useCallback(async () => {
        try {
            setData((await libraryAPI.me()).data);
            setError('');
        } catch (err) {
            setError(errorText(err, 'Your library could not be loaded.'));
        }
    }, []);

    useEffect(() => { if (!loading && user) void load(); }, [loading, user, load]);

    const showCollection = async (id: number) => {
        try {
            setOpenCollection((await libraryAPI.collection(id)).data);
        } catch (err) {
            setError(errorText(err, 'Could not open the collection.'));
        }
    };

    const create = async () => {
        const name = newName.trim();
        if (!name) return;
        try {
            await libraryAPI.createCollection(name);
            setNewName('');
            await load();
        } catch (err) {
            setError(errorText(err, 'Could not create the collection.'));
        }
    };

    const rename = async () => {
        if (!renaming?.name.trim()) return;
        try {
            await libraryAPI.updateCollection(renaming.id, { name: renaming.name.trim() });
            setRenaming(null);
            await load();
        } catch (err) {
            setError(errorText(err, 'Could not rename the collection.'));
        }
    };

    const remove = async (c: LibraryCollection) => {
        if (!window.confirm(`Delete the collection "${c.name}"? The records stay in the library.`)) return;
        try {
            await libraryAPI.deleteCollection(c.id);
            if (openCollection?.id === c.id) setOpenCollection(null);
            await load();
        } catch (err) {
            setError(errorText(err, 'Could not delete the collection.'));
        }
    };

    const removeFromOpen = async (resourceId: number) => {
        if (!openCollection) return;
        try {
            await libraryAPI.removeFromCollection(openCollection.id, resourceId);
            setOpenCollection({ ...openCollection, items: openCollection.items.filter((i) => i.id !== resourceId) });
            void load();
        } catch (err) {
            setError(errorText(err, 'Could not remove the record.'));
        }
    };

    const tabs: { id: Tab; label: string; icon: typeof Bookmark; count?: number }[] = [
        { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark, count: data?.bookmarks.length },
        { id: 'collections', label: 'Collections', icon: FolderOpen, count: data?.collections.length },
        { id: 'history', label: 'Reading history', icon: History, count: data?.history.length },
    ];

    return (
        <div className="min-h-screen bg-background">
            <Sidebar />
            <div className="main-content">
                <Header />
                <div className="page-container">
                    <h1 className="flex items-center gap-2 text-2xl font-bold"><Library className="h-6 w-6 text-primary" aria-hidden="true" /> My library</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        What you saved from the <Link href="/library" className="text-primary underline">library</Link>. Only you can see it.
                    </p>

                    {!loading && !user ? (
                        <div className="mt-6"><Empty><Link href="/login?next=/my-library" className="text-primary underline">Sign in</Link> to see your bookmarks, collections and reading history.</Empty></div>
                    ) : null}

                    {user ? (
                        <>
                            <div role="tablist" aria-label="My library" className="mt-6 flex flex-wrap gap-2">
                                {tabs.map((t) => (
                                    <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => { setTab(t.id); setOpenCollection(null); }}
                                        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm ${tab === t.id ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-muted/50'}`}>
                                        <t.icon className="h-4 w-4" aria-hidden="true" /> {t.label}{t.count != null ? ` (${t.count})` : ''}
                                    </button>
                                ))}
                            </div>
                            {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
                            {!data && !error ? <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading…</p> : null}

                            {data && tab === 'bookmarks' ? (
                                <div className="mt-6">
                                    {data.bookmarks.length ? (
                                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{data.bookmarks.map((r) => <ResourceCard key={r.id} resource={r} />)}</div>
                                    ) : <Empty>No bookmarks yet. Open any record in the <Link href="/library" className="text-primary underline">library</Link> and press Bookmark.</Empty>}
                                </div>
                            ) : null}

                            {data && tab === 'collections' ? (
                                <div className="mt-6 space-y-4">
                                    <div className="flex max-w-md gap-2">
                                        <label htmlFor="new-col" className="sr-only">New collection name</label>
                                        <input id="new-col" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={100} placeholder="New collection, e.g. NEET PG pathology"
                                            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm" />
                                        <button type="button" onClick={create} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground">
                                            <Plus className="h-4 w-4" aria-hidden="true" /> Create
                                        </button>
                                    </div>
                                    {openCollection ? (
                                        <section aria-labelledby="open-col-title" className="rounded-2xl border border-border p-4">
                                            <div className="flex items-center justify-between gap-2">
                                                <h2 id="open-col-title" className="font-semibold">{openCollection.name}</h2>
                                                <button type="button" onClick={() => setOpenCollection(null)} aria-label="Close collection" className="rounded p-1 hover:bg-muted"><X className="h-4 w-4" aria-hidden="true" /></button>
                                            </div>
                                            {openCollection.items.length ? (
                                                <ul className="mt-3 divide-y divide-border">
                                                    {openCollection.items.map((r) => (
                                                        <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                                                            <Link href={libraryResourcePath(r)} className="min-w-0 truncate hover:underline">{r.title}</Link>
                                                            <button type="button" onClick={() => removeFromOpen(r.id)} aria-label={`Remove ${r.title}`} className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive">
                                                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                                            </button>
                                                        </li>
                                                    ))}
                                                </ul>
                                            ) : <p className="mt-2 text-sm text-muted-foreground">Empty. Add records from their pages.</p>}
                                        </section>
                                    ) : null}
                                    {data.collections.length ? (
                                        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                            {data.collections.map((c) => (
                                                <li key={c.id} className="rounded-2xl border border-border p-4">
                                                    {renaming?.id === c.id ? (
                                                        <form onSubmit={(e) => { e.preventDefault(); void rename(); }} className="flex gap-2">
                                                            <label htmlFor={`rename-${c.id}`} className="sr-only">Collection name</label>
                                                            <input id={`rename-${c.id}`} autoFocus value={renaming.name} onChange={(e) => setRenaming({ id: c.id, name: e.target.value })} maxLength={100}
                                                                className="h-9 w-full rounded-lg border border-border bg-background px-2 text-sm" />
                                                            <button type="submit" className="rounded-lg bg-primary px-3 text-sm text-primary-foreground">Save</button>
                                                        </form>
                                                    ) : (
                                                        <button type="button" onClick={() => showCollection(c.id)} className="text-left font-semibold hover:underline">{c.name}</button>
                                                    )}
                                                    <p className="mt-1 text-xs text-muted-foreground">{c.count ?? 0} {c.count === 1 ? 'record' : 'records'}</p>
                                                    <div className="mt-3 flex gap-1">
                                                        <button type="button" onClick={() => setRenaming({ id: c.id, name: c.name })} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs hover:bg-muted"><Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Rename</button>
                                                        <button type="button" onClick={() => remove(c)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-destructive hover:bg-muted"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete</button>
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : <Empty>No collections yet. Create one for a subject or an exam, then add records from their pages.</Empty>}
                                </div>
                            ) : null}

                            {data && tab === 'history' ? (
                                <div className="mt-6">
                                    {data.history.length ? (
                                        <ul className="divide-y divide-border rounded-2xl border border-border">
                                            {data.history.map((r) => (
                                                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                                                    <div className="min-w-0">
                                                        <Link href={libraryResourcePath(r)} className="font-medium hover:underline">{r.title}</Link>
                                                        <p className="text-xs text-muted-foreground">
                                                            {r.category_label} · opened {new Date(r.last_opened_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                        </p>
                                                    </div>
                                                    {r.has_file && r.last_page ? (
                                                        <Link href={`/library/read/${r.id}?page=${r.last_page}`} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted/50">
                                                            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Page {r.last_page}{r.page_count ? ` of ${r.page_count}` : ''}
                                                        </Link>
                                                    ) : null}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : <Empty>Records you open in the library appear here.</Empty>}
                                </div>
                            ) : null}
                        </>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
