# Documentation Index

> **Single entry point** for all CrackCMS documentation.
> Future Claude sessions: **read `CLAUDE.md` first, then `docs/INDEX.md`**, before opening repository code.

---

## Reading Order

1. **[PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md)** — *what & why*
2. **[ARCHITECTURE.md](./ARCHITECTURE.md)** — *how (system + data flow + diagrams)*
3. **[FOLDER_STRUCTURE.md](./FOLDER_STRUCTURE.md)** — *where things live*
4. **[DATA_MODEL.md](./DATA_MODEL.md)** — *the schema*
5. **[API_REFERENCE.md](./API_REFERENCE.md)** — *every endpoint*
6. **[AUTHENTICATION.md](./AUTHENTICATION.md)** — *who can do what*
7. **[FEATURES.md](./FEATURES.md)** — *per-feature drilldown*

For audits / improvements:
- **[SECURITY_AUDIT.md](./SECURITY_AUDIT.md)** · **[PERFORMANCE.md](./PERFORMANCE.md)** · **[SEO.md](./SEO.md)** · **[CODE_QUALITY.md](./CODE_QUALITY.md)** · **[ANALYTICS.md](./ANALYTICS.md)**
- **[SCALING_ROADMAP.md](./SCALING_ROADMAP.md)** · **[IMPROVEMENTS.md](./IMPROVEMENTS.md)** · **[AI_ASSISTANT_RULES.md](./AI_ASSISTANT_RULES.md)**

For hands-on work:
- **[setup/](./setup/)** — AI providers, Email, Datadog, Icons, Supabase
- **[guides/](./guides/)** — Question management
- **[reference/](./reference/)** — Security secrets, Deployment capacity
- **[reports/](./reports/)** — Implementation reports, changelog

---

## Master Map

### Architecture & Reference (read-first)

| File | Purpose |
|---|---|
| [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | Product vision, target users, tech stack, integrations, repo layout |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | System architecture with mermaid diagrams (frontend, backend, AI, auth, deployment, data flow) |
| [FOLDER_STRUCTURE.md](./FOLDER_STRUCTURE.md) | Every important folder: purpose, dependencies, key files |
| [FEATURES.md](./FEATURES.md) | Per-feature reference (purpose, files, models, APIs, user flows) |
| [DATA_MODEL.md](./DATA_MODEL.md) | Every model, FK, index, constraint, business rule, lifecycle, bottlenecks |
| [API_REFERENCE.md](./API_REFERENCE.md) | Every endpoint: auth, request/response, status codes, errors, examples |
| [AUTHENTICATION.md](./AUTHENTICATION.md) | JWT/session/refresh, roles, authorization, security model, protected routes |
| [ADMIN_SYSTEM.md](./ADMIN_SYSTEM.md) | Admin dashboard, permissions, admin APIs, moderation, management features |
| [LIBRARY.md](./LIBRARY.md) | The digital library (2026-11-29): models, licence rules, sources and ingestion, commands, API, pages, indexing, owner steps, limitations |

### Audits

| File | Purpose |
|---|---|
| [SECURITY_AUDIT.md](./SECURITY_AUDIT.md) | JWT / CSRF / CORS / XSS / SQLi / secrets / rate limit / uploads / dependency vulnerabilities |
| [PERFORMANCE.md](./PERFORMANCE.md) | Slow queries, missing indexes, N+1, bundle size, caching, memory, recommendations |
| [SEO.md](./SEO.md) | Titles, descriptions, OG, Twitter, schema, sitemap, Core Web Vitals, accessibility |
| [audit/PLATFORM_AUDIT_2026-11-29.md](./audit/PLATFORM_AUDIT_2026-11-29.md) | Whole-platform audit (SEO, AEO/GEO, security, performance, dependencies, background jobs): 25 findings with evidence, what was fixed on 2026-11-29, what remains for the owner |
| [CODE_QUALITY.md](./CODE_QUALITY.md) | Dead code, duplicate logic, large classes/functions, technical-debt score |

### Strategy

| File | Purpose |
|---|---|
| [SCALING_ROADMAP.md](./SCALING_ROADMAP.md) | Scaling plan: current → 1K → 10K → 50K → 100K → 500K → 1M users (infra, DB, AI, cost) |
| [IMPROVEMENTS.md](./IMPROVEMENTS.md) | Top 100 prioritized improvements (impact, difficulty, time, value, priority) |
| [strategy/CRACK_CMS_3_ROADMAP.md](./strategy/CRACK_CMS_3_ROADMAP.md) | Crack CMS 3.0 (2026-11-14): tools hub, blog trust, newsletter, study profile; cited competitor research; revenue roadmap |
| [strategy/CRACK_CMS_4_REPORT.md](./strategy/CRACK_CMS_4_REPORT.md) | Crack CMS 4.0 (2026-11-14): editorial workflow, medical review, proposed rewrites, new tools, public jobs pages; evidence per area; owner decisions; 60-item opportunity map |
| [strategy/CRACK_CMS_5_REPORT.md](./strategy/CRACK_CMS_5_REPORT.md) | Crack CMS 5.0 (2026-11-14): SEO audit and fixes, original diagrams, 10 calculators, corrections log, review reminders, source monitor, content metrics; verification; owner decisions |
| [strategy/CRACK_CMS_6_EXPANSION.md](./strategy/CRACK_CMS_6_EXPANSION.md) | Crack CMS 6.0 (2026-11-14): 20 more calculators (66), embeddable tools, subject practice links, "Practise this calculation", question of the day; revenue steps that need the owner |
| [strategy/CRACK_CMS_7_EXPANSION.md](./strategy/CRACK_CMS_7_EXPANSION.md) | Crack CMS 7.0 (2026-11-16): 41 new researched articles as unpublished drafts (`import_blog_drafts`), `/search`, PHQ-9 and GAD-7 (68 calculators), 31 practice tools, embeddable daily question, honest llms.txt, 23 verified official job sources; owner steps |
| [strategy/crack-cms-7/new_articles_review.md](./strategy/crack-cms-7/new_articles_review.md) | Review sheet for the 41 new articles: category, size, sources, who reviews, independent fact-check status |
| [strategy/CRACK_CMS_8_WIDER_PLATFORM.md](./strategy/CRACK_CMS_8_WIDER_PLATFORM.md) | Crack CMS 8.0 (2026-11-29): `/mbbs`, `/interns`, `/institutions`; 13 more clinical scores (81 calculators), source-checked; 9 career and exam drafts; corrected medical officer guide and guarantee claims; the money plan, risks (NEET PG recall NDA, CCPA, NMC advertising) and owner decisions |
| [mobile/PLAY_STORE_GUIDE.md](./mobile/PLAY_STORE_GUIDE.md) | Publishing the Android app (a Trusted Web Activity of the website) on Google Play, step by step: account checks, building the .aab, Digital Asset Links, store listing, every App content declaration, closed test, production; with [store_listing.md](./mobile/store_listing.md) (ready-to-paste text) and [play_policy_research.md](./mobile/play_policy_research.md) (Google's rules, quoted and dated) |
| [strategy/library/open_sources_verified.md](./strategy/library/open_sources_verified.md) | Open-access sources for the library, checked 2026-11-29: APIs, licences, terms, rate limits, what may be hosted, linked or skipped |
| [strategy/crack-cms-8/market_research.md](./strategy/crack-cms-8/market_research.md) | Audience sizes (MBBS, NEET PG, FMGE, NORCET, doctors, nurses), the MBBS curriculum by phase, competitor offers and prices, how medical education earns, top five products, regulatory risks; every figure with its source and confidence |
| [strategy/crack-cms-8/new_articles_review.md](./strategy/crack-cms-8/new_articles_review.md) | Review sheet for the 9 new career and exam articles: size, sources, what was left out, independent fact-check status |
| [strategy/crack-cms-5/](./strategy/crack-cms-5/) | 5.0 research: competitor matrix, 148 keyword topics (autocomplete evidence, volume unknown), 100 ranked opportunities, reference link check |

### Meta

| File | Purpose |
|---|---|
| [AI_ASSISTANT_RULES.md](./AI_ASSISTANT_RULES.md) | Permanent instructions for future AI assistants (architecture rules, conventions, glossary) |
| [KNOWN_GAPS.md](./KNOWN_GAPS.md) | Verification status (now 100% verified — historical log) |
| [audit/DOCS_AUDIT.md](./audit/DOCS_AUDIT.md) | Audit of pre-consolidation docs/ — what existed, what was duplicated, what was deleted |
| [audit/FINAL_REPORT.md](./audit/FINAL_REPORT.md) | Final consolidation report: 100/100 quality score, 12+ critical corrections applied |
| **[AUDIT_2026_07_27.md](./AUDIT_2026_07_27.md)** | Master audit of `material_importer`, fixture migration, and recent diffs (this session) |
| **[MATERIAL_IMPORTER_AUDIT.md](./MATERIAL_IMPORTER_AUDIT.md)** | Deep dive on the new DOCX/PDF/PPTX ingestion app + bug list |
| **[STRUCTURAL_AUDIT_2026_07_28.md](./STRUCTURAL_AUDIT_2026_07_28.md)** | Per-question-text shape taxonomy + remaining migration roadmap (0031–0035) |
| **[COMPREHENSIVE_AUDIT_2026_07_30.md](./audit/COMPREHENSIVE_AUDIT_2026_07_30.md)** | 12-phase hardening (subscription UX, security throttles, CSP, magic-bytes, third-party setup, repo cleanup, accessibility, SEO additions) |
| **[FULL_STACK_AUDIT_2026_10_31.md](./audit/FULL_STACK_AUDIT_2026_10_31.md)** | Full-stack audit & repair: permission holes, payments/tokens/quests integrity, missing migrations, broken routes, frontend contract/UX/a11y fixes |
| **[HIGH_PRIORITY_FIXES.md](./HIGH_PRIORITY_FIXES.md)** | Top 10 ranked fixes ready to ship |
| **[LOW_PRIORITY_FIXES.md](./LOW_PRIORITY_FIXES.md)** | Backlog of low-priority / future-work items |
| **[NEXT_STEPS.md](../NEXT_STEPS.md)** | Session handoff for the next Claude |
| **[ADMIN_IMPORT_GUIDE.md](./ADMIN_IMPORT_GUIDE.md)** | Admin Import Center end-user guide (upload, preview, batch, mock, review, search) |
| **[IMPORT_API.md](./IMPORT_API.md)** | Admin Import Center REST API reference |
| **[IMPORT_ARCHITECTURE.md](./IMPORT_ARCHITECTURE.md)** | Admin Import Center architecture diagrams + module layout |
| **[BATCH_SYSTEM.md](./BATCH_SYSTEM.md)** | Import batch lifecycle, data model, and operations |
| **[MOCK_GENERATION.md](./MOCK_GENERATION.md)** | Auto mock test generation (bulk build + one-off strategies) |
| **[REVIEW_QUEUE.md](./REVIEW_QUEUE.md)** | Review queue workflow + AI re-classification |
| **[EXPLANATION_BATCH.md](./EXPLANATION_BATCH.md)** | AI explanation batch (only when the AI's answer is the key, no made-up citations, checkpoints / claims) and its review queue at `/admin/explanations` |
| **[ANSWER_KEY_AUDIT.md](./ANSWER_KEY_AUDIT.md)** | Answer-key audit: statuses, signals, dry-run imports (printed source keys, AI review signals), `/admin/review-queue`, production rollout, measured results |
| **[ANALYTICS.md](./ANALYTICS.md)** | GA4 + Microsoft Clarity + PostHog + Datadog + internal admin dashboard (shipped in `57f4dfb`) |

---

## `setup/` — Operational Setup

| File | Purpose |
|---|---|
| [setup/AI_PROVIDERS.md](./setup/AI_PROVIDERS.md) | All 11 AI providers + Ollama fallback (consolidates former `API_KEYS.md` + `NVIDIA_MISTRAL_SETUP.md` + `OLLAMA_SETUP.md`) |
| [setup/EMAIL_SETUP.md](./setup/EMAIL_SETUP.md) | Gmail SMTP + password-reset flow (consolidates former `GMAIL_SETUP.md` + `PASSWORD_RESET_SETUP.md`) |
| [setup/DATADOG_SETUP.md](./setup/DATADOG_SETUP.md) | Datadog RUM + backend tracing env vars |
| [setup/ICONS_SETUP.md](./setup/ICONS_SETUP.md) | Icons8 MCP + bulk icon downloader |
| [setup/SUPABASE_SETUP.md](./setup/SUPABASE_SETUP.md) | Supabase Postgres + migration checklist |
| [setup/THIRDPARTY_INTEGRATIONS.md](./setup/THIRDPARTY_INTEGRATIONS.md) | One-stop checklist for Razorpay / Giscus / GA4 / Clarity / PostHog / Datadog / Sentry / Gmail SMTP / Redis |

## `guides/` — Process Guides

| File | Purpose |
|---|---|
| [guides/QUESTION_MANAGEMENT.md](./guides/QUESTION_MANAGEMENT.md) | Canonical guide for editing questions (Admin / Shell / API / Fixture / CSV review) — consolidates 3 former files |

## `reference/` — Reference Material

| File | Purpose |
|---|---|
| [reference/SECURITY_SECRETS.md](./reference/SECURITY_SECRETS.md) | Secret rotation policy + pre-commit scanner |
| [reference/DEPLOYMENT_CAPACITY.md](./reference/DEPLOYMENT_CAPACITY.md) | Capacity audit, Render/DO limits, AI quota floors |

## `reports/` — Point-in-time Implementation Reports

| File | Purpose |
|---|---|
| [reports/IMPLEMENTATION_LOGIN_RESET.md](./reports/IMPLEMENTATION_LOGIN_RESET.md) | Login + password-reset feature completion report |
| [reports/CHANGELOG.md](./reports/CHANGELOG.md) | Historical implementation log (NVIDIA Mistral integration + docs consolidation) |

## `knowledge-base/` — Monica AI Tutor Knowledge Platform

| File | Purpose |
|---|---|
| [knowledge-base/ARCHITECTURE.md](./knowledge-base/ARCHITECTURE.md) | Source-whitelisted RAG + KG + citation engine backing Monica |
| [knowledge-base/SOURCES.md](./knowledge-base/SOURCES.md) | Legally-defensible source whitelist (NCBI / OpenStax / Govt / Internal only) |
| [knowledge-base/SETUP.md](./knowledge-base/SETUP.md) | Supabase + Upstash Redis + Cloudflare CDN one-time setup |
| [knowledge-base/INGESTION.md](./knowledge-base/INGESTION.md) | How to ingest new content + run daily/weekly ops |

---

## Cross-Reference Table

| Topic | Canonical Document |
|---|---|
| AI providers & round-robin | [ARCHITECTURE.md § AI Architecture](./ARCHITECTURE.md#4-ai-architecture) + [setup/AI_PROVIDERS.md](./setup/AI_PROVIDERS.md) |
| Token economy | [FEATURES.md § 5 Token Economy](./FEATURES.md#5-token-economy) + [DATA_MODEL.md § accounts](./DATA_MODEL.md#accounts-app) |
| Authentication flow | [AUTHENTICATION.md](./AUTHENTICATION.md) + [ARCHITECTURE.md § Authentication](./ARCHITECTURE.md#5-authentication-flow) |
| Database schema | [DATA_MODEL.md](./DATA_MODEL.md) |
| Every API endpoint | [API_REFERENCE.md](./API_REFERENCE.md) |
| Question management workflow | [guides/QUESTION_MANAGEMENT.md](./guides/QUESTION_MANAGEMENT.md) |
| Gmail/SMTP setup | [setup/EMAIL_SETUP.md](./setup/EMAIL_SETUP.md) |
| Supabase migration | [setup/SUPABASE_SETUP.md](./setup/SUPABASE_SETUP.md) |
| Datadog observability | [setup/DATADOG_SETUP.md](./setup/DATADOG_SETUP.md) |
| CI/CD | [ARCHITECTURE.md § Deployment](./ARCHITECTURE.md#7-deployment-architecture) |
| Security posture | [SECURITY_AUDIT.md](./SECURITY_AUDIT.md) |
| Performance bottlenecks | [PERFORMANCE.md](./PERFORMANCE.md) |
| SEO | [SEO.md](./SEO.md) |
| Scaling plan | [SCALING_ROADMAP.md](./SCALING_ROADMAP.md) |
| Prioritized improvements | [IMPROVEMENTS.md](./IMPROVEMENTS.md) |
| AI-assistant rules | [AI_ASSISTANT_RULES.md](./AI_ASSISTANT_RULES.md) |
| Knowledge base / Monica | [knowledge-base/ARCHITECTURE.md](./knowledge-base/ARCHITECTURE.md) + [knowledge-base/SOURCES.md](./knowledge-base/SOURCES.md) |

---

## Conventions Used

- All file paths are **relative to repository root** unless noted.
- Mermaid diagrams render in GitHub Markdown + most IDE Markdown viewers.
- Section anchors (`#section-name`) are GitHub-compatible.
- Every doc answers **"what is this?"** and **"what do I do next?"**.

---

## See Also

- **`CLAUDE.md`** — Claude Code orientation (commands, conventions, gotchas)
- **`README.md`** — User-facing setup & API reference
- **[audit/DOCS_AUDIT.md](./audit/DOCS_AUDIT.md)** — The audit that drove this consolidation
