'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ExternalLink, Library, Link2, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { extractApiErrorMessage } from '@/lib/api';
import { libraryAPI, type LibraryAdminRow, type LibraryAdminStats, type LibraryImportRun } from '@/lib/libraryApi';
import { ACCESS_INFO, libraryResourcePath, type LibraryAccess } from '@/lib/libraryShared';

const BULK_ACTIONS: { value: string; label: string }[] = [
    { value: 'publish', label: 'Publish' },
    { value: 'reject', label: 'Reject (hide)' },
    { value: 'verify_licence', label: 'Mark licence checked' },
    { value: 'feature', label: 'Feature on home' },
    { value: 'unfeature', label: 'Stop featuring' },
    { value: 'mark_broken', label: 'Mark link broken' },
];

function errorText(error: unknown, fallback: string): string {
    return extractApiErrorMessage((error as { response?: { data?: unknown } })?.response?.data, fallback);
}

function Stat({ label, value }: { label: string; value: number | string }) {
    return (
        <div className="rounded-xl border border-border p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-xl font-bold">{typeof value === 'number' ? value.toLocaleString('en-IN') : value}</p>
        </div>
    );
}

export default function AdminLibraryPage() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const isAdmin = !!user && (user.role === 'admin' || user.is_admin);
    const [stats, setStats] = useState<LibraryAdminStats | null>(null);
    const [runs, setRuns] = useState<LibraryImportRun[]>([]);
    const [openRun, setOpenRun] = useState<LibraryImportRun | null>(null);
    const [rows, setRows] = useState<LibraryAdminRow[]>([]);
    const [rowCount, setRowCount] = useState(0);
    const [queue, setQueue] = useState({ status: 'pending', unverified: false, q: '' });
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const [bulkAction, setBulkAction] = useState('publish');
    const [importUrl, setImportUrl] = useState('');
    const [busy, setBusy] = useState('');
    const [message, setMessage] = useState('');

    const loadOverview = useCallback(async () => {
        try {
            const [s, r] = await Promise.all([libraryAPI.admin.stats(), libraryAPI.admin.runs()]);
            setStats(s.data);
            setRuns(r.data);
        } catch (err) {
            setMessage(errorText(err, 'Could not load the library overview.'));
        }
    }, []);

    const loadQueue = useCallback(async () => {
        try {
            const params: Record<string, string> = { page_size: '50', sort: 'recent' };
            if (queue.status) params.status = queue.status;
            if (queue.unverified) params.unverified = '1';
            if (queue.q.trim()) params.q = queue.q.trim();
            const { data } = await libraryAPI.admin.resources(params);
            setRows(data.results);
            setRowCount(data.count);
            setSelected(new Set());
        } catch (err) {
            setMessage(errorText(err, 'Could not load the records.'));
        }
    }, [queue]);

    useEffect(() => {
        if (authLoading) return;
        if (!user) { router.replace('/login?next=' + encodeURIComponent('/admin/library')); return; }
        if (!isAdmin) { router.replace('/dashboard'); return; }
        void loadOverview();
    }, [authLoading, user, isAdmin, router, loadOverview]);

    useEffect(() => { if (isAdmin) void loadQueue(); }, [isAdmin, loadQueue]);

    const runBulk = async () => {
        if (!selected.size) return;
        setBusy('bulk');
        try {
            const { data } = await libraryAPI.admin.bulk([...selected], bulkAction);
            setMessage(`${data.updated} record(s) updated.`);
            await Promise.all([loadQueue(), loadOverview()]);
        } catch (err) {
            setMessage(errorText(err, 'The bulk action failed.'));
        } finally {
            setBusy('');
        }
    };

    const runImport = async () => {
        if (!importUrl.trim()) return;
        setBusy('import');
        try {
            const { data } = await libraryAPI.admin.importUrl(importUrl.trim());
            setMessage(data.resource ? `Added as a pending record: ${data.resource.title}` : `Import finished: ${JSON.stringify(data.run.counts)}`);
            setImportUrl('');
            await Promise.all([loadQueue(), loadOverview()]);
        } catch (err) {
            setMessage(errorText(err, 'The page could not be imported.'));
        } finally {
            setBusy('');
        }
    };

    const toggleSource = async (id: number, field: 'allow_file_hosting' | 'is_active', value: boolean) => {
        if (field === 'allow_file_hosting' && value && !window.confirm('Allow hosting files from this source? Only do this after checking that its licences and terms allow redistribution. Files are copied only for openly licensed records, by the library_fetch_files command.')) return;
        try {
            await libraryAPI.admin.updateSource(id, { [field]: value });
            await loadOverview();
        } catch (err) {
            setMessage(errorText(err, 'Could not update the source.'));
        }
    };

    const showRun = async (id: number) => {
        try {
            setOpenRun((await libraryAPI.admin.run(id)).data);
        } catch (err) {
            setMessage(errorText(err, 'Could not load the run.'));
        }
    };

    const retry = async (id: number) => {
        setBusy(`retry-${id}`);
        try {
            const { data } = await libraryAPI.admin.retry(id);
            setMessage(`Retry finished: ${JSON.stringify(data.counts)}`);
            await loadOverview();
        } catch (err) {
            setMessage(errorText(err, 'The retry failed.'));
        } finally {
            setBusy('');
        }
    };

    if (authLoading || !isAdmin) {
        return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" /></div>;
    }

    return (
        <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-bold"><Library className="h-6 w-6 text-primary" aria-hidden="true" /> Library</h1>
                    <p className="text-sm text-muted-foreground">Records, licences, sources and imports. Students see only published records.</p>
                </div>
                <div className="flex gap-2">
                    <Link href="/library" className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted/50">Open the library <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></Link>
                    <button type="button" onClick={() => { void loadOverview(); void loadQueue(); }} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted/50"><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh</button>
                </div>
            </header>

            {message ? <p role="status" className="rounded-lg bg-muted/50 px-4 py-2 text-sm">{message}</p> : null}

            {stats ? (
                <section aria-label="Totals" className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                    <Stat label="All records" value={stats.total} />
                    <Stat label="Published" value={stats.by_status.published || 0} />
                    <Stat label="Pending" value={stats.by_status.pending || 0} />
                    <Stat label="Need licence check" value={stats.pending_verification} />
                    <Stat label="Licence checked" value={stats.licence_verified} />
                    <Stat label="Hosted files" value={stats.hosted_files} />
                    <Stat label="Link only" value={stats.external_only} />
                    <Stat label="Broken links" value={stats.broken_links} />
                </section>
            ) : null}

            <section aria-labelledby="queue-title" className="rounded-2xl border border-border p-4 sm:p-5">
                <h2 id="queue-title" className="text-lg font-semibold">Review queue</h2>
                <div className="mt-3 flex flex-wrap items-end gap-2 text-sm">
                    <label className="text-xs text-muted-foreground">Status
                        <select value={queue.status} onChange={(e) => setQueue({ ...queue, status: e.target.value })} className="block h-9 rounded-lg border border-border bg-background px-2 text-sm">
                            <option value="pending">Pending</option>
                            <option value="published">Published</option>
                            <option value="rejected">Rejected</option>
                            <option value="broken">Broken</option>
                            <option value="">Any</option>
                        </select>
                    </label>
                    <label className="inline-flex h-9 items-center gap-2"><input type="checkbox" checked={queue.unverified} onChange={(e) => setQueue({ ...queue, unverified: e.target.checked })} /> Licence not checked</label>
                    <form onSubmit={(e) => { e.preventDefault(); void loadQueue(); }} className="flex gap-2">
                        <label htmlFor="queue-q" className="sr-only">Search</label>
                        <input id="queue-q" value={queue.q} onChange={(e) => setQueue({ ...queue, q: e.target.value })} placeholder="Search titles" className="h-9 rounded-lg border border-border bg-background px-2" />
                    </form>
                    <span className="ml-auto text-xs text-muted-foreground">{rowCount.toLocaleString('en-IN')} records</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                    <select value={bulkAction} onChange={(e) => setBulkAction(e.target.value)} aria-label="Bulk action" className="h-9 rounded-lg border border-border bg-background px-2">
                        {BULK_ACTIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                    </select>
                    <button type="button" onClick={runBulk} disabled={!selected.size || busy === 'bulk'} className="inline-flex h-9 items-center gap-1 rounded-lg bg-primary px-3 font-semibold text-primary-foreground disabled:opacity-50">
                        {busy === 'bulk' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />} Apply to {selected.size}
                    </button>
                </div>
                <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left text-sm">
                        <thead className="text-xs text-muted-foreground">
                            <tr>
                                <th className="p-2"><input type="checkbox" aria-label="Select all" checked={rows.length > 0 && selected.size === rows.length} onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())} /></th>
                                <th className="p-2">Title</th><th className="p-2">Type</th><th className="p-2">Licence</th><th className="p-2">Status</th><th className="p-2">Source</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {rows.map((r) => (
                                <tr key={r.id}>
                                    <td className="p-2"><input type="checkbox" aria-label={`Select ${r.title}`} checked={selected.has(r.id)} onChange={(e) => { const next = new Set(selected); if (e.target.checked) next.add(r.id); else next.delete(r.id); setSelected(next); }} /></td>
                                    <td className="max-w-sm p-2">
                                        <Link href={libraryResourcePath(r)} className="line-clamp-2 hover:underline">{r.title}</Link>
                                        <span className="text-xs text-muted-foreground">{r.metadata_origin === 'human' ? 'checked by an editor' : r.metadata_origin === 'extracted' ? 'from page metadata' : 'from the source'}</span>
                                    </td>
                                    <td className="p-2">{r.category_label}</td>
                                    <td className="p-2">{ACCESS_INFO[r.access_status as LibraryAccess]?.label}{r.licence ? ` · ${r.licence}` : ''}{r.licence_verified ? ' ✓' : ''}</td>
                                    <td className="p-2">{r.status}{r.is_featured ? ' · featured' : ''}</td>
                                    <td className="p-2">{r.source_url ? <a href={r.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">{r.source_name} <ExternalLink className="h-3 w-3" aria-hidden="true" /></a> : r.source_name}</td>
                                </tr>
                            ))}
                            {!rows.length ? <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">Nothing here.</td></tr> : null}
                        </tbody>
                    </table>
                </div>
            </section>

            <section aria-labelledby="import-title" className="rounded-2xl border border-border p-4 sm:p-5">
                <h2 id="import-title" className="flex items-center gap-2 text-lg font-semibold"><Link2 className="h-4 w-4 text-primary" aria-hidden="true" /> Add a record from a URL</h2>
                <p className="mt-1 text-sm text-muted-foreground">Reads the page&apos;s own citation metadata (and Crossref for a DOI). The record starts as pending with an unchecked licence: check it at the source before publishing.</p>
                <form onSubmit={(e) => { e.preventDefault(); void runImport(); }} className="mt-3 flex gap-2">
                    <label htmlFor="import-url" className="sr-only">Page URL</label>
                    <input id="import-url" type="url" value={importUrl} onChange={(e) => setImportUrl(e.target.value)} placeholder="https://…" className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm" />
                    <button type="submit" disabled={busy === 'import'} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                        {busy === 'import' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null} Import
                    </button>
                </form>
            </section>

            {stats?.sources.length ? (
                <section aria-labelledby="sources-title" className="rounded-2xl border border-border p-4 sm:p-5">
                    <h2 id="sources-title" className="text-lg font-semibold">Sources</h2>
                    <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[640px] text-left text-sm">
                            <thead className="text-xs text-muted-foreground"><tr><th className="p-2">Source</th><th className="p-2">Records</th><th className="p-2">Last sync</th><th className="p-2">Active</th><th className="p-2">Host files</th></tr></thead>
                            <tbody className="divide-y divide-border">
                                {stats.sources.map((s) => (
                                    <tr key={s.id}>
                                        <td className="p-2">{s.name}{s.terms_url ? <> · <a href={s.terms_url} target="_blank" rel="noopener noreferrer" className="text-xs underline">terms</a></> : null}</td>
                                        <td className="p-2">{s.count.toLocaleString('en-IN')}</td>
                                        <td className="p-2 text-xs">{s.last_synced_at ? new Date(s.last_synced_at).toLocaleString('en-IN') : '—'}</td>
                                        <td className="p-2"><input type="checkbox" aria-label={`${s.name} active`} checked={s.is_active} onChange={(e) => toggleSource(s.id, 'is_active', e.target.checked)} /></td>
                                        <td className="p-2"><input type="checkbox" aria-label={`Host files from ${s.name}`} checked={s.allow_file_hosting} onChange={(e) => toggleSource(s.id, 'allow_file_hosting', e.target.checked)} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            ) : null}

            <section aria-labelledby="runs-title" className="rounded-2xl border border-border p-4 sm:p-5">
                <h2 id="runs-title" className="text-lg font-semibold">Import runs</h2>
                <ul className="mt-3 divide-y divide-border text-sm">
                    {runs.map((run) => (
                        <li key={run.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                            <button type="button" onClick={() => showRun(run.id)} className="text-left hover:underline">
                                #{run.id} {run.source} · {run.mode} · <span className={run.status === 'failed' ? 'text-destructive' : run.status === 'partial' ? 'text-amber-600' : ''}>{run.status}</span>
                                <span className="ml-2 text-xs text-muted-foreground">{new Date(run.started_at).toLocaleString('en-IN')} · {Object.entries(run.counts || {}).map(([k, v]) => `${k} ${v}`).join(', ')}</span>
                            </button>
                            {(run.counts?.failed || 0) > 0 ? (
                                <button type="button" onClick={() => retry(run.id)} disabled={busy === `retry-${run.id}`} className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs hover:bg-muted/50 disabled:opacity-50">
                                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Retry failed
                                </button>
                            ) : null}
                        </li>
                    ))}
                    {!runs.length ? <li className="py-2 text-muted-foreground">No imports yet.</li> : null}
                </ul>
                {openRun?.logs ? (
                    <div className="mt-4 rounded-xl bg-muted/30 p-3">
                        <p className="text-sm font-semibold">Run #{openRun.id} log{openRun.error ? `: ${openRun.error}` : ''}</p>
                        <ul className="mt-2 max-h-80 space-y-1 overflow-y-auto text-xs">
                            {openRun.logs.map((log) => <li key={log.id}><span className="font-medium">{log.outcome}</span> {log.record_id} {log.message}</li>)}
                            {!openRun.logs.length ? <li className="text-muted-foreground">No log lines (seed runs log failures only).</li> : null}
                        </ul>
                    </div>
                ) : null}
            </section>
        </div>
    );
}
