import { CMS_PYQ_PHRASE } from "./bankStats";

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.cracklabs.app";

// Note: buildCanonical() lives in lib/metadata.ts (more comprehensive — strips
// multi-slash, normalises, returns `${siteUrl}/path`). Re-export here for
// legacy callers that import from seo.ts.
export { buildCanonical } from './metadata';

export const siteName = "CrackCMS";
export const brandName = "CrackLabs AI";
// Search results show about 60 characters of a title and 160 of a description (lib/seoTitles.ts).
export const siteTitle =
  "CrackCMS: UPSC CMS, NEET PG and Medical Exam Preparation";
export const siteDescription =
  `Practise ${CMS_PYQ_PHRASE}, NEET PG and INI-CET questions, full mocks in each exam's pattern and an AI tutor that cites its sources.`;

/** 1200x630 social card generated from the logo (scripts/generate-brand-icons.mjs). */
export const defaultOgImage = "/brand/og-image.png";
export const defaultOgImageSize = { width: 1200, height: 630 } as const;

/**
 * The default social image for a metadata object that builds its own `openGraph`: a page's `openGraph` replaces the
 * inherited one entirely, image included, so such pages must name an image (scripts/seo-audit.mjs reports the gap).
 * Defined here, not in lib/metadata.ts: seo.ts re-exports from metadata.ts, so a value metadata.ts computed at
 * import time would read this module before it is initialised.
 */
export const DEFAULT_OG_IMAGES = [
  { url: `${siteUrl}${defaultOgImage}`, width: defaultOgImageSize.width, height: defaultOgImageSize.height, alt: siteName },
];

export const seoKeywords = [
  "UPSC CMS preparation",
  "UPSC CMS online coaching",
  "UPSC CMS app",
  "UPSC CMS question bank",
  "UPSC CMS previous year questions",
  "UPSC CMS PYQ",
  "UPSC CMS mock test",
  "UPSC CMS test series",
  "UPSC CMS syllabus",
  "UPSC CMS study material",
  "UPSC CMS medicine questions",
  "UPSC CMS surgery questions",
  "UPSC CMS pediatrics questions",
  "UPSC CMS OBG questions",
  "UPSC CMS PSM questions",
  "Combined Medical Services exam",
  "CMS exam preparation",
  "medical officer exam preparation",
  "medical MCQ practice",
  "clinical MCQ practice",
  "AI medical tutor",
  "AI medical exam preparation",
  "AI explanations for medical MCQs",
  "medical flashcards",
  "spaced repetition medical",
  "NEET PG question bank",
  "NEET PG mock test",
  "NEET PG PYQ",
  "medical PG entrance exam",
  "CrackCMS",
  "CrackLabs AI",
  "cracklabs app",
];

export const pageMetadata: Record<string, { title: string; description: string }> = {
  "/": {
    title: siteTitle,
    description: siteDescription,
  },
  "/login": {
    title: "Login to CrackCMS",
    description: "Sign in to continue UPSC CMS PYQs, mock tests, AI tutor sessions and medical revision on CrackCMS.",
  },
  // The root template appends " | CrackCMS": these titles do not name the brand again.
  "/register": {
    title: "Create your free account",
    description: "Start UPSC CMS preparation with PYQs, AI explanations, mock tests, flashcards and performance analytics.",
  },
  "/subscription": {
    title: "Premium plans: one plan for every exam",
    description: "Compare the 1-month, 3-month and 1-year plans. One plan covers every exam: every answer and explanation, full mock tests and AI credits (unlimited yearly).",
  },
  "/resources": {
    title: "UPSC CMS Resources, Syllabus, Booklist and Exam Guide",
    description: "Explore UPSC CMS syllabus guidance, book recommendations, FAQs, preparation strategy and high-yield resources for medical graduates.",
  },
  "/contact": {
    title: "Contact support",
    description: "Contact CrackCMS for UPSC CMS preparation support, subscription help, feedback and platform assistance.",
  },
};

export const publicIndexableRoutes = [
  "/",
  "/register",
  "/resources",
  "/contact",
] as const;

/**
 * Login-only (or otherwise private) route prefixes. robots.ts disallows each
 * one, so keep them WITHOUT a trailing slash: "Disallow: /dashboard/" would
 * not match the real URL "/dashboard". "/auth/" keeps its slash so it does
 * not also block unrelated paths that merely start with "auth".
 */
export const privateNoIndexPrefixes = [
  "/admin",
  "/api",
  "/dashboard",
  "/questions",
  "/tests",
  "/analytics",
  "/settings",
  "/tokens",
  "/feedback",
  "/bookmarks",
  "/flashcards",
  "/generate",
  "/ai-tutor",
  "/roadmap",
  "/leaderboard",
  "/simulator",
  "/textbooks",
  "/upload",
  "/trends",
  "/practice",
  "/quests",
  "/mistake-notebook",
  "/study-time",
  "/topic-notes",
  "/recall",
  "/jobs",
  // The personal library and the PDF reader (the library itself, /library, is public).
  "/my-library",
  "/library/read",
  "/auth/",
  "/reset-password",
  "/forgot-password",
  // Emailed one-time links of the Django-native sign-in.
  "/verify-email",
  "/connect-google",
];

export type QuestionBankExam = "cms" | "neet-pg" | "ini-cet" | "fmge" | "usmle";

/**
 * Links from public pages into the (login-only) question bank, using the
 * parameters the bank routes actually read:
 *   /questions?exam=<slug>                       exam bank (lowercase slug)
 *   /questions/practice?exam=<slug>&year=<yyyy>  year-wise practice
 *   /questions/neet-pg/practice?year=<yyyy>      NEET PG bank by year
 *   /questions/inicet/practice?year=<yyyy>       INI-CET bank by year
 * `subject` is passed as ?subject=<slug> on the exam bank link.
 */
export function questionBankHref(
  exam: QuestionBankExam,
  opts: { year?: number | string; subject?: string } = {},
): string {
  const year = opts.year != null && String(opts.year).trim() !== "" ? encodeURIComponent(String(opts.year)) : "";
  if (year) {
    if (exam === "neet-pg") return `/questions/neet-pg/practice?year=${year}`;
    if (exam === "ini-cet") return `/questions/inicet/practice?year=${year}`;
    return `/questions/practice?exam=${exam}&year=${year}`;
  }
  const subject = opts.subject ? `&subject=${encodeURIComponent(opts.subject)}` : "";
  return `/questions?exam=${exam}${subject}`;
}
