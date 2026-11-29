import type { ReactNode } from 'react';

/**
 * An author profile that ships with the blog.
 *
 * Posts and the author archive emit JSON-LD for it (lib/metadata.ts): a
 * team (`kind: 'organization'`) is an `Organization` that belongs to the
 * site's Organization, with no jobTitle or credential; a named person is a
 * `Person`. Only what is true goes in: no credential or clinical role nobody
 * holds.
 */
export interface AuthorProfile {
    /** URL slug used at `/blog/author/<slug>` if/when an author archive
     *  page exists. */
    slug: string;
    /** Display name. */
    name: string;
    /** A team (an Organization in JSON-LD) or a named person (default). */
    kind?: 'person' | 'organization';
    /** Professional credential of a named person, e.g. "MBBS, MD (Internal Medicine)"; for a team, a label. */
    credential: string;
    /** Short, credible bio (≤ 240 chars). Renders on bylines + author pages. */
    bio: string;
    /** Meta description of the author archive (≤ 160 chars); the bio when absent. */
    summary?: string;
    /** Current role. */
    role: string;
    /** Areas of clinical / editorial expertise. Used in `knowsAbout[]` JSON-LD. */
    expertise: string[];
    /** Public profile URLs (LinkedIn, institution page, ORCID, etc.). */
    sameAs: string[];
    /** Optional React snippet shown beneath the byline on post pages. */
    bioComponent?: ReactNode;
}

export const authors: Record<string, AuthorProfile> = {
    // The only author profile. It carries no credential we cannot show. A
    // named, credentialed author is added here only once the owner has
    // confirmed the person is real, consents, has a verifiable credential and
    // is listed on /about.
    'crackcms-editorial': {
        slug: 'crackcms-editorial',
        name: 'CrackCMS Editorial Team',
        kind: 'organization',
        credential: 'Editorial team — CrackCMS',
        // Not "Clinical Content Editors" (until 2026-11-29): that title implied a clinical review that is not done.
        role: 'Writers and editors, CrackCMS',
        // Only what the team does: no claim that every article was checked for clinical accuracy. A doctor's
        // review is shown per article, and only when one was recorded (blog_engine/editorial.py).
        bio:
            'The CrackCMS editorial team writes and updates these articles from standard textbooks, national programme guidelines and official exam documents, lists the sources it used, and corrects errors readers report. An article names a medical reviewer only when a doctor has reviewed that version.',
        summary:
            'Articles by the CrackCMS Editorial Team, written from standard textbooks, national guidelines and official exam documents, with their sources and corrections.',
        expertise: [
            'UPSC CMS',
            'NEET PG',
            'INI-CET',
            'Internal Medicine',
            'Surgery',
            'OBG',
            'Paediatrics',
            'PSM',
        ],
        sameAs: [
            'https://www.cracklabs.app/about',
            'https://www.cracklabs.app/editorial-policy',
        ],
    },
};

/**
 * Author archive slugs that no longer have a profile, mapped to the profile
 * now credited with their posts. 'dr-aarav-mehta' (an MBBS, MD byline on
 * 105 posts) could not be verified as a real, consenting clinician, so those
 * posts are credited to the editorial team and the old archive URL redirects.
 */
export const RETIRED_AUTHOR_SLUGS: Record<string, string> = {
    'dr-aarav-mehta': 'crackcms-editorial',
};

/** Lookup helper. Falls back to the editorial team if slug is unknown. */
export function getAuthor(slug: string): AuthorProfile {
    return authors[slug] ?? authors['crackcms-editorial'];
}
