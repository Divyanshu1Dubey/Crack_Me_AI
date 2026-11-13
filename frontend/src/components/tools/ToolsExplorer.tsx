'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';

interface Card { slug: string; title: string; summary: string; group: string; href: string }
interface Group { id: string; title: string; blurb: string }

/** The /tools hub: every tool by group, with a search box (server-rendered first, filtered on the client). */
export default function ToolsExplorer({ groups, cards }: { groups: Group[]; cards: Card[] }) {
    const [query, setQuery] = useState('');
    const q = query.trim().toLowerCase();
    const matches = useMemo(
        () => (q ? cards.filter((c) => `${c.title} ${c.summary}`.toLowerCase().includes(q)) : cards),
        [cards, q],
    );

    return (
        <div className="space-y-10">
            <label className="relative block max-w-xl">
                <span className="sr-only">Search tools</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search: eGFR, GCS, sample size, due date…"
                       className="w-full rounded-xl border border-border bg-card py-3 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
            </label>

            {q && matches.length === 0 && <p className="text-sm text-muted-foreground">No tool matches &ldquo;{query}&rdquo;.</p>}

            {groups.map((group) => {
                const inGroup = matches.filter((c) => c.group === group.id);
                if (inGroup.length === 0) return null;
                return (
                    <section key={group.id} id={group.id} className="scroll-mt-24">
                        <h2 className="text-xl font-bold">{group.title}</h2>
                        <p className="mt-1 text-sm text-muted-foreground">{group.blurb}</p>
                        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {inGroup.map((card) => (
                                <li key={card.slug}>
                                    <Link href={card.href} className="block h-full rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/30">
                                        <span className="block font-semibold text-foreground">{card.title}</span>
                                        <span className="mt-1 block text-sm text-muted-foreground">{card.summary}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                );
            })}
        </div>
    );
}
