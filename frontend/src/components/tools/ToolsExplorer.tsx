'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { History, Search, Star } from 'lucide-react';
import ToolFavouriteButton from '@/components/tools/ToolFavouriteButton';
import { useFavouriteTools, useRecentTools } from '@/lib/toolPrefs';

interface Card { slug: string; title: string; summary: string; group: string; href: string }
interface Group { id: string; title: string; blurb: string }

function ToolCardLink({ card }: { card: Card }) {
    return (
        <div className="relative h-full">
            <Link href={card.href} className="block h-full rounded-xl border border-border bg-card p-4 pr-11 transition-colors hover:border-primary/40 hover:bg-muted/30">
                <span className="block font-semibold text-foreground">{card.title}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{card.summary}</span>
            </Link>
            <div className="absolute right-2 top-2">
                <ToolFavouriteButton slug={card.slug} title={card.title} compact />
            </div>
        </div>
    );
}

/**
 * The /tools hub: every tool by group, with a search box (server-rendered first, filtered on the client), and the
 * reader's saved and recently used tools (this browser only) once the page has loaded.
 */
export default function ToolsExplorer({ groups, cards }: { groups: Group[]; cards: Card[] }) {
    const [query, setQuery] = useState('');
    const q = query.trim().toLowerCase();
    const matches = useMemo(
        () => (q ? cards.filter((c) => `${c.title} ${c.summary}`.toLowerCase().includes(q)) : cards),
        [cards, q],
    );
    const favourites = useFavouriteTools();
    const recent = useRecentTools();
    const bySlug = useMemo(() => new Map(cards.map((c) => [c.slug, c])), [cards]);
    const saved = favourites.map((s) => bySlug.get(s)).filter((c): c is Card => Boolean(c));
    const used = recent.map((s) => bySlug.get(s)).filter((c): c is Card => Boolean(c) && !favourites.includes(c!.slug));

    return (
        <div className="space-y-10">
            <label className="relative block max-w-xl">
                <span className="sr-only">Search tools</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search: eGFR, GCS, sample size, due date…"
                       className="w-full rounded-xl border border-border bg-card py-3 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
            </label>

            {!q && (saved.length > 0 || used.length > 0) && (
                <section id="my-tools" aria-labelledby="my-tools-heading" className="scroll-mt-24 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
                    <h2 id="my-tools-heading" className="text-xl font-bold">My tools</h2>
                    <p className="mt-1 text-xs text-muted-foreground">Kept in this browser only. Tap the star on a tool to save or remove it.</p>
                    {saved.length > 0 && (
                        <>
                            <h3 className="mt-4 flex items-center gap-1.5 text-sm font-semibold"><Star className="h-4 w-4 text-amber-500" aria-hidden="true" /> Saved</h3>
                            <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {saved.map((card) => <li key={card.slug}><ToolCardLink card={card} /></li>)}
                            </ul>
                        </>
                    )}
                    {used.length > 0 && (
                        <>
                            <h3 className="mt-4 flex items-center gap-1.5 text-sm font-semibold"><History className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> Recently used</h3>
                            <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {used.map((card) => <li key={card.slug}><ToolCardLink card={card} /></li>)}
                            </ul>
                        </>
                    )}
                </section>
            )}

            {q && matches.length === 0 && <p className="text-sm text-muted-foreground">No tool matches &ldquo;{query}&rdquo;.</p>}

            {groups.map((group) => {
                const inGroup = matches.filter((c) => c.group === group.id);
                if (inGroup.length === 0) return null;
                return (
                    <section key={group.id} id={group.id} className="scroll-mt-24">
                        <h2 className="text-xl font-bold">{group.title}</h2>
                        <p className="mt-1 text-sm text-muted-foreground">{group.blurb}</p>
                        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {inGroup.map((card) => <li key={card.slug}><ToolCardLink card={card} /></li>)}
                        </ul>
                    </section>
                );
            })}
        </div>
    );
}
