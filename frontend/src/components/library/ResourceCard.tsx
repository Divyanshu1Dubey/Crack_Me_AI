import Link from 'next/link';
import { BookOpen, FileText, Globe, ScrollText, ShieldCheck } from 'lucide-react';
import {
    ACCESS_INFO, EXAM_LABELS, TONE_CLASSES, formatAuthors, libraryResourcePath,
    type LibraryAccess, type LibraryCard,
} from '@/lib/libraryShared';

const CATEGORY_ICONS = {
    book: BookOpen,
    chapter: BookOpen,
    guideline: ShieldCheck,
    syllabus: ScrollText,
    web: Globe,
} as const;

export function AccessBadge({ access, licence, className = '' }: { access: LibraryAccess; licence?: string; className?: string }) {
    const info = ACCESS_INFO[access] || ACCESS_INFO.unverified;
    return (
        <span
            title={info.explain}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[info.tone]} ${className}`}
        >
            {info.label}
            {licence ? <span className="opacity-80">· {licence}</span> : null}
        </span>
    );
}

/** One record in a list: title, who and when, what it is, the licence in plain words, subjects. */
export default function ResourceCard({ resource, compact = false }: { resource: LibraryCard; compact?: boolean }) {
    const Icon = CATEGORY_ICONS[resource.category as keyof typeof CATEGORY_ICONS] || FileText;
    const byline = [formatAuthors(resource.authors, resource.author_count), resource.publisher, resource.publication_year]
        .filter(Boolean).join(' · ');
    return (
        <article className="group relative flex h-full flex-col rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 sm:p-5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Icon className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                {resource.category_label}
                {resource.source_name ? <span className="truncate">· {resource.source_name}</span> : null}
            </p>
            <h3 className="mt-1.5 font-semibold leading-snug">
                {/* The link covers the whole card (after: overlay); the card holds no other link or button. */}
                <Link href={libraryResourcePath(resource)} className="line-clamp-3 after:absolute after:inset-0 after:rounded-2xl group-hover:underline">
                    {resource.title}
                </Link>
            </h3>
            {byline ? <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{byline}</p> : null}
            {!compact && resource.snippet ? (
                <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{resource.snippet}</p>
            ) : null}
            <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
                <AccessBadge access={resource.access_status} />
                {resource.subjects.slice(0, compact ? 1 : 2).map((s) => (
                    <span key={s.slug} className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                        {s.name}
                    </span>
                ))}
                {!compact && resource.exams.includes('cms') ? (
                    <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                        {EXAM_LABELS.cms}
                    </span>
                ) : null}
            </div>
        </article>
    );
}

export function ResourceGrid({ items, compact = false }: { items: LibraryCard[]; compact?: boolean }) {
    if (!items.length) return null;
    return (
        <div className={`grid gap-3 sm:gap-4 ${compact ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
            {items.map((item) => <ResourceCard key={item.id} resource={item} compact={compact} />)}
        </div>
    );
}
