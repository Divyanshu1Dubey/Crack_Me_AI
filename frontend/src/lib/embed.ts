/**
 * Embeddable calculators (/embed/<slug>): which paths are embeds, and the HTML another site pastes to show one.
 * vercel.json allows other sites to frame /embed/ pages only; app/layout.tsx drops the site chrome there
 * (components/HideOnEmbed). Tested in tests/unit/embed.test.ts.
 */

/** True for the embeddable tool pages, which other sites show in an iframe. */
export const isEmbedPath = (pathname: string | null | undefined): boolean => Boolean(pathname && pathname.startsWith('/embed/'));

/**
 * The HTML another site pastes to show an embed (a calculator, or the daily question), with a visible link back to
 * its full page: /tools/<slug> unless `fullPath` names another one.
 */
export function embedCode(slug: string, title: string, siteUrl: string,
    { fullPath = `/tools/${slug}`, height = 620 }: { fullPath?: string; height?: number } = {}): string {
    const safeTitle = title.replace(/[<>"&]/g, '');
    return [
        `<iframe src="${siteUrl}/embed/${slug}" title="${safeTitle}" width="100%" height="${height}" loading="lazy"`,
        `  style="border:1px solid #e5e7eb;border-radius:12px;max-width:720px"></iframe>`,
        `<p style="font-size:13px"><a href="${siteUrl}${fullPath}">${safeTitle}</a> by CrackCMS</p>`,
    ].join('\n');
}
