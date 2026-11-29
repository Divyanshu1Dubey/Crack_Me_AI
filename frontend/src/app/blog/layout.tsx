import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/metadata';
import { siteName } from '@/lib/seo';

/**
 * Hub-level layout for every /blog/* route.
 *
 * The route handlers (index + [slug]) set their own per-page metadata;
 * this layout only exports a default fallback so we never leak the root
 * layout title into blog URLs.
 *
 * The title keeps the site's "%s | CrackCMS" template for the pages below it: a plain string here reset the template
 * for /blog/<slug>, whose titles then carried their own 16-character " — CrackCMS Blog" suffix instead.
 */
export const metadata: Metadata = {
    ...buildPageMetadata({
        title: 'CrackCMS Blog — Exam Strategy & Last-Minute Prep',
        description:
            'High-yield exam strategy posts for UPSC CMS, NEET PG, INI-CET and FMGE.',
        path: '/blog',
    }),
    title: { default: 'CrackCMS Blog — Exam Strategy & Last-Minute Prep', template: `%s | ${siteName}` },
};

export default function BlogLayout({ children }: { children: ReactNode }) {
    return <>{children}</>;
}
