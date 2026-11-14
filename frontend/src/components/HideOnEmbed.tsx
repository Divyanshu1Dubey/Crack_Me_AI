'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { isEmbedPath } from '@/lib/embed';

/**
 * Leaves out the site chrome (navigation, footer, dock, banners, analytics, paywall) on /embed/ pages: an embedded
 * calculator is only the tool and a link back. Every other page renders its children unchanged.
 */
export default function HideOnEmbed({ children }: { children: ReactNode }) {
    return isEmbedPath(usePathname()) ? null : <>{children}</>;
}
