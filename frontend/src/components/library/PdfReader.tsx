'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Loader2, Maximize2, Search, ZoomIn, ZoomOut } from 'lucide-react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { useAuth } from '@/lib/auth';
import { libraryAPI } from '@/lib/libraryApi';

interface Props {
    id: number;
    title: string;
    backHref: string;
    initialPage: number | null;
}

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
const MAX_HITS = 200;

function storedPage(id: number): number | null {
    try {
        const value = Number.parseInt(window.localStorage.getItem(`library-page-${id}`) || '', 10);
        return Number.isFinite(value) && value > 0 ? value : null;
    } catch {
        return null;
    }
}

/** A page-at-a-time PDF reader for the library's hosted files (pdf.js, loaded only on this page). */
export default function PdfReader({ id, title, backHref, initialPage }: Props) {
    const { user } = useAuth();
    const shellRef = useRef<HTMLDivElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const searchRun = useRef(0);
    const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
    const [page, setPage] = useState(1);
    const [zoom, setZoom] = useState<number | 'fit'>('fit');
    const [rendering, setRendering] = useState(false);
    const [error, setError] = useState('');
    const [query, setQuery] = useState('');
    const [hits, setHits] = useState<number[] | null>(null);
    const [searching, setSearching] = useState(false);
    const [pageInput, setPageInput] = useState('1');

    // Open the document. The worker is pdf.js's own file, copied to public/pdfjs by scripts/copy-pdf-worker.mjs
    // (npm predev/prebuild) and served from this site (CSP worker-src 'self').
    useEffect(() => {
        let cancelled = false;
        let destroy: (() => void) | null = null;
        (async () => {
            try {
                const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
                if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
                const task = pdfjs.getDocument({ url: libraryAPI.fileUrl(id) });
                destroy = () => { void task.destroy(); };
                const pdf = await task.promise;
                if (cancelled) { void task.destroy(); return; }
                const start = initialPage || storedPage(id) || 1;
                setDoc(pdf);
                setPage(Math.min(Math.max(1, start), pdf.numPages));
            } catch {
                if (!cancelled) setError('This file could not be opened here. You can still download it.');
            }
        })();
        return () => { cancelled = true; destroy?.(); };
    }, [id, initialPage]);

    // Draw the current page.
    useEffect(() => {
        if (!doc) return;
        let task: RenderTask | null = null;
        let cancelled = false;
        setRendering(true);
        (async () => {
            const pdfPage = await doc.getPage(page);
            const canvas = canvasRef.current;
            const stage = stageRef.current;
            if (!canvas || !stage || cancelled) return;
            const base = pdfPage.getViewport({ scale: 1 });
            const scale = zoom === 'fit' ? Math.min(3, Math.max(0.4, (stage.clientWidth - 8) / base.width)) : zoom;
            const viewport = pdfPage.getViewport({ scale });
            const ratio = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(viewport.width * ratio);
            canvas.height = Math.floor(viewport.height * ratio);
            canvas.style.width = `${Math.floor(viewport.width)}px`;
            canvas.style.height = `${Math.floor(viewport.height)}px`;
            const context = canvas.getContext('2d');
            if (!context) return;
            task = pdfPage.render({
                canvas,
                canvasContext: context,
                viewport,
                transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined,
            });
            await task.promise;
        })().catch(() => undefined).finally(() => { if (!cancelled) setRendering(false); });
        return () => { cancelled = true; task?.cancel(); };
    }, [doc, page, zoom]);

    // Remember the page: this browser always, the account when signed in (debounced).
    useEffect(() => {
        setPageInput(String(page));
        if (!doc) return;
        try { window.localStorage.setItem(`library-page-${id}`, String(page)); } catch { /* storage blocked */ }
        if (!user) return;
        const timer = window.setTimeout(() => { libraryAPI.progress(id, page, doc.numPages).catch(() => undefined); }, 1500);
        return () => window.clearTimeout(timer);
    }, [doc, id, page, user]);

    const go = useCallback((target: number) => {
        if (!doc) return;
        setPage(Math.min(Math.max(1, target), doc.numPages));
    }, [doc]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            const tag = (event.target as HTMLElement | null)?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA') return;
            if (event.key === 'ArrowRight' || event.key === 'PageDown') go(page + 1);
            if (event.key === 'ArrowLeft' || event.key === 'PageUp') go(page - 1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [go, page]);

    const zoomBy = (step: 1 | -1) => {
        const current = zoom === 'fit' ? 1 : zoom;
        const index = ZOOMS.findIndex((z) => z >= current);
        const next = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (index === -1 ? ZOOMS.length - 1 : index) + step))];
        setZoom(next);
    };

    const search = async () => {
        const words = query.trim().toLowerCase();
        if (!doc || words.length < 2) return;
        const run = ++searchRun.current;
        setSearching(true);
        setHits([]);
        const found: number[] = [];
        for (let n = 1; n <= doc.numPages && found.length < MAX_HITS; n += 1) {
            if (run !== searchRun.current) return;
            try {
                const content = await (await doc.getPage(n)).getTextContent();
                const text = content.items.map((item) => ('str' in item ? item.str : '')).join(' ').toLowerCase();
                if (text.includes(words)) {
                    found.push(n);
                    setHits([...found]);
                }
            } catch {
                // An unreadable page is skipped.
            }
        }
        if (run === searchRun.current) setSearching(false);
    };

    const fullScreen = () => {
        const el = shellRef.current;
        if (!el) return;
        if (document.fullscreenElement) void document.exitFullscreen();
        else void el.requestFullscreen?.().catch(() => undefined);
    };

    return (
        <div ref={shellRef} className="flex min-h-screen flex-col bg-muted/40 text-foreground">
            <div className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-3 py-2">
                    <Link href={backHref} className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm hover:bg-muted" aria-label="Back to the record">
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <h1 className="min-w-0 flex-1 truncate text-sm font-semibold" title={title}>{title}</h1>
                    <div className="flex items-center gap-1">
                        <button type="button" onClick={() => go(page - 1)} disabled={!doc || page <= 1} aria-label="Previous page" className="rounded-md p-1.5 hover:bg-muted disabled:opacity-40">
                            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <form onSubmit={(e) => { e.preventDefault(); go(Number.parseInt(pageInput, 10) || page); }} className="flex items-center gap-1 text-sm">
                            <label htmlFor="reader-page" className="sr-only">Page</label>
                            <input id="reader-page" value={pageInput} onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))} inputMode="numeric"
                                className="h-8 w-14 rounded-md border border-border bg-background px-2 text-center" />
                            <span className="text-muted-foreground">/ {doc?.numPages || '…'}</span>
                        </form>
                        <button type="button" onClick={() => go(page + 1)} disabled={!doc || page >= (doc?.numPages || 1)} aria-label="Next page" className="rounded-md p-1.5 hover:bg-muted disabled:opacity-40">
                            <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                    </div>
                    <div className="flex items-center gap-1">
                        <button type="button" onClick={() => zoomBy(-1)} aria-label="Zoom out" className="rounded-md p-1.5 hover:bg-muted"><ZoomOut className="h-4 w-4" aria-hidden="true" /></button>
                        <button type="button" onClick={() => setZoom('fit')} className={`rounded-md px-2 py-1 text-xs ${zoom === 'fit' ? 'bg-primary/10 text-primary' : 'hover:bg-muted'}`}>
                            {zoom === 'fit' ? 'Fit' : `${Math.round(zoom * 100)}%`}
                        </button>
                        <button type="button" onClick={() => zoomBy(1)} aria-label="Zoom in" className="rounded-md p-1.5 hover:bg-muted"><ZoomIn className="h-4 w-4" aria-hidden="true" /></button>
                        <button type="button" onClick={fullScreen} aria-label="Full screen" className="hidden rounded-md p-1.5 hover:bg-muted sm:inline-flex"><Maximize2 className="h-4 w-4" aria-hidden="true" /></button>
                        <a href={libraryAPI.fileUrl(id, true)} aria-label="Download PDF" className="rounded-md p-1.5 hover:bg-muted"><Download className="h-4 w-4" aria-hidden="true" /></a>
                    </div>
                </div>
                <form onSubmit={(e) => { e.preventDefault(); void search(); }} className="mx-auto flex max-w-6xl items-center gap-2 px-3 pb-2" role="search">
                    <label htmlFor="reader-search" className="sr-only">Find in this PDF</label>
                    <input id="reader-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find in this PDF"
                        className="h-8 w-full max-w-xs rounded-md border border-border bg-background px-2 text-sm" />
                    <button type="submit" disabled={!doc || query.trim().length < 2} className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2 text-sm hover:bg-muted disabled:opacity-40">
                        {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Search className="h-3.5 w-3.5" aria-hidden="true" />} Find
                    </button>
                    {hits ? (
                        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-xs" aria-live="polite">
                            {hits.length ? hits.map((n) => (
                                <button key={n} type="button" onClick={() => go(n)} className={`shrink-0 rounded px-1.5 py-0.5 ${n === page ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/70'}`}>p. {n}</button>
                            )) : !searching ? <span className="text-muted-foreground">Not found</span> : null}
                        </div>
                    ) : null}
                </form>
            </div>

            <div ref={stageRef} className="mx-auto w-full max-w-6xl flex-1 overflow-auto p-2 sm:p-4">
                {error ? (
                    <div className="mx-auto mt-10 max-w-md rounded-2xl border border-border bg-background p-6 text-center">
                        <p>{error}</p>
                        <a href={libraryAPI.fileUrl(id, true)} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                            <Download className="h-4 w-4" aria-hidden="true" /> Download PDF
                        </a>
                    </div>
                ) : !doc ? (
                    <p className="mt-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Opening the PDF…
                    </p>
                ) : (
                    <div className="relative mx-auto w-fit">
                        <canvas ref={canvasRef} className="block bg-white shadow-md" aria-label={`Page ${page} of ${doc.numPages}`} role="img" />
                        {rendering ? <Loader2 className="absolute right-2 top-2 h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" /> : null}
                    </div>
                )}
            </div>
        </div>
    );
}
