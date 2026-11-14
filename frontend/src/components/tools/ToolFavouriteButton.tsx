'use client';

import { useEffect } from 'react';
import { Star } from 'lucide-react';
import { recordRecent, toggleFavourite, useFavouriteTools } from '@/lib/toolPrefs';

/**
 * Save a tool to "My tools" (this browser only, see lib/toolPrefs). `recordVisit` also adds the tool to the
 * recently used list when the page opens.
 */
export default function ToolFavouriteButton({ slug, title, compact = false, recordVisit = false }: {
    slug: string;
    title: string;
    compact?: boolean;
    recordVisit?: boolean;
}) {
    const saved = useFavouriteTools().includes(slug);

    useEffect(() => {
        if (recordVisit) recordRecent(slug);
    }, [recordVisit, slug]);

    const label = saved ? `Remove ${title} from My tools` : `Save ${title} to My tools`;
    return (
        <button type="button" aria-pressed={saved} aria-label={compact ? label : undefined} title={label}
                onClick={() => toggleFavourite(slug)} data-tool-favourite={slug}
                className={compact
                    ? 'rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
                    : 'inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted'}>
            <Star className={`h-4 w-4 ${saved ? 'fill-amber-400 text-amber-500' : ''}`} aria-hidden="true" />
            {!compact && (saved ? 'Saved to My tools' : 'Save to My tools')}
        </button>
    );
}
