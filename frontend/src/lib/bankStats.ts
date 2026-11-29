/**
 * bankStats.ts — the question-bank figures quoted on public pages.
 *
 * One source, so every page, meta description and JSON-LD block states the
 * same size for the same bank. Figures are rounded DOWN from the production
 * bank (counted on 29 Nov 2026 from the public API,
 * GET /api/questions/?exam_type=cms&year=<y>, which lists active questions):
 *   - UPSC CMS: 4,311 active PYQs dated 2009–2026, 18 paper years: 240 or 241
 *     a year for 2009–2025 (4,085) plus 226 of the 240 questions of the 2026
 *     papers (14 stay hidden until their figure is added). The 3,611 undated
 *     practice questions (year 0) are not PYQs and are not counted.
 *   - NEET PG:  4,385 active questions (mostly exam recalls).
 *   - INI-CET:  100 active recall questions.
 * FMGE and USMLE have no question bank of their own yet — do not quote a
 * size for them. Raise a figure here only after the active, dated count in
 * the database has actually passed it. public/llms.txt, public/llms-full.txt
 * and public/manifest.json do not import this file: edit them by hand.
 *
 * Keep this file free of imports (it is unit-tested directly with Node).
 */

/** UPSC CMS previous-year questions in the bank (4,311 active, 2009–2026). */
export const CMS_PYQ_COUNT = '4,300+';

/** First and latest UPSC CMS paper years in the bank (every year in between is in it too). */
export const CMS_PYQ_FIRST_YEAR = 2009;
export const CMS_PYQ_LATEST_YEAR = 2026;

/** Exam years the UPSC CMS bank covers: "2009–2026". */
export const CMS_PYQ_YEARS = `${CMS_PYQ_FIRST_YEAR}–${CMS_PYQ_LATEST_YEAR}`;

/** Number of UPSC CMS exam years covered (2009–2026 inclusive: 18). */
export const CMS_PYQ_YEAR_COUNT = CMS_PYQ_LATEST_YEAR - CMS_PYQ_FIRST_YEAR + 1;

/** "4,300+ UPSC CMS PYQs (2009–2026)" — the standard phrase for copy. */
export const CMS_PYQ_PHRASE = `${CMS_PYQ_COUNT} UPSC CMS PYQs (${CMS_PYQ_YEARS})`;

/** NEET PG questions in the bank (4,385 active). */
export const NEET_PG_QUESTION_COUNT = '4,000+';

/** INI-CET recall questions in the bank (100 active). */
export const INI_CET_QUESTION_COUNT = 'about 100';

/** Where the INI-CET bank lives in the app (same route as the sidebar). */
export const INI_CET_BANK_HREF = '/questions/inicet/practice';
