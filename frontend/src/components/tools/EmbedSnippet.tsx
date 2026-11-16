'use client';

import { useState } from 'react';
import { Check, Code2, Copy } from 'lucide-react';
import { embedCode } from '@/lib/embed';

/** "Embed this calculator": the iframe code with a copy button (colleges, coaching sites and blogs). */
export default function EmbedSnippet({ slug, title, siteUrl, fullPath, height, label = 'Embed this calculator', what = 'the calculator' }: {
    slug: string; title: string; siteUrl: string; fullPath?: string; height?: number; label?: string; what?: string;
}) {
    const [copied, setCopied] = useState(false);
    const code = embedCode(slug, title, siteUrl, { fullPath, height });
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false); // clipboard blocked: the code stays selectable below
        }
    };
    return (
        <details className="rounded-xl border border-border p-3 text-sm">
            <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-foreground marker:hidden">
                <Code2 className="h-4 w-4 text-primary" aria-hidden="true" /> {label}
            </summary>
            <p className="mt-2 text-xs text-muted-foreground">
                Free for teaching sites and blogs: paste this HTML where {what} should appear. Keep the link under it.
            </p>
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-muted/60 p-2 text-[11px]"><code>{code}</code></pre>
            <button type="button" onClick={copy} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted">
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy code'}
            </button>
        </details>
    );
}
