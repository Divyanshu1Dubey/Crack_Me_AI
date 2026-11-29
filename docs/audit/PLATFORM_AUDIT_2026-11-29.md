# Platform audit (2026-11-29)

Read-only audit of the live site and of branch `feat/crack-cms-8-wider-platform` (worktree `coupons-release`).
Nothing was changed except this file. There were no sign-ins, no form submissions and no git commands.

## Method

| What | How |
|---|---|
| Live crawl | 146 GET requests, one every ~1.1 s, over IPv4, to `https://www.cracklabs.app` and `https://api.cracklabs.app`: about 80 distinct URLs, 75 HTML pages parsed (title, description, canonical, robots, Open Graph, JSON-LD, headings, images, links, headers, timings), plus `robots.txt`, `sitemap.xml`, `llms.txt`, `llms-full.txt`, `manifest.json`, the RSS feed, `.well-known` files and 22 of the home page's JavaScript files. A generic browser user agent was used |
| Timing note | The first requests to `http://www…`, `llms.txt` and `llms-full.txt` took about 21 s. That was a local IPv6 connect fallback, not the site: over IPv4, `http://www.cracklabs.app/` answers its 301 in 0.19 s |
| Deploy checks | From `backend/`: `DATABASE_URL=sqlite://:memory: SUPABASE_DATABASE_URL=sqlite://:memory: DEBUG=False DJANGO_SECRET_KEY=audit-only-dummy-key-0123456789abcdefghijklmnop SENTRY_DSN= python manage.py check --deploy`. `SENTRY_DSN=` was added so that no event could reach the production Sentry: `load_dotenv()` would otherwise load it from `backend/.env`. No `.env*` file was read |
| Dependencies | From `frontend/`: `npm outdated --long`, `npm audit --audit-level=high` and `npm audit --omit=dev`. GitHub Actions versions come from `.github/workflows/*.yml`; the Dependabot branch names come from the ref files in the main repository's `.git` directory, read without running git |
| Code | Grep and reading only; file references are to this worktree |

## Summary

Top 25: **1 P0, 12 P1, 12 P2.**

- **Nothing on the live site is broken for visitors:**
  - every sampled public page answers 200;
  - all JSON-LD blocks parse;
  - canonicals point at `www`;
  - no broken internal links were found;
  - DEBUG is off;
  - CORS refuses foreign origins;
  - locked questions return no answer or explanation to anonymous callers.
- **The one P0 is a deadline.** Railway stops reading `backend/railway.json` on 2026-12-01, and that file carries the backend's pre-deploy steps.
- **The biggest P1s:**
  - the site states half its real CMS bank;
  - the newest PYQ years have no landing pages;
  - review markup claims a review that did not happen;
  - the llms files are out of date;
  - the Django admin login is exposed;
  - the CSP is weak;
  - Pillow has known advisories;
  - the home page JavaScript is heavy;
  - the Play app's Digital Asset Links are empty;
  - no Search Console is connected;
  - two scheduled jobs never run.

## Top 25 findings

| # | P | Area | Finding | Evidence | Fix |
|---|---|---|---|---|---|
| 1 | **P0** (deadline 2026-12-01) | Ops | **Railway Config-as-Code cutoff.** The backend's settings exist only in `backend/railway.json`: the pre-deploy `bash release.sh`, the start command `bash start_web.sh`, the health check `/api/health/` (300 s) and the restart policy. Railway documents a hard cutoff of 2026-12-01 (the dashboard says 2027-01-01). After the cutoff, deploys would skip `release.sh` without any error. That script runs `migrate` and 13 idempotent steps: the nursing, BCBR and state-MO banks (`load_original_bank`), the free showcase, practice sets, blog seeds and drafts, the official CMS keys and the re-scoring of past attempts | `backend/railway.json:7-13`, `backend/release.sh:13-49`, `docs/DEPLOY_RAILWAY.md:66-89` | Before 1 December, take one of two routes. Route A: in the Railway dashboard, enter pre-deploy `bash release.sh`, start `bash start_web.sh`, health check `/api/health/` (timeout 300) and restart ON_FAILURE ×5, then clear the Config File field. Route B: run `railway config migrate --apply`, commit `.railway/railway.ts`, then run `railway config migrate cutover`. Deploy once afterwards and confirm that the log shows `release.sh complete` |
| 2 | P1 | SEO/AEO/content | **The site states half of its CMS bank.** "2,100+ UPSC CMS PYQs (2018–2026)" appears in the Organization JSON-LD (on every page), the home description, `/cms`, `llms.txt`, `llms-full.txt` and `manifest.json`. The live API shows the 2009–2017 papers are in: 240 questions for 2010, 240 for 2015, 241 for 2025 and 226 for 2026. That makes 18 paper years and roughly 4,300 dated PYQs (the 2026-11-09 import notes give 4,320) | `https://api.cracklabs.app/api/questions/?exam_type=cms&year=2010` (count 240), `…year=2015` (240); `frontend/src/lib/bankStats.ts:20-30`, `frontend/src/lib/seo.ts:12-15`, `frontend/src/lib/metadata.ts:131-132`, `frontend/public/llms.txt:19`, `frontend/public/llms-full.txt:29`, `frontend/public/manifest.json:5` | Run the active, dated count on production. Then raise `CMS_PYQ_COUNT`, `CMS_PYQ_YEARS` and `CMS_PYQ_YEAR_COUNT` (for example "4,300+", "2009–2026", 18), as the file's own rule allows. Edit `llms*.txt` and `manifest.json` by hand: they do not import `bankStats` |
| 3 | P1 | SEO | **The newest PYQ years have no landing pages.** `/cms/pyq/<year>` exists only for 2020–2024: the hub title says "2020-2024" and the sitemap has 5 year URLs. 2025 and 2026, the papers with the most search demand, are missing, and so are 2009–2019. The cutoff pages stop at 2024 (no 2025 entry), so `/cms/cutoff` sends visitors to 2024 | `frontend/src/lib/pyqYearData.ts:31-84`, `https://www.cracklabs.app/cms/pyq` (title "…2020-2024"), `frontend/src/lib/cutoffData.ts:23-90`, `https://www.cracklabs.app/cms/cutoff` (307 to `/cms/cutoff/2024`) | Add `cmsYears` entries for 2026 and 2025 first, then for 2019 back to 2009 (the bank and the official keys already exist). Add the 2025 cutoff from UPSC's published figures. The sitemap and the hub follow the data automatically |
| 4 | P1 | Trust/structured data | **Review markup claims a review that did not happen.** 21 programmatic pages (9 subject hubs, 4 cutoffs, 5 book reviews, 3 strategy plans) emit `reviewedBy: {"@type":"Person","name":"CrackCMS Editorial Team","credentials":…}` and show "Reviewed by". Blog posts describe the team as a `Person` with `jobTitle` "Clinical Content Editors". This contradicts the site's own rule: name a reviewer only after a recorded medical review. On a medical (YMYL) site, it is misleading structured data. `credentials` is not a schema.org property | `frontend/src/components/SubjectHubLayout.tsx:94`, `CutoffLayout.tsx:62`, `StrategyLayout.tsx:70`, `BookDeepDiveLayout.tsx:72`, `frontend/src/content/authors.ts:40`; the rule at `BlogPostLayout.tsx:98`; live `https://www.cracklabs.app/cms/subject/medicine` | Remove `reviewedBy` and the visible "Reviewed by" unless a named, verified clinician reviewed that version. Model the editorial team as an `Organization` (or `author: {"@id": "#organization"}`). Remove `jobTitle` and `credentials` |
| 5 | P1 | Content accuracy | **Errors and overclaims in FAQ schema and meta copy.** These feed AI answers and snippets. (a) The 6-month plan FAQ says "PSM (13%)" and "Surgery (36%)": in the CMS pattern, Surgery, OBG and PSM are 40 of 240 questions each, 16.7%. (b) The same FAQ says "last 10 years (2014-2023)". (c) The INI-CET guide description says "PIMER". (d) Book pages promise a "verdict from a topper", but no topper is named. (e) "an AI tutor trained on Harrison, Robbins…" appears in 5 places. The owner has not yet decided whether the copyrighted textbooks stay in the AI tutor's index | `frontend/src/lib/strategyData.ts:93`, `:95`; `frontend/src/app/guides/ini-cet-complete-guide/page.tsx:8`; `frontend/src/components/BookDeepDiveLayout.tsx:47`; `frontend/src/app/neet-pg/page.tsx:30`, `app/exams/_data.ts:93`, `app/exams/cms/page.tsx:14`, `app/guides/neet-pg-complete-guide/page.tsx:191`, `app/guides/upsc-cms-complete-guide/page.tsx:224`; `docs/strategy/CRACK_CMS_8_WIDER_PLATFORM.md:305-306` | Correct the weightages from `UPSC_CMS_PATTERN`. Change the year range to "the last 10 papers (2016–2025)" or compute it. Fix "PGIMER". Drop the topper claim. Replace "trained on Harrison, Robbins…" with "explanations cite standard textbooks where available" until licensing is settled |
| 6 | P1 | AEO | **The llms files are out of date and off-spec.** "Last updated: 2026-11-16". They do not mention the nursing bank, BCBR, state medical-officer practice, `/free-medical-books` (the start of the library), `/download` or "one plan for every exam", and the bank sizes are stale. All 84 links (37 + 47) use the apex host, so each one 301-redirects. `/ai-tutor` is listed as a key page, but `robots.txt` disallows it and it needs sign-in. The header is several `#` lines (several H1s), and the lists are tables rather than the llmstxt.org layout (one H1, a `>` summary, H2 sections of `- [name](url): note` links). The live files equal the repo files apart from line endings | `frontend/public/llms.txt:1-5`, `:19`, `:65`; `frontend/public/llms-full.txt:8`, `:25-32`; live `https://www.cracklabs.app/llms.txt` | Rewrite both files with `https://www.` links and sections for Nursing, BCBR, Medical Officer (state mocks), Free medical books and Install the app. Remove `/ai-tutor`. Better: generate them in a route handler (`app/llms.txt/route.ts`) from `examCatalog.ts`, `bankStats.ts` and the sitemap lists, so they cannot drift |
| 7 | P1 | SEO ops | **No Search Console is connected.** The home page has no `google-site-verification` tag (it is emitted only when `NEXT_PUBLIC_GSC_VERIFICATION` is set). Bing's `msvalidate.01` is present. The 5.0 and 8.0 reports still list "Search Console" as an owner action. Without it, the 345-URL sitemap, the coverage of the new hubs and the Core Web Vitals field data cannot be checked | `frontend/src/app/layout.tsx:62-70`; live home HTML; `docs/strategy/CRACK_CMS_5_REPORT.md:265-266`, `CRACK_CMS_8_WIDER_PLATFORM.md:209` | Verify a Domain property in Search Console by DNS TXT on Cloudflare (this covers apex and www) or set `NEXT_PUBLIC_GSC_VERIFICATION`. Submit `https://www.cracklabs.app/sitemap.xml`, then request indexing for `/nursing`, `/bcbr`, `/free-medical-books` and `/medical-officer` |
| 8 | P1 | Security | **The Django admin login is public.** `https://api.cracklabs.app/admin/` redirects to a working "Log in \| Django site admin" form at the default path. Earlier audits recorded admin passwords committed to the public repository's history. django-axes (5 attempts, then 30 min) is the only barrier, and there is no second factor | `backend/crack_cms/urls.py:99`; live `https://api.cracklabs.app/admin/login/` (200); `docs/audit/OVERNIGHT_MISSION_FINAL_REPORT.md:185-186` | Put `api.cracklabs.app/admin*` behind Cloudflare Access (free for small teams) or a WAF rule that allows only the owner's addresses. Or mount the admin at a secret path from an environment variable. Confirm that the leaked passwords were rotated. Add 2FA for staff (django-otp) |
| 9 | P1 | Security | **The CSP is permissive and out of date.** `script-src 'self' 'unsafe-inline' 'unsafe-eval' …`. It still allows `*.supabase.co`/`*.supabase.com` (retired, and the wildcard admits any Supabase project), the deleted DigitalOcean app and `https://*.google.com`. It has no `object-src`, `frame-ancestors` or `upgrade-insecure-requests`. The page also sends the deprecated `X-XSS-Protection: 1; mode=block`, and `x-powered-by: Next.js` is exposed | `frontend/vercel.json:22-25`, `:36` (applied by `next.config.ts:20-24`); live headers on `https://www.cracklabs.app/`; `frontend/next.config.ts:45-59` (no `poweredByHeader: false`) | In steps: remove the Supabase and DigitalOcean hosts; add `object-src 'none'; frame-ancestors 'none'; upgrade-insecure-requests`; set `X-XSS-Protection: 0`; set `poweredByHeader: false`. Then test removing `'unsafe-eval'` with a `Content-Security-Policy-Report-Only` header (Razorpay, GTM, Giscus). For the signed-in app routes (already dynamic), move to a nonce-based policy |
| 10 | P1 | Security/deps | **Pillow 11.3 has known advisories**, and the fixes start at 12.1.1. It is held back only because moviepy 2.2.1 requires `pillow<12`, and moviepy serves the video generator, whose videos are mostly dead (they were hosted on Supabase). Dependabot is told to ignore Pillow ≥12 | `backend/requirements.txt:6-9`, `:54-55`; `.github/dependabot.yml` (pillow / pdfplumber ignores); `docs/audit/OVERNIGHT_MISSION_FINAL_REPORT.md:131` | Remove moviepy. Render the slide videos with the `ffmpeg` CLI, or remove video generation. Then raise Pillow to ≥12.1.1 and pdfplumber, and delete the two Dependabot ignores |
| 11 | P1 | Performance | **The home page JavaScript is heavy:** 434 KB brotli across 22 of its 27 first-party script files (about 1.4 MB uncompressed), plus 44 KB of CSS, a 174 KB HTML document and 36 KB of inline RSC data. One 254 KB (raw) chunk carries the Supabase SDK (103 "supabase" references), although sign-in is Django-native and the Supabase project is gone. Another 148 KB chunk carries Datadog: RUM and Logs are imported statically in a root-layout component, so every visitor downloads them. `LandingPage.tsx` is a 1,637-line `'use client'` component, so the whole landing page hydrates | live `https://www.cracklabs.app/_next/static/chunks/2s6yt4gqt_lmn.js` and `1jv2g1pkrn3ul.js`; `frontend/src/components/DatadogInit.tsx:4-5`, `frontend/src/app/layout.tsx:237`; `frontend/src/app/_landing/LandingPage.tsx:1`; `frontend/src/lib/auth.tsx`, `src/lib/supabase.ts` | (1) Load `@supabase/*` only when `NEXT_PUBLIC_AUTH_MODE=supabase` (dynamic `import()`), or remove it. (2) Load Datadog with a dynamic import after consent, and only when its keys are set. (3) Split `LandingPage` into server components with small client islands (the signed-in CTA, the countdown). (4) Add `@next/bundle-analyzer` and a JS budget check to CI |
| 12 | P1 | Mobile/Play | **The Digital Asset Links file is empty.** `/.well-known/assetlinks.json` returns `[]`, because `ANDROID_APP_PACKAGE` and `ANDROID_APP_SHA256_FINGERPRINTS` are not set on the frontend service. The Trusted Web Activity cannot verify, so the Play app would open with a browser URL bar. This blocks the planned Play release | live `https://www.cracklabs.app/.well-known/assetlinks.json` (`[]`); `frontend/src/app/api/assetlinks/route.ts:10`; `frontend/next.config.ts:37-43`; `docs/mobile/PLAY_STORE_GUIDE.md` | Set both variables on the Railway frontend service: the package name and the Play App Signing SHA-256 (plus the upload key's, if it is used for testing). Check the result with Google's Statement List tester before the closed test |
| 13 | P1 | Background jobs | **Two schedules are missing, and nothing shows whether the worker is alive.** `check_job_sources` (daily source monitor for the verified-jobs board) and `blog_review_due` (weekly) have no Schedule anywhere, so they run only by hand. In code, the qcluster now starts inside the web container on both start paths (Procfile `web:` and `railway.json` both run `start_web.sh`; `RUN_QCLUSTER_IN_WEB` defaults to 1). But `/api/health/` answers only `{"status":"ok"}`, so production cannot be confirmed. If the worker is down, every job in Appendix D waits for ever: per-question AI sections, AI explanation batches, the topic-notes builder, video jobs, NEET PG and INI-CET imports, ingestion jobs, the 10-minute stale-job sweeper and the daily renewal reminders | `backend/jobs/management/commands/check_job_sources.py`, `backend/blog_engine/management/commands/blog_review_due.py` (no `Schedule` reference in the backend); `backend/start_web.sh:44-52`, `backend/Procfile:2`; `docs/strategy/CRACK_CMS_5_REPORT.md:261-262` | Create django-q Schedules for both commands in a `post_migrate` handler, as `ingestion/schedules.py` does. Add a worker heartbeat to `/api/ready/` or the admin dashboard: the last successful task time and the queued count. Alert when it is more than 30 minutes old. Confirm that `RUN_QCLUSTER_IN_WEB` is not set to 0 on Railway |
| 14 | P2 | SEO | **The 404 page has the home title and two robots tags.** `not-found.tsx` is a client component, so it inherits the home title and description and emits both `noindex` and `index, follow`. `/exams` returns 404 although `/exams/cms`, `/exams/neet-pg` and `/exams/usmle` exist. The 404 "Browse questions" button goes to a sign-in-only page | live `https://www.cracklabs.app/exams`, `https://www.cracklabs.app/newsletter` (404 with robots `noindex` + `index, follow`); `frontend/src/app/not-found.tsx:1` | Make `not-found.tsx` a server component that exports `metadata: { title: 'Page not found', robots: { index: false } }`, and move any interactive part into a child component. Redirect `/exams` to `/guides`, or retire the `/exams/*` microsites (see #25). Point the second button at `/tools` or `/blog` |
| 15 | P2 | SEO | **Titles and descriptions are too long, and some repeat the brand.** Of 75 pages, 40 titles exceed 65 characters: `/cms/books/harrison` has 106, blog posts have 92–101 because of " — CrackCMS Blog", and guides have 82–87. 27 descriptions exceed 160 characters: the author page has 290, `/subscription` 217, `/cms/exam-pattern` 216 and `/neet-pg` 207. 9 titles name CrackCMS twice (template `%s \| CrackCMS`): /register, /about, /contact, /download, /refund-policy, /editorial-policy, /subscription, /blog and the author page. The default title is still "UPSC CMS Preparation App…", and `/subscription` says "for UPSC CMS Preparation" although one plan covers every exam | crawl data (Appendix A); `frontend/src/app/layout.tsx:58-60`; `frontend/src/lib/seo.ts:12-15` | Add a title helper that drops the suffix when the brand is already in the title and keeps titles at about 60 characters, and a unit test that fails on titles over 65 and descriptions over 160 for the static routes. Change the blog suffix to `\| CrackCMS`. Make `siteTitle` multi-exam once the brand name is decided (#20) |
| 16 | P2 | Structured data | **Structured-data hygiene.** (a) `dateModified: '2026-07-21'` is hard-coded on every subject, cutoff, PYQ-year, strategy and book page, whatever was edited since. `/cms/cutoff/2026` even has `datePublished 2026-09-01` after that `dateModified`. (b) In blog posts, the BreadcrumbList's category item points at `/blog`, not the category URL (the visible breadcrumb is right). (c) Exam-news posts (the CMS 2026 notification) are typed `MedicalWebPage`. (d) The guides' `Article` has no `image` | `SubjectHubLayout.tsx:90-91`, `CutoffLayout.tsx:58-59`, `PyqYearLandingLayout.tsx:81-82`, `StrategyLayout.tsx:66-67`, `BookDeepDiveLayout.tsx:68-69`; `frontend/src/components/BlogPostLayout.tsx:145` (vs `:179`); live `https://www.cracklabs.app/blog/upsc-cms-2026-official-notification-guide` | Store a `lastUpdated` date per data entry, emit it, and enforce `dateModified ≥ datePublished` in a unit test. Change line 145 to ``path: `/blog/category/${categoryToSlug(post.category)}` ``. Use `BlogPosting`/`Article` for posts that are not clinical. Give the guides `image: /brand/og-image.png` |
| 17 | P2 | SEO/Play | **`/account-deletion` has no canonical, no `og:url` and no sitemap entry, and renders dynamically** (`cache-control: private, no-store`) because it reads `searchParams`. The `?done=1` variant can be indexed as a duplicate. It renders a second `<main>` | live `https://www.cracklabs.app/account-deletion`; `frontend/src/app/account-deletion/page.tsx:9-13`, `:31`; `frontend/src/app/sitemap.ts:159-238` | Add `alternates: { canonical: '/account-deletion' }` and an `openGraph.url`, and list it in `publicRoutes`. Read `done` in a small client component so the page can be static. Replace its inner `<main>` with a `<div>` |
| 18 | P2 | Accessibility | **Duplicate `<main>` landmarks on 17 pages.** The root layout already wraps every page in `<main id="main-content">`, and 17 pages render their own `<main>` inside it. They include the new public hubs (`/nursing`, `/bcbr`, `/free-medical-books`, `/mbbs`, `/interns`, `/institutions`, `/download`, `/tools`, `/tools/[slug]`, `/account-deletion`). Also: `/login` has no `<h1>`, and `/subscription` skips a heading level | `frontend/src/app/layout.tsx:247`; for example `frontend/src/app/nursing/page.tsx`, `app/tools/[slug]/page.tsx` (`upload/page.tsx:82` already uses a `div`); live `/login` (0 H1) | Replace the inner `<main>` with `<div>` or `<article>`. Add a lint rule (a custom ESLint `no-restricted-syntax` for `JSXOpeningElement[name.name='main']` outside `layout.tsx`). Add an H1 (visible or `sr-only`) on `/login` and fix the heading order on `/subscription` |
| 19 | P2 | SEO/Performance | **Social previews use the square logo.** The 882 KB, 1254×1254 `/cms-circle-logo.png` is the `og:image` on `/resources`, `/cms/pyq/*`, `/cms/subject/*`, `/cms/vs-ini-cet` and `/neet-pg/vs-ini-cet`, and it is the Organization logo on every page. Shares crop it, and crawlers download almost 1 MB | live `og:image` on `https://www.cracklabs.app/cms/pyq/2024`; `frontend/public/cms-circle-logo.png` (882 KB); `frontend/src/lib/metadata.ts:126` and its other uses in `resources/layout.tsx`, `PyqYearLandingLayout.tsx`, `SubjectHubLayout.tsx`, `app/cms/vs-ini-cet/page.tsx`, `app/neet-pg/vs-ini-cet/page.tsx` | Use `DEFAULT_OG_IMAGES` (1200×630 `/brand/og-image.png`) or a per-route `opengraph-image`. Re-export the logo at 512 px (about 30–60 KB PNG) for the Organization `logo` and the UI |
| 20 | P2 | GEO/entity | **The Organization entity is thin and partly stale.** `name` is "CrackCMS" with no `alternateName` "CrackLabs" or "CrackLabs AI", although the domain and e-mails say CrackLabs (the owner has not chosen the brand yet). The description covers only UPSC CMS and NEET PG and repeats the old bank size. `sameAs` lists the public source-code repository (whose history held leaked credentials, per the November audit) and two social handles that were not verified. The `ContactPoint` publishes a mobile number on every page | `frontend/src/lib/metadata.ts:117-145`; `frontend/src/lib/seo.ts:10-11`; `docs/strategy/CRACK_CMS_8_WIDER_PLATFORM.md:252-253` | Decide the brand, then add `alternateName` and `legalName`, a multi-exam description that uses `bankStats`, `sameAs` only for profiles you own and keep active, and no source repository. Confirm that the phone number is meant to be public |
| 21 | P2 | Performance | **HTML is never served from the edge.** Every HTML response is `cf-cache-status: DYNAMIC`, even with `s-maxage=31536000`. Time to first byte is typically 0.6–0.8 s and up to 1.57 s. The heavy archives are the slowest: `/blog/author/crackcms-editorial` (461 KB, 1.57 s) and `/blog/tag/upsc-cms` (440 KB, 1.47 s); `/tools` is 274 KB and `/mbbs` 249 KB | crawl data (Appendix A) | Add a Cloudflare Cache Rule for anonymous `GET` HTML: cache when the origin allows it, and bypass when a session cookie is present. Test that `_rsc` and prefetch requests are cached under their own keys. Paginate the tag and author archives (24 posts per page) |
| 22 | P2 | SEO | **The blog taxonomy creates near-duplicates and a typo URL.** The tag "UPSC CMS" covers 121 of 130 posts (almost a copy of `/blog`), while the category "UPSC CMS" has 5. 33 tag archives are submitted. One slug is misspelled: `/blog/obg-antental-care-upsc-cms`. Three pages compete for "CMS vs NEET PG": `/blog/neet-pg-vs-upsc-cms`, `/blog/cms-vs-neet-pg-vs-ini-cet` and `/cms/vs-neet-pg` | live `https://www.cracklabs.app/blog/tag/upsc-cms` (121 posts), `/blog/category/upsc-cms` (5 posts); sitemap | Set `noindex` on catch-all tags (more than 50% of posts) and keep the meaningful ones. Rename the slug to `obg-antenatal-care-upsc-cms` with a 301 from the old one. Pick one canonical comparison page and link the others to it |
| 23 | P2 | AEO/Security | **Cloudflare hides the contact e-mail, and there is no `security.txt`.** Cloudflare's Email Address Obfuscation rewrites `mailto:` links to `/cdn-cgi/l/email-protection` on every page, so AI crawlers and visitors without JavaScript see "[email protected]". `/.well-known/security.txt` returns 404 | internal link `/cdn-cgi/l/email-protection` in the footer of every crawled page; live `https://www.cracklabs.app/.well-known/security.txt` (404) | Turn off Scrape Shield → Email Address Obfuscation, or exclude the footer and contact page. Publish `security.txt` (RFC 9116) with `Contact:`, `Expires:` and `Policy:` |
| 24 | P2 | Dependencies/CI | **No high npm advisories, but majors and CI are behind.** `npm audit --audit-level=high` passes: 9 moderate advisories, all dev-only (minimatch through eslint and typescript-eslint); `--omit=dev` finds 0. Majors pending: `@datadog/browser-*` 6 → 7 and `typescript` 5 → 7 (blocked by typescript-eslint). `@types/node` is `^20`, but the runtime is Node 22. `@supabase/ssr` is at 0.10 (0.12 is out), and `supabase>=2.34.0` remains in the backend, both for a retired service. The CI frontend build job and the Playwright setup action run Node 20 (end of life April 2026), while `.nvmrc` and the unit job use 22. Every workflow already uses `@v7`, so the 4 `dependabot/github_actions/*-7` branches are leftovers, among about 27 stale Dependabot branches. This worktree's `node_modules` is older than the lockfile (next 16.4.3 vs 16.4.5, eslint 9 vs ^10, lucide 0.576 vs ^1.68) | `frontend/package.json:15-16`, `:31`, `:67`, `:73`; `backend/requirements.txt:50`; `.github/workflows/ci.yml:52` (Node 20) vs `:80` (22); `.github/actions/playwright-setup/action.yml:20`; `frontend/.nvmrc` | Set `node-version: '22'` in `ci.yml:52` and `action.yml:20`. Pin `@types/node` to `^22`. Remove the Supabase packages once nothing imports them (#11). Delete the stale Dependabot branches. Plan Datadog 7, and TypeScript 7 once typescript-eslint supports it. Run `npm ci` in this worktree before any local build |
| 25 | P2 | Code health | **Features stubbed or never finished:** (a) Giscus blog comments are stubbed: `repoId` and `categoryId` are empty TODOs, so comments never render. (b) The newsletter collects double-opt-in subscribers, but nothing sends a newsletter. (c) `material_importer/enrichment.py` passes `user_answer=` to `explain_after_answer`, so it always takes its fallback. (d) The recall importers' LLM page-parse fallback raises `NotImplementedError`. (e) The legacy `/exams/usmle` microsite ("USMLE — Coming Soon") links to `/questions?exam=usmle&subject=…`, but USMLE has no bank. (f) The INI-CET full mock asks for 200 questions from a bank of about 100. (g) `docs/KNOWN_GAPS.md` says "100% verified" and points to a memory file that does not exist | `frontend/src/components/giscusConfig.ts:7-13`, `CommentsGiscus.tsx:30`; `backend/blog_engine/newsletter.py:9-10`; `docs/strategy/CRACK_CMS_8_WIDER_PLATFORM.md:254-266`; `backend/importers/neetpg/text_parser.py:180`, `:298` (INI-CET the same); live `https://www.cracklabs.app/exams/usmle`; `docs/KNOWN_GAPS.md:8-34` | Enable Giscus (create the repository, fill in the IDs) or remove the component. Hide the newsletter form until a provider is chosen, or say "no e-mails yet". Fix the keyword argument (this starts real AI calls; owner's decision). Redirect `/exams/*` to the exam hubs. Top up the INI-CET mock with labelled NEET PG questions or cap it. Mark `KNOWN_GAPS.md` as superseded by this file |

---

## Appendix A. SEO detail

### robots.txt and sitemap.xml

| Check | Result |
|---|---|
| `robots.txt` | 200, valid. 31 `Disallow` prefixes (admin, api, dashboards, question bank, auth links …), repeated for 27 named search and AI crawlers. Has `Sitemap:` and `Host:` lines (`Host` is obsolete and harmless). `_next/` is not blocked (correct) |
| `sitemap.xml` | 200, valid XML, **345 URLs**, all `https://www.cracklabs.app`, 0 duplicates, **0 private paths**, 173 with `<lastmod>` (by design: only real dates). Contains `/nursing`, `/bcbr`, `/free-medical-books`, `/medical-officer`, `/download`, `/mbbs`, `/interns`, `/institutions`, 95 tools, 130 posts, 33 tags, 9 categories and 1 author |
| Missing from the sitemap | `/account-deletion` (#17); the PYQ years 2025, 2026 and 2009–2019 (#3); the 2025 cutoff (#3). `/subscription` (noindex) and `/search` (noindex) are correctly absent |
| Private pages | None submitted. `/welcome` answers 307 to `/login?next=%2Fwelcome`. `/subscription` carries `noindex, follow` |

### Canonicals, robots meta, titles

- All 75 parsed public pages have one self-referencing `https://www.` canonical, with these exceptions:
  - `/account-deletion` has none (#17);
  - the 404 pages have none;
  - `/exams/usmle` points to `/usmle` (correct);
  - `/embed/bmi-calculator` points to the tool page and also sends `X-Robots-Tag: noindex, follow` and `frame-ancestors *` (correct).
- Every page has exactly one `<title>` and one meta description. Duplicate titles appear only on 404 pages (the home title). None of the 71 indexable pages in the sample shares its title or description with another.
- Length statistics are in #15. Every page except `/login` has exactly one H1.

### JSON-LD (validity on key pages)

Every JSON-LD block parsed on every page (0 parse errors). The structural checks were:

- Article fields;
- FAQ item shape;
- breadcrumb positions;
- non-www URLs;
- unexpected `aggregateRating`.

Results by page:

| Page | Types | Notes |
|---|---|---|
| Home `/` | Organization, WebSite, SiteNavigationElement list | valid; Organization issues in #2 and #20 |
| Blog post (`/blog/upsc-cms-2026-official-notification-guide`, `/blog/acid-base-interpretation-made-simple`) | MedicalWebPage/Article + Person + citations (CreativeWork) + SpeakableSpecification + FAQPage + BreadcrumbList | valid; the category crumb points at `/blog`, and one citation uses the apex host (#16) |
| Tool (`/tools/cha2ds2-vasc-calculator`, `/tools/phq-9-calculator`) | WebApplication (HealthApplication, free Offer), FAQPage, BreadcrumbList | valid and complete |
| `/nursing` (and `/bcbr`, `/free-medical-books`) | WebPage, FAQPage, BreadcrumbList | valid. It could add `about` (NORCET, CHO) and reference the Organization by `@id` rather than repeating it inline |
| Programmatic CMS pages | Article / MedicalWebPage / HowTo + FAQPage + BreadcrumbList | valid syntax; `reviewedBy` and dates are wrong (#4, #16); `/cms/vs-ini-cet` has only FAQPage |

Google shows FAQ rich results only for a few authoritative government and health sites (since 2023). The FAQ markup still helps answer engines, so accuracy matters (#5).

### Open Graph

- Every page has `og:title`, `og:description`, `og:image` and a Twitter card.
- Most pages use `/brand/og-image.png` (1200×630). Blog posts use per-post `opengraph-image` routes.
- The exceptions with the square logo are listed in #19.
- `og:url` is missing on `/account-deletion` and `/login`.

### Redirects

| From | Result |
|---|---|
| `http://cracklabs.app/`, `https://cracklabs.app/` | one 301 to `https://www.cracklabs.app/` (Cloudflare) |
| `https://cracklabs.app/blog?utm=x` | 301 to `https://www.cracklabs.app/blog?utm=x` (path and query kept) |
| `http://www.cracklabs.app/` | 301 to https in 0.19 s |
| `/inicet` | 308 to `/ini-cet` |
| `/cms/cutoff` | 307 to `/cms/cutoff/2024` (deliberate: the latest year with figures) |
| llms links | every one goes through apex → www first. `llms-full.txt`'s `/cms/cutoff` makes two hops (301 then 307) |

### Broken internal links

The check covered about 190 distinct internal link targets collected from 30 pages: the six new hubs, tools, programmatic pages, blog posts, archives and the footer. **0 broken.** Every public target is in the sitemap or answered 200 or a redirect. Links to sign-in-only routes (`/questions…`, `/tests`, `/flashcards`, `/ai-tutor` …) were not followed.

### Response times (time to first byte, IPv4)

- **HTML:** typically 0.6–0.8 s. The slowest pages:
  - `/blog/author/crackcms-editorial`: 1.57 s, 461 KB;
  - `/blog/tag/upsc-cms`: 1.47 s, 440 KB;
  - `/`: 1.40 s on the first request;
  - `/tools/curb-65-calculator`: 1.23 s.
- **API:** 0.47–0.65 s (`/api/health/client-ip/` 0.96 s).
- **Static chunks:** `public, max-age=31536000, immutable` (good).

## Appendix B. AEO / GEO

- **Answer-engine access.** `robots.txt` welcomes GPTBot, ChatGPT-User, OAI-SearchBot, ClaudeBot, Claude-SearchBot, PerplexityBot, Google-Extended, Applebot-Extended, CCBot and the other AI crawlers. Not verified: whether Cloudflare's "Block AI bots" or AI Crawl Control setting overrides this (check in the dashboard).
- **llms.txt and llms-full.txt** (#6). The content is honest about what does not exist yet: FMGE and USMLE have no bank of their own, and answers are hidden for free users. It is out of date for 8.0.
- **FAQ data** is present on exam hubs, tools, programmatic pages and blog posts; its accuracy is #5.
- **Organization entity** (#20); `SpeakableSpecification` is used on blog posts.
- **The visible e-mail is obfuscated** for crawlers (#23).

## Appendix C. Security

### Response headers

| Header | www (pages) | api |
|---|---|---|
| Strict-Transport-Security | `max-age=31536000; includeSubDomains` (no preload) | `max-age=31536000; includeSubDomains; preload` |
| Content-Security-Policy | present, weak (#9) | none (JSON API; the Django admin HTML has none either) |
| X-Frame-Options / frame-ancestors | `DENY` / not in CSP (embeds: `frame-ancestors *`, correct) | `DENY` |
| Referrer-Policy | `strict-origin-when-cross-origin` | same |
| X-Content-Type-Options | `nosniff` | `nosniff` |
| Permissions-Policy | `geolocation=(), microphone=(), camera=()` | none |
| Cross-Origin-Opener-Policy | `same-origin-allow-popups` | same |
| X-XSS-Protection | `1; mode=block` (deprecated; set 0) | none |
| X-Powered-By | `Next.js` (remove) | none |

### Endpoints probed (GET only)

| URL | Result |
|---|---|
| `https://api.cracklabs.app/`, `/api/` | `{"status":"ok"}`; `/api/` lists 5 endpoint prefixes (harmless) |
| `/admin/` | 302 to `/admin/login/`, a public login form (#8) |
| `/api/health/client-ip/` | 401 (admin only, correct) |
| unknown API route, `/media/`, `/sentry-debug/` | plain 404: DEBUG is off and media is not served |
| CORS, `Origin: https://evil.example` | no `Access-Control-Allow-Origin` (correct) |
| CORS, `Origin: https://www.cracklabs.app` | ACAO www + credentials (correct) |
| anonymous `GET /api/questions/?exam_type=cms` | 7,922 rows listed; on locked rows `effective_answer`, `effective_explanation` and `reference_text` are null (the entitlement gate works) |

### `manage.py check --deploy`

Two warnings:

- `accounts.W003`: `CORE_DATA_BACKUP_PATH` is not set. That is this machine's `.env`; check production.
- `security.W009`: comes from the 47-character dummy key the audit had to use. It is not a production finding.

The run also logged that `FRONTEND_URL` is unset and that neither `NUM_PROXIES` nor `TRUSTED_CLIENT_IP_HEADER` is set. Those values also come from the local `.env`. In production, verify them with `GET /api/health/client-ip/` as an admin (`docs/ARCHITECTURE.md` §7).

Django's own HSTS, SSL-redirect and secure-cookie checks did not fire.

### Other security notes

- `NEXT_PUBLIC_CONTROL_TOWER_ADMIN_EMAILS` is still read in client code (`frontend/src/lib/auth.tsx:314`, `src/utils/supabase/middleware.ts:77`). If it is set at build time, admin e-mails ship in public JavaScript. No e-mail address was found in the three largest home chunks. Delete the reference, since Supabase mode is retired.
- `/api/proxy/[...path]` forwards all request headers to the API (`frontend/src/app/api/proxy/[...path]/route.ts:93-106`). Production calls the API directly (CSP `connect-src`). If the proxy is not used, disable it in production. Otherwise its traffic shares one client-IP bucket at the API.

## Appendix D. Code health

### TODO / FIXME / XXX

27 occurrences in total. Only 4 are in application code, all about Giscus (#25). The rest are in `docs/`, `.github/skills/` and a data file.

### Open items from the docs

- **From `OVERNIGHT_MISSION_FINAL_REPORT.md` §13 (owner actions, still open as far as the code shows):**
  - rotate and purge the credentials committed to history;
  - decide what to do with `backend/db.sqlite3`'s user rows;
  - refunds are manual;
  - the Pillow pin (#10);
  - `fix_answer_label_leaks --apply`;
  - review of the NEET PG subject suggestions.
- **From `CRACK_CMS_8_WIDER_PLATFORM.md` §7–§11:**
  - CHS pay levels;
  - DA updates every January and July (`lib/centralPay.ts`);
  - the live one-liner post still says "guaranteed marks";
  - `/trends` stars are hand-picked;
  - the `/fmge` eligibility wording;
  - three live posts with the NExT "deferred multiple times" sentence;
  - admin AI tools still use the CMS prompt;
  - `showcase_questions_remaining` is not per bank;
  - `/practice` subject lists are not filtered by exam;
  - copyrighted textbooks in `Medura_Train/textbooks`;
  - `knowledge_base/ontology/loader.py` registers the wrong licences.
- **From `CRACK_CMS_5_REPORT.md` §9:**
  - newsletter and job-alert sending is not built;
  - Search Console (#7);
  - schedules (#13).

### Background worker: what depends on django-q

In code, `start_web.sh:44-52` runs `qcluster` in the web container on both start paths. This is unverified live. If the cluster is not running, everything below waits for ever. The last two rows are scheduled even when the cluster is up.

| Feature | Queued or scheduled at |
|---|---|
| Per-question AI reveal sections ("Generating…") | `backend/questions/ai_per_question.py:574-575` |
| AI explanation batch (`/admin/explanations`) | `backend/questions/views_explanation_batch.py:62-77` |
| Topic-notes builder | `backend/questions/views_notes.py:289-290` |
| Explanation video generation (admin action, question view, command) | `backend/questions/admin.py:37-46`, `views.py:2308-2315`, `video_engine/management/commands/generate_video.py:56` |
| Admin "generate AI" action | `backend/questions/admin.py:39` |
| NEET PG / INI-CET recall imports | `backend/importers/neetpg/views.py:127-139`, `:176-179`; `neetpg_import_run.py:50`, `neetpg_retry.py:44` |
| Content ingestion jobs | `backend/ingestion/tasks.py:47-48` |
| Stale-ingestion sweeper (every 10 min, Schedule) | `backend/ingestion/schedules.py:41-58` |
| Daily subscription renewal reminders (Schedule) | `backend/accounts/management/commands/send_subscription_reminders.py:186-197`, created from `accounts/signals.py:230-232` |
| **Not scheduled at all:** official job-source monitor (meant daily) | `backend/jobs/management/commands/check_job_sources.py` |
| **Not scheduled at all:** blog review reminders (meant weekly) | `backend/blog_engine/management/commands/blog_review_due.py` |

## Appendix E. Dependencies

### `npm outdated`: major updates only (ranges from `package.json`)

| Package | In package.json | Latest | Note |
|---|---|---|---|
| `@datadog/browser-logs`, `@datadog/browser-rum` | ^6.33 / ^6.32 | 7.19 | Dependabot ignores the major; plan it together with the lazy loading in #11 |
| `typescript` | ^5 (5.9.3) | 7.0.2 | blocked: typescript-eslint does not support TS 7 (`dependabot.yml`) |
| `@types/node` | ^20 | 26.6 | should follow the Node 22 runtime: `^22` |
| `@supabase/ssr` | ^0.10.3 | 0.12.7 | remove rather than upgrade (Supabase retired) |
| `eslint` | ^10 | 10.16 | the worktree has 9.39.5 installed (stale `node_modules`) |
| `lucide-react` | ^1.68 | 1.84 | the worktree has 0.576 installed (stale `node_modules`) |

### Audits and CI

- `npm audit --audit-level=high` exits 0: 9 moderate advisories (minimatch, GHSA-g3hv-75wg-m249, through eslint and typescript-eslint, dev-only). `npm audit --omit=dev` finds 0 vulnerabilities.
- **GitHub Actions:** `actions/checkout`, `setup-node`, `setup-python` and `upload-artifact` are at `@v7` in `ci.yml`, `production-audit.yml` and `.github/actions/playwright-setup/action.yml`. So the remote branches `dependabot/github_actions/actions/checkout-7`, `setup-node-7`, `setup-python-7` and `upload-artifact-7` are already applied and can be deleted.
- **Other stale Dependabot branches:** about 23 for npm and pip, including:
  - `django-gte-6.0.4-and-lt-7.0` (ignored on purpose; Django 5.2 LTS lasts until April 2028);
  - `supabase-gte-2.28.3`;
  - `types/node-25.5.2`;
  - `lucide-react-1.7.0`;
  - `eslint-config-next-16.2.3`.
- **Backend:** `Django>=5.2.19,<6.0` is fine (LTS). The Pillow and moviepy problem is #10. `supabase>=2.34.0` is still required for a retired service.

## Appendix F. Performance

### Home page JavaScript (brotli, the largest files)

| Size | File | Note |
|---|---|---|
| 71 KB | `…/0da8qq64wz06b.js` | 227 KB raw |
| 66 KB | `…/2s6yt4gqt_lmn.js` | 254 KB raw, the Supabase SDK |
| 52 KB | `…/1jv2g1pkrn3ul.js` | 148 KB raw, the Datadog SDK |
| 43 KB | `…/3n_zl9j5q0j21.css` | site CSS |
| 43, 40, 31, 19, 18 KB … | 17 more | total ≈ 434 KB JS + 44 KB CSS over 24 files (5 of the 27 first-party scripts were not measured) |

Third-party script in the HTML: the Cloudflare Web Analytics beacon. GA, Clarity and PostHog wait for consent.

### Heavy files in `frontend/public`

- `cms-circle-logo.png`: 882 KB (#19).
- `brand/og-image.png`: 202 KB.
- `brand/icon-512.png`: 164 KB.
- `brand/icon-maskable-512.png`: 134 KB.
- All the rest is under 71 KB; `public/` is 1.9 MB in total.

### Largest client components

| Lines | File | Note |
|---|---|---|
| 4,252 | `frontend/src/app/admin/page.tsx` | admin only, but one file |
| 2,573 | `frontend/src/components/question/ExamQuestionBank.tsx` | |
| 1,772 | `frontend/src/app/subscription/page.tsx` | a public pricing page, entirely client-rendered |
| 1,730 | `frontend/src/app/tests/[id]/page.tsx` | |
| 1,637 | `frontend/src/app/_landing/LandingPage.tsx` | the home page (#11) |
| 1,202 + 1,171 | the admin question editor | |

`components/ui/MagicBento.tsx`, the only user of `gsap`, is imported nowhere: remove both.

## Appendix G. Accessibility

- **Good:**
  - `lang="en-IN"`;
  - a skip link to `#main-content` (`layout.tsx:223`);
  - zoom allowed (`maximumScale: 5`);
  - a global `prefers-reduced-motion` rule;
  - every crawled image has an `alt`;
  - no unnamed buttons in the server HTML;
  - form fields are labelled (the jobs filters use wrapping `<label>`s);
  - a single H1 on every page except `/login`.
- **Quick wins:** the duplicate `<main>` landmarks (#18), the missing H1 on `/login`, the heading skip on `/subscription`, and the 404 title (#14).
- **Not checked (needs a browser):** colour contrast, focus order and focus styles, screen-reader names of icon-only controls rendered after hydration.

## Appendix H. Working well

- `robots.txt`, the sitemap, the canonicals and the www redirect are clean and consistent. JSON-LD is valid everywhere. The RSS feed is valid (129 items). Embeds are `noindex` and can be framed. No internal link is broken.
- The API runs with DEBUG off, CORS allows only the site's origin, HSTS is set to preload, admin-only diagnostics are protected, and answer keys are hidden from anonymous callers.
- Production npm dependencies have 0 known vulnerabilities. The deploy checks show only the expected local warnings.
- The new pages (`/nursing`, `/bcbr`, `/free-medical-books`, `/medical-officer`) are indexable, in the sitemap, and carry FAQ and breadcrumb data. They say that their questions are AI-drafted and checked, with a nurse-educator review still to come.

## Appendix I. Not verified (owner checks)

- Whether the qcluster is alive in production, and whether `RUN_QCLUSTER_IN_WEB`, `CORE_DATA_BACKUP_PATH`, `NUM_PROXIES` and `TRUSTED_CLIENT_IP_HEADER` are set on Railway (#13, Appendix C).
- Whether the deploy imported the bundled answer-key audit signals. The 2009–2013 papers are live (2010: 240 questions); run `python manage.py import_bundled_key_audit` as a dry run, which should report "already imported" for the three files.
- Search Console verification by DNS (#7); the Cloudflare AI-bot settings (Appendix B); whether the `sameAs` social profiles exist and belong to you (#20).
- Core Web Vitals field data (CrUX or Search Console); signed-in pages; colour contrast.

## Fixed on 2026-11-29

Code changes in this worktree, made the same day. Nothing was deployed or committed. The item numbers are those of
the Top 25. Paths are under `frontend/` or `backend/` as shown.

| # | What changed | Files |
|---|---|---|
| 2 | **Bank figures.** Counted from the live public API (`GET /api/questions/?exam_type=cms&year=<y>`): 240 or 241 questions for every year from 2009 to 2025 and 226 for 2026, so 4,311 dated PYQs over 18 years. The 3,611 practice questions with year 0 are not counted. NEET PG has 4,385 and INI-CET 100, so the figures "4,000+" and "about 100" stay. Now `CMS_PYQ_COUNT` is "4,300+", the years "2009–2026" (computed from `CMS_PYQ_FIRST_YEAR` and `CMS_PYQ_LATEST_YEAR`) and the year count 18. The changed copy: the home description, the Organization JSON-LD (its text now names every track), the manifest and both llms files. | `frontend/src/lib/bankStats.ts`, `src/lib/seo.ts`, `src/lib/metadata.ts`, `public/manifest.json`, `public/llms.txt`, `public/llms-full.txt` |
| 6 | **llms files** rewritten in the llmstxt.org layout: one H1, a `>` summary, and H2 sections of `- [name](url): note` links. Every link uses the `www` host, and no link is robots-disallowed (`/ai-tutor` is gone). They now cover nursing, BCBR, Medical Officer (the Rajasthan practice set), `/free-medical-books`, `/download`, `/account-deletion` and the Library (`/library`). The tests check the layout, the host and robots. | `public/llms.txt`, `public/llms-full.txt`, `tests/unit/public-wave3.test.mjs` |
| 4 | **No review that did not happen.** `reviewedBy` and its non-schema `credentials` are removed from the subject, cutoff, strategy and book pages, together with the `reviewer` data. The visible "Reviewed by … Last reviewed 21 July 2026" now reads "Written by the CrackCMS Editorial Team", with a link to the editorial policy. On blog posts and the author page the editorial team is an `Organization` (`parentOrganization` → `#organization`), with no `jobTitle` or credential. Its role "Clinical Content Editors" became "Writers and editors". The author page got a title of its own (no repeated brand) and a 158-character description. | `src/components/{SubjectHub,Cutoff,Strategy,BookDeepDive}Layout.tsx`, `src/lib/{subjectHub,cutoff,strategy,bookDeepDive}Data.ts`, `src/content/authors.ts`, `src/lib/metadata.ts` (`editorialTeamSchema`, `articleSchema` `authorType`), `src/components/BlogPostLayout.tsx`, `src/app/blog/author/[slug]/page.tsx` |
| 5 | **Content errors.** The 6-month plan FAQ now takes its numbers from `UPSC_CMS_PATTERN`: Medicine 96 of 240 questions (40%), PSM 40 (17%), the two together 57%, Surgery and OBG 40 each (17%), Paediatrics 24 (10%). The year range is "the last 10 UPSC CMS papers (2017–2026)", computed from `CMS_PYQ_LATEST_YEAR`. "Most CMS toppers" and "most qualifiers are interns" are gone. "PIMER" is now "PGIMER". The book pages no longer promise a "verdict from a topper". Every "AI tutor trained on Harrison, Robbins…" (and "…on Indian medical textbooks / standard PG reference books / like Harrison & Ghai") now reads "an AI tutor that cites its sources". What the tutor indexes is unchanged. | `src/lib/strategyData.ts`, `src/app/guides/ini-cet-complete-guide/page.tsx`, `src/components/BookDeepDiveLayout.tsx`, `src/lib/seoTitles.ts`, `src/app/neet-pg/page.tsx`, `src/app/exams/_data.ts`, `src/app/exams/cms/page.tsx`, `src/app/fmge/page.tsx`, `src/app/guides/{upsc-cms,neet-pg,fmge}-complete-guide/page.tsx`, `src/app/dashboard/page.tsx` |
| 14 | **404 page.** It is a Server Component with the title "Page not found", its own description and `robots: null`. Next.js adds `noindex` to every 404 itself, so the page carries a single robots tag. The second button goes to `/tools`, not to the sign-in-only question bank. | `src/app/not-found.tsx` |
| 18 | **One `<main>`.** 16 pages rendered a `<main>` inside the root layout's `<main id="main-content">`: `/account-deletion`, `/admin`, `/bcbr`, `/download`, `/flashcards`, `/generate`, `/institutions`, `/interns`, `/leaderboard`, `/mbbs`, `/newsletter/confirm`, `/newsletter/unsubscribe`, `/nursing`, `/roadmap`, `/tools` and `/tools/[slug]`. Each now uses a `<div>` with the same classes. No CSS targets the element apart from a `max-width: 100%` default that the Tailwind classes override. `/login` gets a visually hidden H1 in its Suspense fallback: the server HTML holds only that fallback, and AuthShell's H1 replaces it after hydration. On `/subscription` the headings moved up one level (h3→h2, h4→h3), so they no longer skip from h1 to h3. The styles are unchanged: they come from classes, and h1–h4 share the same base rule. | the 16 `page.tsx` files, `src/app/login/page.tsx`, `src/app/subscription/page.tsx` |
| 17 | **`/account-deletion`** is static (no `searchParams`). It has a canonical and an `og:url` through `buildPageMetadata`. "Your account has been deleted" is shown by a small client component that reads `?done=1` in the browser. | `src/app/account-deletion/page.tsx`, `src/app/account-deletion/DeletionDoneNotice.tsx` |
| 15 | **Titles and descriptions.** The new `pageTitle()` helper renders a title that already names the brand as an absolute title, with no second " \| CrackCMS". `buildPageMetadata`, `buildGuideMetadata`, `buildExamMetadata` and `buildLegalMetadata` use it, which fixes /about, /download, /refund-policy, /editorial-policy, /blog and the author page. /register, /contact and /subscription lost their own "CrackCMS". /subscription now says that one plan covers every exam. The blog layout keeps the site's " \| CrackCMS" template, so posts no longer carry their own " — CrackCMS Blog" (5 characters shorter). The default title is now 56 characters and the home description 147. The new `src/lib/seoTitles.ts` builds the template titles: 9 subject hubs, 5 book pages (a new `bookShort`), cutoffs (a cycle without figures says "Due With the Final Result"), PYQ years, study plans and comparisons. Each takes the first candidate that fits 65 characters with the suffix. Hand-shortened: the 7 guides and `/guides`, `/neet-pg`, `/ini-cet`, `/fmge`, `/medical-officer`, `/government-doctor-jobs` (and `/openings`), `/mbbs`, `/institutions`, `/nursing` (the visible heading is unchanged), `/daily-question`, `/cms/pyq`, `/cms/salary`, `/cms/exam-pattern`, `/neet-pg/vs-ini-cet`, `/cms/vs-ini-cet`, `/diagrams`, `/cms/subject`, `/cms/books`, `/fmge/vs-next` and three tools. Descriptions over 160 characters were cut on: the home page, /subscription, the author page, /about, /neet-pg, /ini-cet, /fmge, /usmle, /download, /nursing, /bcbr, /disclaimer, /medical-review-policy, /cms/exam-pattern, /cms/vs-ini-cet, /cms/subject, /cms/strategy and the 6-month plan; the UPSC CMS, NEET PG, INI-CET, USMLE and Medical Officer guides; three tools; and the subject-hub and book templates. | `src/lib/metadata.ts`, `src/lib/seoTitles.ts`, `src/lib/seo.ts`, `src/components/{Guide,ExamLanding,Legal,Comparison,PyqYearLanding}Layout.tsx`, `src/app/blog/layout.tsx`, `src/app/blog/[slug]/page.tsx`, `src/app/blog/saved/page.tsx`, `src/lib/comparisonData.ts`, the page files named |
| 16 | **Structured data.** The new `dateModifiedFor()` makes `dateModified` the later of `datePublished` and the layout's last-updated date, so `/cms/cutoff/2026` no longer says it changed before it was published. The subject, cutoff, strategy and book layouts use 2026-11-29, the day their copy changed; the PYQ-year layout keeps 2026-07-21. The visible "Last updated" line comes from the same constant. In blog posts the BreadcrumbList category item now points at `/blog/category/<slug>`, like the visible breadcrumb. | `src/lib/metadata.ts`, the five layouts, `src/components/BlogPostLayout.tsx` |
| 23 | **`/.well-known/security.txt`** (RFC 9116) with Contact `mailto:crackwith.ai@gmail.com`, Expires `2027-11-29T00:00:00.000Z`, Preferred-Languages `en` and the Canonical URL. A unit test fails once it has expired. | `public/.well-known/security.txt` |
| 9 | **Headers, the low-risk part.** `poweredByHeader: false`. The site and embed CSPs no longer list `*.supabase.co`, `*.supabase.com` (script, media and connect) or `crackcms-vsthc.ondigitalocean.app`. Production runs in django auth mode: every Supabase client goes through `getSupabaseBrowserClient()`, which returns null there, and the API strips retired-storage figure and video URLs (`questions.serializers.hide_retired_video`). Both policies gain `object-src 'none'`. `'unsafe-inline'` and `'unsafe-eval'` are unchanged. `upgrade-insecure-requests` was tried and then left out: `next.config.ts` sends the same headers on `next dev`, where it upgrades `http://localhost` requests to https and breaks local runs and the Playwright tests. Production is already https-only (HSTS, redirects). The backend CSP test now checks that the retired hosts are absent. | `frontend/next.config.ts`, `frontend/vercel.json`, `backend/crack_cms/tests_wave1_infra.py` |
| 13 | **Schedules.** `check_job_sources` runs daily and `blog_review_due --within 7` weekly. They are django-q Schedules, created or updated after every `migrate` the way `ingestion/schedules.py` does it: idempotent, never during tests, never blocking a migrate. The shared helper is `crack_cms/schedules.py`. Each task's report is kept as the task result. `SCHEDULE_CHECK_JOB_SOURCES=0` or `SCHEDULE_BLOG_REVIEW_DUE=0` removes a schedule. `blog_engine` got an `apps.py`, which matches the default config it had (`makemigrations --check`: no changes). **No worker heartbeat was added**: the codebase has no existing pattern for one. | `backend/crack_cms/schedules.py`, `backend/jobs/{schedules,signals,apps}.py`, `backend/blog_engine/{schedules,signals,apps}.py`, `backend/jobs/tests_schedules.py`, `backend/blog_engine/tests_schedules.py` |
| 8 | **Admin path.** The new `DJANGO_ADMIN_PATH` variable sets the admin's URL prefix; unset, it is `admin/` as before. The variable is read with `os.getenv` in `urls.py`. A value with unsafe characters or a reserved prefix (`api`, `media`, `static`, `sentry-debug`) is ignored with a warning. It is documented in `docs/DEPLOY_RAILWAY.md`, together with the two schedule switches. | `backend/crack_cms/urls.py`, `backend/crack_cms/tests_admin_path.py`, `docs/DEPLOY_RAILWAY.md` |

New regression tests: `frontend/tests/unit/platform-audit-2026-11-29.test.mjs`. The tests that pinned old values
(the bank figures, the llms layout, the "Reviewed by" line and the backend CSP's Supabase media host) now pin the new
behaviour. No test was deleted.

Checks run:

- the whole frontend unit suite: 697 of 697 pass;
- `npx tsc --noEmit -p tsconfig.json`: clean;
- `npx eslint` on every changed file: 0 errors, with only warnings that were already there (unused imports and
  directives);
- backend `manage.py test jobs blog_engine crack_cms --parallel 1`: 266 tests, OK;
- `makemigrations --check --dry-run`: no changes.

### Still for the owner

- **#8:** set `DJANGO_ADMIN_PATH` on the Railway backend, bookmark the new address, and check that `/admin/` answers 404.
  The stronger controls are still to do: Cloudflare Access or a WAF rule on the admin path, rotating the passwords
  that were committed to the repository history, and 2FA for staff.
- **#13:**
  - The schedules appear after the next deploy's `migrate`.
  - Confirm that the qcluster runs in production (`RUN_QCLUSTER_IN_WEB` is not 0).
  - Add the official sources (`add_official_job_sources --apply`). Or set `SCHEDULE_CHECK_JOB_SOURCES=0` if the daily
    fetch of official pages is not wanted.
  - A worker heartbeat (last successful task time and queue length) for `/api/ready/` or the admin dashboard is
    still to be designed.
- **#9, next steps:** `frame-ancestors 'none'`, `X-XSS-Protection: 0`, then try removing `'unsafe-eval'` behind a
  `Content-Security-Policy-Report-Only` header (Razorpay, GTM, Giscus).
- **#15:** blog post titles are long because the titles themselves are long: most run to 80–95 characters before the
  suffix. Shortening them is a content edit, in `/admin/blog` or the post files. Some post descriptions are also
  over 160 characters: two of the six posts measured had 161. `/free-medical-books` has a 195-character description
  and was not touched, because the library work owns that folder.
- **#16, open:**
  - (a) `dateModified` is still a per-layout constant rather than a per-entry date (a `lastUpdated` field on each data
    entry);
  - (c) exam-news posts are still typed `MedicalWebPage`;
  - (d) the guides' `Article` still has no `image`.
- **#17:** add `/account-deletion` to `sitemap.ts`. The library work is editing that file.
- **#4, stored data:** the per-post `author_role` "Clinical Content Editors, CrackCMS" remains in 129 static post files
  (`src/content/blog/*.ts`), in the backend seed (`blog_engine/seed_data/static_posts.json`), in
  `blog_engine/new_drafts.py`, in migration `0002_credit_editorial_team` and in the database rows. No public page shows
  it, and new posts take the new role from `authors.ts`. Updating the database rows is optional.
- **Not touched:** #1 (Railway config-as-code cutoff) and #3 (PYQ-year pages for 2009–2019, 2025 and 2026, and the
  2025 cutoff). Also untouched: #7, #10, #11, #12, #19, #20, #21, #22, #24 and #25, and the owner's decision on
  copyrighted textbooks in the AI tutor's index (#5e).
