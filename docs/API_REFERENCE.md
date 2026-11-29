# API Reference

> Every API endpoint in CrackCMS — purpose, authentication, permissions, request/response, status codes, error responses, examples.

---

## Conventions

- **Base URL**: `https://crackcms-vsthc.ondigitalocean.app/api` (production), `http://localhost:8000/api` (dev). The legacy Render URL `https://crackcms-backend.onrender.com/api` is intentionally blacklisted as unhealthy in `frontend/src/lib/api.ts`.
- **Content-Type**: `application/json` for all write requests.
- **Authentication header**: `Authorization: Bearer <token>` (Supabase access token preferred; Django JWT accepted).
- **Session header**: `X-Session-ID: <crack_device_id>` (auto-injected by `frontend/src/lib/api.ts`). It identifies the browser; the backend binds it to the access token's Supabase session (`session_id` claim) for the device limit (2 devices on a free plan, 4 with a subscription; see [`AUTHENTICATION.md`](./AUTHENTICATION.md) §6).
- **Timestamps**: ISO 8601 UTC.
- **All write endpoints** require either JWT or Supabase session.
- **Pagination**: page-based, `?page=1&page_size=20`. The project default (`crack_cms.pagination.StandardResultsSetPagination`) is 20 rows per page, `?page_size=` up to 100, response `{count, next, previous, results}`. Endpoints that return a plain array or their own page shape say so below.
- **Search**: `?search=` (DRF `SearchFilter`, project-wide as `crack_cms.filters.BoundedSearchFilter`) uses the first 10 distinct terms (case-insensitive), each cut to 100 characters. Terms are AND-ed, so ignoring extra terms can only widen the result.

### Standard Error Response

```json
{
  "error": "human-readable message",
  "code": "machine_readable_code",
  "detail": {}
}
```

### Common status codes

| Code | Meaning |
|---|---|
| 200 | OK |
| 201 | Created |
| 204 | No content |
| 400 | Validation error |
| 401 | Unauthenticated / invalid token; also the sign-in codes `account_blocked`, `email_not_confirmed`, `email_required`, `account_link_required`, `device_inactive`, `device_limit_reached` (see [Error Code Reference](#error-code-reference)) |
| 402 | Paywall: `{ "code": "upgrade_required", "feature": "...", "message": "..." }` for content or features the caller's plan does not include. The frontend interceptor opens the upgrade modal. |
| 403 | Forbidden (permission denied) |
| 404 | Not found |
| 409 | Conflict (duplicate, or an import operation that is already running) |
| 410 | Gone: disabled legacy endpoints (local register / login, password reset) |
| 429 | Rate-limited (DRF throttles), `insufficient_tokens` on token-metered AI endpoints, or `auth_verification_busy` when the access token could not be checked with Supabase right now (`Retry-After: 1`) |
| 500 | Internal server error |
| 503 | `{ "code": "ai_unavailable" }` when no AI provider answered (nothing is charged); also `backup_not_configured`, `payments_unavailable` |
| 502 / 503 / 504 | Backend unavailable: `api.ts` retries idempotent requests (GET / HEAD / OPTIONS) once on `NEXT_PUBLIC_API_FALLBACK_URL` |

---

## Auth endpoints — `/api/auth/`

### `POST /api/auth/register/` (disabled)
**Auth**: none. Always `410 Gone`:
```json
{ "error": "Local username/password registration is disabled. Use Supabase Auth to sign up." }
```
Sign-up goes through Supabase Auth. The local `CustomUser` row is created (or linked) on the first authenticated request with a Supabase access token; see [`AUTHENTICATION.md`](./AUTHENTICATION.md) §4.

---

### `POST /api/auth/login/` (disabled)
**Auth**: none. Always `410 Gone`:
```json
{ "detail": "Local login is disabled. Please use Supabase authentication at /auth/login.", "error": "endpoint_gone" }
```
(The dev-only `/api/auth/local/{login,register,refresh}/` routes exist only when `LOCAL_DEV_AUTH` is on, which requires `DEBUG=True`; see [`LOCAL_DEVELOPMENT.md`](./LOCAL_DEVELOPMENT.md).)

---

### `GET /api/auth/profile/`
**Auth**: required. **Permission**: authenticated user.

Response `200`:
```json
{
  "id": 42,
  "username": "student42",
  "email": "student42@example.com",
  "role": "student",
  "phone": "9876543210",
  "college": "AIIMS Delhi",
  "target_exam": "UPSC CMS",
  "target_year": 2026,
  "active_exam_track": 1,
  "is_subscribed": false,
  "avatar_url": "https://..."
}
```
The full field list is `accounts.serializers.UserSerializer` (it also carries `is_admin`, `is_premium`, `token_info`, `subscription_info`, the scholarship fields and the AI-tutor quota). The frontend decides admin access from `role` / `is_admin` in this response, not from Supabase metadata.

`is_subscribed` and `subscription_info` come from `Subscription` rows only (an active row; `is_premium` is also true for admins and superusers). The `CustomUser.is_subscribed` column is a mirror: a bare flag without a row no longer yields a "Legacy Early Bird (Lifetime)" plan. Accounts flagged before `accounts.0011` got real rows from migration `accounts.0026` where a signed payment is on record ([`DATA_MODEL.md`](./DATA_MODEL.md#subscription)).

### `POST /api/auth/account/delete/`
Self-service account deletion (2026-11-29; Google Play requires it in the app and on the web, see
`/account-deletion`). Body `{"confirm": "DELETE"}`, else `400 {"code": "confirmation_required"}`. Deletes the
student's personal data and content (attempts, practice state, bookmarks, notes, flashcards, mistakes, quests,
discussions and votes, AI chats and usage, progress, streaks, badges, feedback and contact messages, job bookmarks,
uploads, their unpublished generated tests) and every sign-in link (Google identities, sessions, devices); keeps
payment records (PaymentAttempt, Subscription, CouponRedemption) and the token ledger on the account, which is
anonymised (`deleted-<id>`, email `deleted-<id>@deleted.invalid`, profile fields cleared, unusable password,
`is_active=false`). Question error reports stay without the reporter. Admin and staff accounts: `403
{"code": "account_protected"}`. Response `200 {"deleted": true}`. **Auth**: required (`accounts/account_deletion.py`).

### `PUT / PATCH /api/auth/profile/`

Study profile fields (2026-11-14, private): `education_status`, `graduation_year`, `state`, `exam_attempt`,
`daily_study_hours`, `preferred_subjects` (list), `bio` (≤ 280 characters). Allowed values are in
`accounts/profile_options.py`; anything else answers `400` with the field's error.

`target_exam` (2026-11-29) is the exam the student prepares for, one of `questions/exam_catalog.py`: any key, slug
or label (`neet_pg`, `neet-pg`, `NEET PG`) is stored as the exam's profile label (`UPSC CMS`, `NEET PG`, `INI-CET`,
`FMGE`, `MBBS`, `State Medical Officer`, `Nursing Officer`, `BCBR`, `USMLE`; aliases such as `NORCET` work);
anything else is `400 {"target_exam": ["Choose one of: …"]}`. The web app saves it from
the onboarding page (`/welcome`, after sign-up), the header exam switcher and Settings; the AI endpoints and the
tests engine read it when a request names no exam.
**Auth**: required.

Partial update (PATCH) example:
```json
{ "college": "AIIMS Bhubaneswar", "target_year": 2027 }
```
Response `200`: updated user.

`username` is the public handle (discussions, leaderboard) and is writable (`accounts.handles.handle_error`). A new value must be 3–30 characters of letters, digits, `_` and `.` with at least one letter or digit; unique ignoring case; without `@`; not the user's own email local part (also with a `_<n>` suffix); and not a name reserved for the team (`admin`, `support`, `moderator`, `cracklabs…`, `crackcms…`, …, compared without `_` / `.` and trailing digits) unless the account is admin, staff or superuser. An unchanged value is accepted as is. Errors are `400 {"username": ["<reason>"]}`, e.g. `"This username is taken. Please choose another."`.
Username changes, refused attempts included, are limited to 10 per account per hour: `429 {"detail": "Too many username changes. Please try again later. Expected available in N seconds."}` with `Retry-After`. Reads and saves that keep the username are not counted.

---

### `GET / PATCH /api/auth/preferences/`
**Auth**: required (a user reads and writes only their own row). Layout and question-bank choices made in
Settings > Customise (`accounts/preferences.py`, `CustomUser.ui_preferences`); only what the user changed is stored.

```json
{
  "sidebar":   { "sections": ["study", "ai-tools", "resources", "account"], "items": ["questions", "..."], "hidden": ["jobs"] },
  "dashboard": { "order": ["today", "stats", "..."], "hidden": ["calendar"] },
  "landing_page": "questions",
  "question_bank": { "hidden": ["discussion", "strike"], "study_mode": "exam" }
}
```
`GET` → `200 {"preferences": {...}}` (ids no longer on the allow-lists are dropped). `PATCH` replaces each
top-level key it names and keeps the others; `null` or `{}` resets that key. Ids come from the allow-lists in
`accounts/preferences.py` (same lists in `frontend/src/lib/preferences.ts`); unknown keys or ids, repeated ids,
wrong types, hiding the free plan's `upgrade` widget, hiding the `report` tool or an unknown `study_mode` →
`400 {"code": "invalid_preferences", "errors": {...}}`; a body over 4096 bytes → `413`; non-JSON → `415`. Saves are
limited to 60 per minute per account.

`question_bank` (the question bank, the NEET PG / INI-CET banks, full-screen year practice and `/practice`; 2026-11-07):
- `hidden`: tools left off the page. With a question in the bank / year practice: `ai-analysis`, `mnemonic`,
  `textbook-reference`, `find-in-textbook`, `similar-pyqs`, `citations`, `video`, `discussion`, `shortcuts`; in a
  `/practice` session: `review-flag`, `confidence`, `strike`, `time-spent`, `provenance`, `related-pyqs`,
  `related-topics`. `report` (Flag Issue) is on the list but can never be hidden. The answer flow (options, Submit,
  the answer and its explanation, navigation, Reveal) is not a tool, and hiding unlocks nothing: premium gating
  stays on the server.
- `study_mode`: `"practice"` (the default; the answer shows when an option is picked) or `"exam"` (pick, then
  Submit). The bank opens in it until the student switches modes or answers on the page; absent or `null` = practice.

---

### `POST /api/auth/scholarship/start/`
**Auth**: required. Throttle: 10 starts per hour.
The server picks the five scholarship questions (`is_scholarship_eligible=True`, active).
Response `200`:
```json
{
  "questions": [{ "id": 812, "question_text": "...", "option_a": "...", "option_b": "...", "option_c": "...", "option_d": "..." }],
  "challenge_token": "<signed>",
  "expires_in": 3600
}
```
The set is stored on the user (`CustomUser.scholarship_challenge`) until the attempt is submitted: starting again re-issues the **same** five questions with a new token, so a student cannot re-roll the set. The stem and options are cut at any answer / explanation label or correctness flag an import left in them (`questions.answer_leak.redact_public_text`). `400` once the price is unlocked, `403` after 2 attempts, `409 {code: "already_subscribed"}` for a caller with an active plan (staff excepted). With fewer than five eligible questions the response is `{ "questions": [], "challenge_token": null, "expires_in": 0 }`.

### `POST /api/auth/verify-scholarship/`
**Auth**: required.
Request: `{ "answers": { "812": "B", "907": "A", ... }, "challenge_token": "<from /scholarship/start/>" }` (exactly five answers, each `A`–`D`; ids must be the issued set). A blank answer is `400 {"error": "Answer all 5 questions before submitting."}` and uses no attempt.
Response `200`: `{ "status": "passed" | "failed", "score": 5 | null, "message": "..." }`. `score` is `5` on a pass and `null` on a failure: a failed attempt never reports how many answers were right. A 5/5 on the first attempt unlocks ₹79, on the second ₹99 (`scholarship_granted_price`).
Errors: `400 {code: "scholarship_expired"}` (token older than 1 h), `400 {code: "scholarship_not_started"}` (bad token, a token already submitted, or any set other than the one stored for the current attempt), `400` for other ids, `403` after 2 attempts, `409 {code: "already_subscribed"}` for a caller with an active plan (staff excepted; no attempt is used).

### The scholarship pool (2026-11-07)
The challenge draws from questions flagged `is_scholarship_eligible`. The flag is admin-only: it is in no student payload, and `?is_scholarship_eligible=` on `GET /api/questions/` is honoured for admins only (as a public filter it listed every challenge question).
- `PATCH /api/questions/<id>/scholarship/` (**admin**) `{ "eligible": true | false }` → `{ id, is_scholarship_eligible, pool_size }`. Adding answers `400 {code: "scholarship_refused", reason, detail}` for a question the challenge cannot show fairly (`questions.scholarship_pool.pool_refusal`: inactive / dropped, no key A–D, a missing option, a figure or `[[img:N]]` token, free showcase, disputed, controversial, needs review). Removing always works. Only the flag is written, never the key. The admin questions editor has the toggle and a "Scholarship pool" filter.
- `python manage.py apply_scholarship_pool [file] [--apply] [--revoke]` (dry run by default) flags the questions of a pool file (`backend/fixtures/scholarship_pool.json`: id, stored key and stem/options `stem_hash` of the reviewed version). A question whose key or text changed since, or that the rules above refuse, is skipped and named. Migration `questions.0044_scholarship_pool` applies the shipped pool once at deploy (`questions.0043` imports the CMS 2026 papers the same way).

---

### `POST /api/auth/password-reset/` and `POST /api/auth/password-reset/confirm/` (disabled)
**Auth**: none. Both always answer `410 Gone`:
```json
{ "detail": "Password reset is handled by Supabase Auth. Use \"Forgot password\" on the sign-in page.", "error": "endpoint_gone" }
```
Password reset goes through Supabase (`resetPasswordForEmail`, then `updateUser` on `/reset-password`).

---

### Device Management

| Method | Path | Description |
|---|---|---|
| GET | `/api/auth/devices/` | Active devices of the current user, newest first. Each row carries `is_current: true` for the device the request comes from (the row the authenticator resolved from the request's Supabase session, else the row of its `X-Session-ID`), else `false`. |
| POST | `/api/auth/devices/logout/` | Log a device out `{ "device_id": 7 }` (sets `is_active=False`; every later request of that device's Supabase session gets `401 device_inactive`, whatever `X-Session-ID` it sends, and the first one also ends that session in Supabase: GoTrue `logout?scope=local`, best effort) |

Device limit: a new device (an unknown `X-Session-ID`, or a Supabase session without a usable header) beyond the cap (2 free / 4 with an active `Subscription` row, counting devices seen in the last 30 days) gets `401 {code: "device_limit_reached"}` on every request except `/auth/profile/`, `/auth/devices/…`, `/auth/subscribe/…` and the read-only `GET /auth/tokens/` and `GET /analytics/announcements/`, which are answered without enrolling it. Admins are exempt. Details: [`AUTHENTICATION.md`](./AUTHENTICATION.md) §6.

---

### Token System

| Method | Path | Description |
|---|---|---|
| GET | `/api/auth/tokens/` | `{ available, purchased_tokens, feedback_credits, daily_tokens_used, weekly_tokens_used, total_tokens_used, daily_limit, weekly_limit, token_price, is_admin, unlimited_ai }`. `unlimited_ai` is true while an active plan with unlimited AI (1 year / legacy / admin grant) is never charged tokens; admins are reported by `is_admin`. |
| POST | `/api/auth/tokens/purchase/` | Not wired to a payment gateway: always `503 {code: "payments_unavailable"}` |
| GET | `/api/auth/tokens/history/` | Paginated `TokenTransaction` rows |

### Admin Token Management (admin: `IsControlTowerAdmin`, i.e. `role='admin'` or superuser)

| Method | Path | Description |
|---|---|---|
| GET | `/api/auth/tokens/admin/users/` | All users + balances |
| POST | `/api/auth/tokens/admin/grant/` | `{ "user_id": 42, "amount": 100, "note": "scholarship" }` |
| POST | `/api/auth/tokens/admin/transfer/` | `{ "from_user_id": 1, "to_user_id": 42, "amount": 10, "note": "..." }` |
| GET | `/api/auth/tokens/admin/audit-logs/` | Paginated `AdminAuditLog` |

---

### Admin User Lifecycle (admin: `IsControlTowerAdmin`)

| Method | Path | Description |
|---|---|---|
| GET | `/api/auth/admin/users/` | Paginated users (filters: `?role=&is_blocked=&search=`) |
| PATCH | `/api/auth/admin/users/<id>/block/` | `{ "blocked": true, "reason": "..." }` |
| PATCH | `/api/auth/admin/users/<id>/role/` | `{ "role": "admin" }` |
| POST | `/api/auth/admin/users/<id>/reset-progress/` | Wipes attempts/analytics |
| POST | `/api/auth/admin/system/reset-attempts/` | `{"scope": "user", "user_id": 42}` or `{ "scope": "all", "confirm": "RESET ALL" }`. `scope` is required (400 otherwise); `scope=all` without the phrase is `400 {code: "confirmation_required"}`. |
| POST | `/api/auth/admin/system/clear-analytics/` | same shape |
| POST | `/api/auth/admin/system/rerun-evaluation/` | same shape. Rebuilds `UserTopicPerformance` (subject-level and per-topic rows) from test answers and question-bank answers. `results`: `{ scope, user_id, rows_created, subject_rows_created, processed_responses, processed_qbank_answers }`; `processed_responses` counts answered test responses only. |
| POST | `/api/auth/admin/system/backup-data/` | Writes the core configuration data to the JSON fixture at `CORE_DATA_BACKUP_PATH` → `{ "message": "...", "records": 123 }` |
| POST | `/api/auth/admin/system/restore-data/` | Loads that same file → `{ "message": "...", "records": 123 }` |

`backup-data` and `restore-data` answer `503 {code: "backup_not_configured"}` in production while `CORE_DATA_BACKUP_PATH` is unset (the default file would sit on the container disk, which a redeploy wipes; `check --deploy` reports `accounts.W003`). `manage.py backup_core_data --output PATH` / `restore_core_data --input PATH` work without it.
| PATCH | `/api/auth/admin/users/<id>/subscription/` | `{ "plan": "admin_grant" }` |
| GET | `/api/auth/admin/users/<id>/devices/` | List target user's devices |
| GET | `/api/auth/admin/payments/` | All payment attempts |

---

### Subscription

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/subscribe/order/` | `{ "plan": "1_month" }` → `{ "order_id": "...", "amount": 199, "currency": "INR" }` |
| POST | `/api/auth/subscribe/verify/` | `{ "razorpay_payment_id", "razorpay_order_id", "razorpay_signature" }` |
| POST | `/api/auth/subscribe/webhook/` | Razorpay webhook (server-to-server) |
| GET | `/api/auth/subscribe/status/` | `{ "is_subscribed": true, "subscription": { "id", "plan", "plan_display_name", "status", "is_active", "starts_at", "expires_at", "days_remaining", "amount_paid", "razorpay_order_id", "created_at" } }`; `subscription` is `null` without an active plan. From `Subscription` rows only: a bare `is_subscribed` flag no longer yields a "Legacy Early Bird (Lifetime)" plan. |

### Coupon codes (2026-11-07)
Logic: `accounts/coupons.py`; models `accounts/models_coupons.py` (`Coupon`, `CouponRedemption`, migration accounts.0031); views `accounts/views_coupons.py`. Prices are computed on the server only, in whole rupees, from `PLAN_FEATURES`. A code applies to `1_month`, `3_months` and `1_year`, never to the scholarship rate.

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/coupons/validate/` | **Signed in**, 30 per hour. `{ "code", "plan"? }` → `{ code, discount_type, discount_value, plans: { "<plan>": { plan, original_amount, discount_amount, final_amount } } }`. Refusals answer `400 { code, error }` with `code` one of `coupon_invalid` (unknown or switched off), `coupon_not_started`, `coupon_expired`, `coupon_used_up`, `coupon_already_used`, `coupon_not_for_you` (a personal code) or `coupon_not_for_plan`. The admin note and the limits are never returned. |
| POST | `/api/auth/subscribe/order/` | Optional `coupon_code`. Same checks as above. A paid code creates the order for the discounted amount (`amount` in paise, plus `coupon_code`, `original_amount`, `discount_amount`) and holds one use for 30 minutes; a student's earlier unpaid hold of the code is released. Verify, webhook or recovery marks the hold `redeemed` (`_record_razorpay_purchase`). A code worth the whole price answers `{ free_activation: true, plan, coupon_code, message, is_subscribed, subscription }` and activates the plan with no Razorpay order (order id `COUPON-<code>-<hex>`, amount 0). |
| GET / POST | `/api/auth/admin/coupons/` | **Admin.** List with `redeemed`, `checkouts_in_progress`, `discount_given`, `revenue` and `state` (`live`, `off`, `expired`, `scheduled`, `used_up`) / create. Create fields: `code` (empty → generated `CL-XXXXXXXX`), `discount_type` (`percent` 1–100 or `fixed` rupees), `discount_value`, `plans` (empty = all), `max_uses` (null = no limit), `max_uses_per_user` (default 1), `valid_from` / `valid_until` (ISO), `assigned_email` (one account only), `description` (admin note), `is_active`. Validation errors answer `400 { code: "invalid_coupon", errors: { field: message } }`. |
| PATCH / DELETE | `/api/auth/admin/coupons/<id>/` | **Admin.** Edit (a used code cannot be renamed) / delete (only a code nobody redeemed, `409 coupon_in_use` otherwise; switch it off instead). |
| GET | `/api/auth/admin/coupons/redemptions/` | **Admin.** Who used which code: `?coupon=<id>&status=redeemed\|reserved\|released`, newest 500, with user id, username and email, plan, the three amounts, the order id and the dates. |

`GET /api/auth/admin/payments/` rows carry `coupon_code`, and `GET /api/auth/subscribe/invoice/<id>/` carries `coupon: { code, original_amount, discount_amount }` or `null`. UI: `/subscription` ("Have a coupon code?"; `?coupon=CODE` links fill it in) and `/admin/coupons` (Admin sidebar → Coupon Codes). Django admin lists both models too.

---

## Question endpoints — `/api/questions/`

### `GET /api/questions/exam-tracks/`
Response: `[ { "id": 1, "name": "UPSC CMS", "code": "UPSC_CMS", "is_active": true }, ... ]`

**Answer entitlement** (one rule everywhere, `questions.views.user_can_view_answer`): staff, admins and premium users may see every answer; everyone else only the admin-curated free showcase questions, and never a scholarship-challenge question. Endpoints that would reveal an answer the caller may not see answer `402 {code: "upgrade_required", feature: "PYQ answers"}` or redact the answer parts, as described per endpoint.

> `/api/questions/mistake-notebook/*` was removed. The Mistake Notebook is served only by [`/api/analytics/mistake-notebook/*`](#mistake-notebook).

### `GET /api/questions/subjects/`
**Auth**: public. Query: `?exam_type=cms`
Response: a plain (unpaginated) array of `{ id, name, code, paper, description, icon, color, question_count }`, ordered by paper, name.

### `GET /api/questions/topics/`
**Auth**: public. Query: `?subject=1&parent=2&importance=`
Response: a plain (unpaginated) array of topics; `parent` carries the hierarchy.

### `GET /api/questions/`
**Auth**: required for full data; public for preview.
Query params: `?subject=1&topic=5&year=2022&difficulty=medium&is_active=true&search=&page=1&page_size=20`

Order: without parameters the newest-imported rows come first (`-id`; admin pages, exam mode and search rely on
it). `?order=mixed` (the student question bank's default, 2026-11-29) is a daily mix of years, papers and subjects
(`questions.views.daily_mix_key`: the same all day, so pages never repeat or skip a row; free accounts see their free
questions first). `?ordering=-year,paper,display_number` (fields: `year`, `difficulty`, `created_at`, `paper`,
`display_number`, `id`) always wins.

Response `200` (student row, abbreviated):
```json
{
  "count": 1966,
  "next": "?page=2",
  "previous": null,
  "results": [
    {
      "id": 35,
      "question_text": "Characteristic feature of upper motor neuron lesion",
      "option_a": "Fasciculations",
      "option_b": "Hypotonia",
      "option_c": "Clonus",
      "option_d": "Atrophy",
      "year": 2018,
      "subject": 1,
      "subject_name": "General Medicine",
      "topic": 5,
      "difficulty": "medium",
      "concept_tags": ["high_yield"],
      "book_name": "",
      "reference_text": "",
      "textbook_references": [],
      "is_showcase": false,
      "effective_answer": null,
      "effective_explanation": null,
      "user_selected_answer": null,
      "user_is_correct": null
    }
  ]
}
```
List rows never carry the answer or explanation for students (`effective_answer` / `effective_explanation` are `null`). On a row the viewer may not see the answer of, the textbook fields are blanked (`reference_text`, `book_name`, `chapter`, `page_number` → `""`, `textbook_references` → `[]`), `concept_tags` keeps only `high_yield`, explanation images and answer media (video, page screenshot) are dropped, and the viewer's own `user_is_correct` / `user_selected_answer` are `null`. On such a row the stem and options are also cut at any answer / explanation label or correctness flag an import left in them (`Correct Answer: B`, `Explanation: …`, a tick or `(correct)` on an option; `questions.answer_leak.redact_public_text`). Admin rows (`QuestionAdminListSerializer`) add `correct_answer`, `explanation`, the AI and lock fields, `updated_at` and `is_active`.

`?search=` uses the first 10 distinct terms, each at most 100 characters (see Conventions). For a caller without premium or staff access, a locked row whose public text carries an answer label or flag matches only on the text that caller sees (`questions/locked_text_search.py`; the set of those rows is found by one scan, cached for 1 h and dropped when a save leaves an active row leaking).

### `GET /api/questions/<id>/`
Single question detail. The answer and explanation fields (`correct_answer`, `explanation`, `mnemonic`, the AI and `effective_*` fields, ...) are redacted unless the caller may see the answer; the stem and options are then cut as on list rows.

### `GET /api/questions/practice_queue/?mode=random&count=30&exam=neet_pg`
The `/practice` page's question ids (`questions/practice_modes.py`: `random`, `year_wise`, `subject_wise`,
`weak_topics`, `bookmarked`, `wrong`, `timed`, `custom`, …; `count` 1–100; `year`, `subject_id`, `topic_id` and the
`custom` filters). **Auth**: required. Since 2026-11-29 the queue is one exam's bank: the `exam` key or label, else
the student's `target_exam` (FMGE and MBBS practise from the NEET PG bank, older NEET PG rows saved as
`exam_type='cms'` included; USMLE has no bank and keeps every bank). A free plan gets only the bank's free showcase
questions, and when its filters match none, the first three of the bank's free questions (any bank's before).
Response `200`: `{ "mode", "count", "question_ids", "freemium", "showcase_count" }` (`showcase_count`: the bank's
free questions).

### `GET /api/questions/recall_search/`
**Auth**: public. Signed-in free accounts get free-showcase rows only; anonymous callers get the stem and options of the whole active bank. Filters: `q`; the recall fields `exam_type`, `year`, `session`, `recall_status`, `clinical_category`, `question_type`, `difficulty`, `is_image_based`, `concept_id`, `subject`, `topic`; the keyword filters `diagnosis`, `drug`, `disease`, `investigation`, `clinical_system`, `subtopic`; the image filters `modality`, `image_ocr`, `has_image`, `has_diagram`, `has_table`; `min_confidence`. `?page=&page_size=` (default 25, at most 100).
Response: `{ count, page, page_size, facets, results }` (`results` are question-list rows), cached 60 s per caller.
`q` matches the stem as a whole and through its first 8 distinct tokens of at least 2 characters (each cut to 40 characters, OR-ed); the keyword filters and `image_ocr` are cut to 100 characters. For a caller without premium or staff access, a locked row whose public text carries an answer label or flag matches `q` and the keyword filters only on the text that caller sees (as for `?search=`).

### `GET /api/questions/<id>/ai/{why_correct,why_incorrect,clinical,mnemonic,concept}/`
**Auth**: public. The reveal-panel sections; the response key is `why_correct`, `why_incorrect`, `clinical_significance`, `memory_trick` or `concept`. These GETs never wait on an LLM: they serve stored or cached text.
- `200 {"<field>": "<text>"}`, or `200 {"<field>": null}` when there is no text and none will be generated (anonymous caller, `why_incorrect`, a recent failed generation, AI offline).
- `202 {"<field>": null, "pending": true}`: an authenticated caller who may see the answer asked for a missing section. One background generation for the question is queued, or is already queued or running; it writes every missing section with one LLM call (`questions.tasks.generate_reveal_sections_task`). Ask again later.
- `200 {"<field>": null, "rate_limited": true}`: the caller's hourly budget of questions with new AI sections is spent (`AI_PER_QUESTION_HOURLY_LIMIT`, default 60; admins and staff are not limited).
- `200 {"<field>": null, "locked": true}`: the caller may not see this question's answer.

Generation runs on the django-q worker (`backend/Procfile`: `worker: python manage.py qcluster`); without a worker no section is generated. The concept has no `Question` column and is kept only in the cache, so it is generated only when the default cache is shared between processes (`REDIS_URL`, not LocMem). `ai/related_pyqs/` (`?limit=`, default 8, at most 25) cuts a related stem that holds an answer label or flag when the viewer may not see that question's answer.

### `POST /api/questions/<id>/bookmark/`
**Auth**: required. Toggle bookmark.
Response `201`: `{ "bookmarked": true }`, or `200`: `{ "bookmarked": false }`.

### `POST /api/questions/<id>/attempt/`
**Auth**: required. Record an attempt.
Request: `{ "selected_answer": "C", "time_spent_seconds": 42 }` (`selected_answer` A–E, else `400`).
Response `200`:
```json
{
  "is_correct": true,
  "correct_answer": "C",
  "explanation": "...",
  "effective_explanation": "...",
  "mnemonic": "...",
  "is_subscribed": false
}
```
`effective_explanation` is never blank (a short "the correct answer is X" note when nothing has been written yet). A question without an answer key returns `is_correct: null, correct_answer: ""` and records only study time. `402 upgrade_required` when the caller may not see the answer. `POST /api/questions/<id>/practice/attempt/` (`{ "answer": "C", "time_spent": 42, "confidence": 3 }`) follows the same rules. Both responses, like `GET /api/questions/<id>/`, carry `explanation_overridden: true` when an admin lock or a non-blank admin override decides the explanation (`null` in a redacted detail).

### `GET /api/questions/bookmarks/`
Current user's bookmarked questions, newest first: a plain array (at most 500 rows) without `?page=`, paginated with `?page=`.

### `GET /api/questions/years/`
Years that have questions, newest first, as a plain array of integers (`[2025, 2024, ...]`). Optional `?exam_type=` (`cms`, `neet_pg`, ...) and `?exam_source=` (prefix match, so `NEET PG` also covers `NEET PG (recall)`). Year 0 is never listed; students see years of active questions only.

### `GET /api/questions/stats/`
Question-bank stats for one bank: `?exam_source=` (label), `?exam_type=` (slug) or `?exam=` (URL slug, e.g. `neet-pg`).
Response: `{ total, total_solved, by_subject: [{id, name, code, count, solved}], by_year: [{year, count, solved}], by_difficulty: [{difficulty, count, solved}] }`. `by_subject` omits subjects with no active questions in the bank; `by_year` omits year 0. The INI-CET bank is stored under two labels (`INI-CET (recall)` and `INICET`): `exam_source=INI-CET`, `exam_source=INICET` and `exam_type=ini_cet` all count both, and the list and years endpoints accept either label.

### `POST /api/questions/<id>/generate-explanation/`
**Auth**: admin (`IsControlTowerAdmin`).
Request: `{ "correct_answer": "B", "regenerate_if_exists": false, "update_correct_answer": false, "dry_run": false }`. `correct_answer` (A–D) is required: missing or invalid is a `400`.
- An existing explanation and `regenerate_if_exists=false` (and not `dry_run`) → `409` with `existing_fields` and `requires_confirmation: true`.
- `dry_run: true` → `{ generated_fields, saved: false, dry_run: true }`; nothing is written.
- Otherwise the fields are saved after a revision snapshot → `{ generated_fields, saved: true, dry_run: false, verification_cleared, question }`. Generated content is never marked "Verified by Admin"; a verified question whose content changes loses the mark (`verification_cleared: true`).
- AI failure → `503`, nothing saved.

### `GET /api/questions/images/<image_id>/serve/`
**Auth**: public. Streams a `QuestionImage` (`?w=` max width, `?q=` JPEG quality). Only PNG, JPEG, GIF and WebP, detected from the file's bytes, are served inline; anything else (e.g. an SVG) is sent as a download. Every response carries `Content-Security-Policy: default-src 'none'; sandbox` and `X-Content-Type-Options: nosniff`. `404` for a missing or inactive row, `503` when the file is missing on disk.
Stem figures are public. An explanation figure (stored with role `explanation`, or referenced by `[[img:N]]` only from the explanation, concept explanation or mnemonic) needs `?t=<token>`: a signed token for that image id, which list, detail, `/images/` and admin image payloads append for viewers entitled to the answer (`questions/image_access.py`; valid for at least `QUESTION_IMAGE_TOKEN_TTL` seconds, default 12 h). A caller whose own credentials make it entitled needs no token. Otherwise `403 {"code": "image_token_required"}` and no redirect to storage.

**Image addresses (2026-11-04).** Every question payload (list, detail, test review, related figures, the admin image rows' `serve_url`) gives a figure's address as this endpoint, never the stored `url`: Supabase Storage was shut down on 2026-11-03, and the detail view used to hand out the stored Supabase address of admin uploads, so those figures broke while this endpoint served them. A stored Supabase public URL is served from the restored copy (`SUPABASE_STORAGE_MIRROR_DIR`); without a copy the endpoint answers **404** `{code: 'image_missing', image_id}` and never redirects to the retired host (a figure on any other live host is still a `302` to it; a file missing on disk is `503`). The frontend loads figures through `figureSrc` (`src/lib/figureSrc.ts`, which also maps a retired, empty or `/media/` address to this endpoint) and `FigureImage` (one retry, then a "Figure could not be loaded" placeholder); the question bank's side pane leaves out figures the stem already shows inline (`[[img:N]]`).

### `GET /api/questions/images/health/`
**Auth**: admin (`IsControlTowerAdmin`). Read-only report of which figures (active images of active questions) this server can serve: `{total, servable, missing, external_unchecked, questions_with_missing_figures, mirror_configured, by_source: {file|media|retired_storage|external|none: {total, missing}}, missing_sample: [{image_id, question_id, source}]}`; `?limit=` caps the sample (default 200, max 2000). Ids only. `python manage.py image_health [--limit N] [--json]` prints the same; run either where the media volume is mounted (the web container). Module: `questions/image_health.py`.

### `POST /api/questions/upload/`
**Auth**: admin. Bulk upload array of question objects.

### `POST /api/questions/import-preview/`
**Auth**: admin. Preview a CSV/JSON/Word import before applying.

### `PATCH /api/questions/bulk-metadata/`
**Auth**: admin. Update metadata for many questions at once.

### `POST /api/questions/bulk-delete/`
**Auth**: admin. Bulk delete.

### `POST /api/questions/extraction/upload/`
**Auth**: admin. Upload a PDF/Word file for question extraction.

### `GET /api/questions/extraction/jobs/`
**Auth**: admin. List extraction jobs.

### `GET /api/questions/extraction/jobs/<job_id>/items/`
**Auth**: admin. Items of a specific extraction job.

### `PATCH /api/questions/extraction/items/<item_id>/`
**Auth**: admin. Update a single extracted item.

### `POST /api/questions/extraction/items/<item_id>/autotag/`
**Auth**: admin. AI auto-tag an item.

### `POST /api/questions/extraction/items/<item_id>/approve/`
**Auth**: admin. Approve item → draft Question.

### `POST /api/questions/extraction/items/<item_id>/reject/`
**Auth**: admin. Reject item.

### `POST /api/questions/extraction/items/<item_id>/publish/`
**Auth**: admin. Publish approved item to question bank.

### `POST /api/questions/extraction/jobs/<job_id>/retry/`
**Auth**: admin. Retry a failed extraction.

### `POST /api/questions/<id>/generate-video/`
**Auth**: admin. Trigger AI video generation for a question.

### `POST /api/questions/<id>/similar/`
**Auth**: optional. Find similar questions via RAG.

### `PATCH /api/questions/<id>/verify/`
**Auth**: admin. Mark question verified.

### `PATCH /api/questions/<id>/unverify/`
**Auth**: admin. Unverify question.

### `PATCH /api/questions/<id>/ai-override/`
**Auth**: admin. Override AI-generated fields (`admin_answer_override`, `admin_explanation_override`, `admin_mnemonic_override`).

### `PATCH /api/questions/<id>/ai-lock/`
**Auth**: admin. Lock fields from AI regeneration (`lock_answer`, `lock_explanation`).

### `POST /api/questions/<id>/force-regenerate/`
**Auth**: admin. Force AI regeneration.

### `GET | POST /api/questions/ai-prompt-versions/`
**Auth**: admin. List / create prompt versions.

### `POST /api/questions/ai-prompt-versions/<version_id>/activate/`
**Auth**: admin. Activate a prompt version.

### `GET /api/questions/<id>/ai-timeline/`
**Auth**: admin. View AI operation history for a question.

### `POST /api/questions/<id>/duplicate/`
**Auth**: admin. Duplicate a question.

### `PATCH /api/questions/<id>/related-pyqs/`
**Auth**: admin. Set related PYQ links.

### `PATCH /api/questions/<id>/concept-id/`
**Auth**: admin. Set stable concept ID for linking.

### `PATCH /api/questions/<id>/reference/`
**Auth**: admin. Update textbook reference.

### `PATCH /api/questions/<id>/format-fix/`
**Auth**: admin. Fix formatting issues.

### `PATCH /api/questions/<id>/archive/`
**Auth**: admin. Archive a question.

### `PATCH /api/questions/<id>/unarchive/`
**Auth**: admin. Unarchive.

### `GET /api/questions/<id>/revisions/`
**Auth**: admin. List revision snapshots.

### `GET /api/questions/<id>/revisions-diff/`
**Auth**: admin. Diff between revisions.

### `POST /api/questions/<id>/undo-last-revision/`
**Auth**: admin. Roll back last revision.

### `POST /api/questions/<id>/resolve-dispute/`
**Auth**: admin. Mark dispute as resolved.

### `POST /api/questions/feedback/`
**Auth**: optional (anonymous reports are throttled by `AnonRateThrottle`). Report a problem with a question.
Request: `{ "question": 35, "category": "wrong_answer", "comment": "..." }` (`category`: `wrong_answer`, `discrepancy`, `out_of_syllabus`, `typo`, `explanation_needed`, `other`).
Response `201`: the report (`QuestionFeedbackSerializer`: `id`, `question`, `question_text`, `user`, `username`, `category`, `comment`, `status: "new"`, ...). A non-staff reporter must name an active question, otherwise `400 {"question": ["Invalid pk \"<id>\" - object does not exist."]}`. The `question_text` in the response is the stem as the question bank shows it to that caller: cut at an answer label or flag on a question whose answer the caller may not see, `""` for an inactive question. Staff get the stored stem.
Listing reports, `feedback/admin-queue/`, `PATCH feedback/<id>/status/` and `PATCH feedback/<id>/resolve/` are admin-only.

---

### Flashcards

| Method | Path | Description |
|---|---|---|
| GET | `/api/questions/flashcards/` | List current user's flashcards; `?due=true` filters to due-only |
| POST | `/api/questions/flashcards/` | `{ "question_id": 35, "ease_factor": 2.5 }` |
| GET | `/api/questions/flashcards/<id>/` | Detail |
| PUT / DELETE | `/api/questions/flashcards/<id>/` | Update / delete |
| POST | `/api/questions/flashcards/<id>/review/` | `{ "quality": 4 }` (integer 0–5, else `400`) → SM-2 update |
| GET | `/api/questions/flashcards/analytics/` | Over all of the user's cards: `{ total_cards, due_today, cards_due_today, reviewed_cards, total_reviews, lapses, retention_rate, avg_ease_factor, avg_interval, interval_distribution }`. `due_today` = due now or never scheduled (`cards_due_today` is the older name); `reviewed_cards` = cards with at least one review; `retention_rate` = 1 − lapses / total_reviews, `null` until the first review. |

---

### Notes

| Method | Path | Description |
|---|---|---|
| GET | `/api/questions/notes/` | List current user's notes; `?question=35` |
| POST | `/api/questions/notes/` | `{ "question_id": 35, "body": "UMN lesions show ↑tone, ↑reflexes, +Babinski" }` |
| GET / PUT / PATCH / DELETE | `/api/questions/notes/<id>/` | Detail (frontend uses PATCH for partial updates) |

### Topic notes (admin) — added 2026-10-31

| Method | Path | Description |
|---|---|---|
| GET / POST | `/api/questions/topic-notes/library/` | Admin CRUD (paginated). `notes/` is the personal-notes endpoint and shadowed the old registration. |
| GET / PATCH / DELETE | `/api/questions/topic-notes/library/<id>/` | Detail |
| POST | `/api/questions/topic-notes/library/<id>/generate/` | AI-compile from same-topic explanations (admin) |
| POST | `/api/questions/topic-notes/` | Create-or-update by subject/topic/exam/title (admin) |
| POST | `/api/questions/topic-notes/<id>/generate/` | AI generation (admin, `ai_heavy` throttle) |

### Practice state & quests — added 2026-10-31

| Method | Path | Description |
|---|---|---|
| GET | `/api/questions/<id>/practice/state/` | `{flag, confidence, time_spent, eliminated, bookmarked}` (auth) — stored in `QuestionPracticeState` |
| POST | `/api/questions/<id>/practice/{flag,confidence,eliminate,time,attempt}/` | Update practice state (auth) |
| GET | `/api/analytics/quests/` | Lists quests; today's daily quests are generated server-side with progress from real activity |
| PATCH | `/api/analytics/quests/<id>/` | `{"is_completed": true}` claims a finished quest once; XP is server-defined. Other fields are read-only. DELETE is admin-only. |

---

### Discussions

| Method | Path | Description |
|---|---|---|
| GET | `/api/questions/discussions/` | Top-level threads; `?question=35` |
| POST | `/api/questions/discussions/` | `{ "question": 35, "text": "...", "parent": null }`; a reply sets `parent` (same question as the parent) |
| GET | `/api/questions/discussions/<id>/replies/` | Replies of a thread (read-only) |
| GET / PATCH / DELETE | `/api/questions/discussions/<id>/` | Authors edit (`text` only) or delete their own posts; admins / staff may delete any post |
| POST | `/api/questions/discussions/<id>/vote/` | `{ "vote_type": "up" }` or `{ "vote_type": "down" }`; the same vote again removes it |
| POST | `/api/questions/discussions/<id>/report/` | `{ "reason": "spam\|abuse\|sexual_violent\|harmful_medical\|other", "details": "..." }` (Google Play's user-generated content policy). 201 `{reported, already_reported: false, hidden}`; a repeat 200 `already_reported: true`; 400 `invalid_reason` / `own_post`; 404 for a post the learner cannot see. Three open reports hide the post from everyone but its author and staff until a moderator hides or keeps it (Django admin > Discussion reports) |
| POST | `/api/questions/discussions/<id>/block/` | Block the post's author: their posts and replies disappear for the blocker (201; 400 `own_post`) |
| GET | `/api/questions/blocked-users/` | The learners this learner blocked: `[{blocked, handle, created_at}]` (not paginated; Settings) |
| DELETE | `/api/questions/blocked-users/<user_id>/` | Unblock (204; 404 if not blocked) |

Every discussion row carries `is_own` (the viewer's post: no Report / Block on it). Hidden posts and blocked
learners' posts are left out of every list, and of `reply_count`.

Threads discuss the answer, so they follow the answer entitlement: on a question whose answer the viewer may not see (a free account outside the free showcase, or any scholarship question) the viewer sees only their own posts. Admins, staff and premium users see everything.

Each post's `username` is the author's handle, or `null` when the username shows the author's email address (`crack_cms.public_names.public_handle`).

---

### Chat Assistant (Question Bank)

| Method | Path | Description |
|---|---|---|
| POST | `/api/questions/chat/` | `{ "message": "Explain UMN vs LMN", "question_id": 35 }` → token-metered AI response. A `message` over 4,000 characters (the AI Tutor's `MAX_AI_INPUT_CHARS`) is `400 {"error": "Message is too long (max 4000 characters)."}`, checked before anything is charged. |

---

## Test endpoints — `/api/tests/`

All endpoints need an authenticated user. Creating, editing and publishing library tests (`POST /api/tests/`, `PUT/PATCH/DELETE /api/tests/<id>/`, `create-manual/`, `set-questions/`, `publish/`, `unpublish/`, `duplicate/`, `safe-update/`) is admin-only (`IsControlTowerAdmin`). Students see the published official library plus the tests they generated themselves.

**Free-plan rules** (`tests_engine/entitlement.py`). A student without full access (not premium, staff or admin) may start or submit only a test of at most 20 questions (`FREE_TEST_MAX_QUESTIONS`), all of them free-showcase, non-scholarship questions. Anything else is:
```json
{ "code": "upgrade_required", "feature": "Mock Tests", "message": "..." }
```
with status `402`. Scoring a question is a right / wrong signal (and a test can be retaken), so a student is never scored on a question whose answer they may not see. `TestSerializer.is_free_for_current_user` applies the same rule for the UI badge.

### `GET /api/tests/`
Paginated tests (`TestSerializer`): filters `?test_type=&subject=&topic=&exam_type=&is_published=`; `?scope=library` (official library only) or `?scope=mine` (the viewer's generated tests).

Subject names follow the question bank's display rule (the loader's `Imported` bucket reads `Expert Curated`). In `title` (list, detail, the `test` of `/start/`) and in an attempt's `test_title`, a title part equal to that bucket's name is shown as `Expert Curated` (`Imported — 20 Questions` → `Expert Curated — 20 Questions`); stored titles are unchanged.

### `GET /api/tests/<id>/`
Test detail with its questions. For non-admins the questions omit `textbook_references`, `reference_text`, `concept_tags` and `concept_id`, and (without full access) the explanation figures of questions outside the free set.

### `POST /api/tests/generate/`
Request: `{ "test_type": "mixed", "num_questions": 20, "exam_type": "cms", "subject_id": null, "topic_id": null, "year": null }`.
`test_type` ∈ `subject`, `topic`, `mixed`, `paper1`, `paper2`, `daily`, `pyq_year`, `weak`, `adaptive`, `full_mock` (default `mixed`); `num_questions` 1–500; `daily` is always 20 questions, `paper1` / `paper2` are always a full 120-question paper with the 120-minute CMS limit. Questions come from one exam (`exam`, a key or label, or `exam_type`; default `cms`): FMGE and MBBS practise from the NEET PG bank, and USMLE has none (`400`). Response `201`: the new test (`TestSerializer`), private to its creator (`is_published=false`).

**Full mock** (2026-11-29): `{ "test_type": "full_mock", "exam": "neet_pg", "part": 1 }` builds a mock in the exam's
official pattern (`questions/exam_catalog.py` `EXAMS[exam].mock`): NEET PG 180 questions in 210 minutes, −0.25
(PIB, 1 Aug 2026); INI-CET 200 in 180, −⅓; FMGE 150 in 150 per part, no negative marking, from the NEET PG bank;
UPSC CMS 120 in 120 per paper, −⅓ (`part` 1 or 2 uses the paper's subjects; no part means both papers). Only
scorable questions are drawn (active, a valid A–D key, not dropped). `part` is optional, from 1 to the pattern's
parts (`400` otherwise). The response adds `short_of_pattern` (the bank had fewer questions than the pattern: every
available question, minutes in proportion, `num_questions` is the count), `part` and `pattern` (as
`mock-patterns/`). MBBS and USMLE have no mock: `400 {"error": …, "code": "no_mock"}`. A mock is more than 20
questions, so a free plan gets `402` at `/start/` (the web app offers the upgrade before generating one).
For a free plan the questions are drawn from the free showcase; a selection with questions but no free ones is `402 upgrade_required`. Paper mocks keep the real paper (minus scholarship questions) and stay premium: `/start/` answers `402`.

### `POST /api/tests/generate-adaptive/`
Request: `{ "num_questions": 30, "exam_type": "cms" }` (1–200). Targets the ten lowest-accuracy topic / subject rows with at least three answers, then fills up from the exam. Free plans get free questions only (`402` when the exam has questions but no free ones, `400` when it has none). Response `201`: the new test.

### `POST /api/tests/pyq-simulation/`
Request: `{ "exam_type": "cms", "year": 2024, "paper": 1 }` (`paper` optional, 1 or 2; `exam` also works). Builds the real paper of that exam and year with its time limit and negative marking; `404` when the year has no questions. The time follows the exam: CMS 120 minutes per paper; NEET PG 210 minutes for 200 questions up to 2025 and for 180 from 2026; INI-CET 180 for 200 (rounded up, at least 10 minutes). Only the exam's own questions are used: FMGE and MBBS have no papers of their own (`404`; the web app runs NEET PG papers for them, titled NEET PG). A simulation is the real paper, so it is premium: a free plan gets `402` at `/start/`. Response `201`: the new test.

### `GET /api/tests/mock-patterns/?exam=neet_pg`
The full-mock patterns (2026-11-29), for one exam (a key or label) or, without `exam`, all four that have one:
`[{"exam": "fmge", "name": "FMGE", "label": "FMGE-pattern part (150 questions, 150 minutes)", "questions": 150,
"minutes": 150, "negative_fraction": 0.0, "negative_mark_value": 0.0, "parts": 2, "bank": "neet_pg"}]`. `[]` for MBBS
and USMLE; `400` for an unknown exam. **Auth**: required.

### `POST /api/tests/<id>/start/`
Starts the test, or resumes the user's in-progress attempt of it (same `attempt_id`, start time and question order; two racing starts resume the attempt that won the insert).
Response `200`:
```json
{
  "attempt_id": 99,
  "test": { "...": "TestSerializer" },
  "questions": [ { "...": "QuestionListSerializer row" } ],
  "started_at": "2026-11-01T06:30:00Z",
  "resumed": false,
  "server_time": "2026-11-01T06:30:00Z",
  "time_limit_seconds": 1800,
  "remaining_seconds": 1800,
  "last_completed_attempt_id": 98
}
```
`questions` omit `textbook_references`, `reference_text`, `concept_tags` and `concept_id`. `last_completed_attempt_id` is the user's latest completed attempt of this test (or `null`), so a player whose submit response was lost can still show the stored result. `402 upgrade_required` per the free-plan rules.

### `POST /api/tests/<id>/submit/`
Request:
```json
{
  "attempt_id": 99,
  "answers": [
    { "question_id": 35, "selected_answer": "C", "time_taken_seconds": 42, "confidence_level": 4 },
    { "question_id": 36, "selected_answer": "", "time_taken_seconds": 21 }
  ]
}
```
Only questions of this test are scored, each once; the score counts the whole paper (`correct − incorrect × negative_mark_value` when negative marking is on). A question UPSC dropped from evaluation (`dropped_by_upsc`), or one without a valid A-D key (none, or an import placeholder such as `F`), is not scored: not in the score, not in `total_marks`, no XP, no topic statistics or Mistake Notebook entry; its response keeps the answer with `is_correct: null` (`tests_engine/scoring.py` `not_scored_reason`).
Response `200`: the attempt (`TestAttemptSerializer`: `id, test, test_title, started_at, completed_at, score, total_marks, correct_count, incorrect_count, unanswered_count, time_taken_seconds, is_completed, is_late, accuracy, not_scored_count, original_score, original_total_marks, rescored_at`) plus `xp_earned`. `original_*` / `rescored_at` are set once `rescore_key_changes` re-scored the attempt after an answer-key change (`docs/ANSWER_KEY_AUDIT.md`). `is_late` is true when the submit came later than the time limit + 120 s: the attempt is scored but earns no XP and stays off the leaderboard.
Errors: `400 {error: "Invalid attempt"}`; `400 {code: "already_submitted", attempt_id, result}` for a repeated submit (with the stored result); `402 upgrade_required` per the free-plan rules (the attempt stays open).
A submit also drops the user's cached `/api/analytics/dashboard_v3/` results and those of its sub-endpoints, so they show the attempt at once.

### `GET /api/tests/<id>/review/?attempt_id=99`
Per-question review of a completed attempt: `{ attempt_id, score, total_marks, accuracy, total_time, correct, incorrect, unanswered, is_late, not_scored_count, original_score, original_total_marks, rescored_at, subject_breakdown, questions }`. Each row carries `question_text`, `options`, `correct_answer`, `selected_answer`, `is_correct`, `explanation`, `mnemonic`, `subject`, `concept_explanation`, `textbook_references`, `book_reference`, `chapter`, `page_number`, `concept_tags`, `dropped_by_upsc` (UPSC dropped the question), `no_answer_key` (the question has no valid A-D key), `not_scored` (this attempt's score leaves it out; not counted in `subject_breakdown`), ... and `answer_locked`. A row's `subject` and the `subject_breakdown` keys show the loader bucket as `Expert Curated`.
For a question the user may not see the answer of (`tests_engine.entitlement.lock_answer`), `answer_locked` is `true`, `correct_answer` is `null`, `explanation`, `mnemonic`, `concept_explanation`, `book_reference`, `chapter` and `page_number` are `""`, `textbook_references` is `[]`, and `concept_tags` keeps only non-revealing markers (`high_yield`). Its `question_text` and `options` are cut as on locked question-bank rows (`questions.answer_leak.redact_public_text`): at any answer / explanation label or correctness flag (a tick, `(correct)`, `[wrong]`), together with the reason printed after a flag. The row keeps the student's own `selected_answer` and `is_correct`: `/submit/` re-checks entitlement and never scores a locked question, so such rows only appear in attempts scored before the free-plan rule, or while the user was premium.

### `GET /api/tests/attempts/` and `GET /api/tests/attempts/<id>/`
The user's attempts (`TestAttemptSerializer`, including `is_late`). The detail adds `responses`, each with a slim, entitlement-aware `question_detail` snapshot (`id`, text and options, subject / topic, `year`, `paper`, `difficulty`, `exam_source`, `correct_answer`, `explanation`, `mnemonic`, `concept_explanation`, `textbook_references`, `answer_locked`), locked the same way as `/review/`, stem and options included. `subject_name` follows the display rule.

---

## Analytics endpoints — `/api/analytics/`

| Method | Path | Description |
|---|---|---|
| GET | `/api/analytics/dashboard/` | Aggregate stats: streak, total questions, accuracy |
| GET | `/api/analytics/topic-performance/` | Per-topic mastery; `?topic=5` |
| GET | `/api/analytics/heatmap/` | 365-day daily activity heatmap |
| GET | `/api/analytics/recent-attempts/` | Last 20 attempts |
| GET | `/api/analytics/score-prediction/` | ML/predictive score estimate |
| GET | `/api/analytics/performance-trend/` | Weekly trend line |
| GET | `/api/analytics/weak-topics/` | Topics with accuracy < threshold |
| GET | `/api/analytics/study-time/` | Per-subject study-time breakdown |
| GET | `/api/analytics/streak/` | Current streak + longest |
| GET | `/api/analytics/badges/` | Earned badges + locked badges |
| GET | `/api/analytics/leaderboard/` | Personal envelope `{ kind, period, me, rival, live_board, live_board_enabled, invite }`; `?period=weekly` (default) / `monthly` / `all` |
| GET | `/api/analytics/dashboard_v3/` | Combined dashboard payload (accuracy, average time, weak subjects / topics, trend, revision progress, PYQ coverage; `cache: "hit"` / `"miss"`) |
| GET | `/api/analytics/heatmap/subject/`, `/revision_progress/`, `/pyq_coverage/`, `/average_time/` | The dashboard's sub-results, one per endpoint |

Leaderboard: `rival` is the period's top learner other than the viewer; `live_board` (top 10) is filled only once `LEADERBOARD_LIVE_THRESHOLD` (default 50) learners are ranked. Other learners (`rival`, `live_board` rows) appear only by `username`, which is `null` for a learner whose username shows their email address (an `@`, or its local part); never a real name or a name taken from the email. `me.public_username` (string or `null`) is the name other learners see for the viewer (`null`: listed without a name); `me.username` stays the viewer's own display name (their name, else their username).

`dashboard_v3/`, `heatmap/subject/`, `revision_progress/`, `pyq_coverage/` and `average_time/` are cached per user for 60 s; a dashboard miss also fills the four sub-endpoint entries. `?nocache=1` recomputes only for admin, staff and superuser accounts (everyone else gets the cached result). The PYQ coverage bank totals are cached for all users for 300 s. A question-bank answer or a test submit drops the user's entries. Response shapes are unchanged.

### Mistake Notebook

Filled automatically from wrong answers in the question bank and in completed tests (`questions/mistakes.py`). These are the only Mistake Notebook routes (the `/api/questions/mistake-notebook/*` duplicates were removed).

| Method | Path | Description |
|---|---|---|
| GET | `/api/analytics/mistake-notebook/` | `{ results, count, page, page_size }` (`page_size` up to 100); filters `?review_status=&is_flagged=true&subject=&topic=`; `?due=true` keeps the entries due for review now, oldest first (combines with the other filters) |
| POST | `/api/analytics/mistake-notebook/` | `{ "question": 35, "user_note": "...", "is_flagged": true }`: (re-)adds a question the user really answered wrong (bank or completed test), else `400`; `201` when created |
| PATCH / DELETE | `/api/analytics/mistake-notebook/<id>/` | Update `user_note` / `is_flagged`, or delete the entry |
| POST | `/api/analytics/mistake-notebook/<id>/review/` | Mark reviewed; schedules the next review (1 → 3 → 7 days; `mastered` after 5 reviews) |
| GET | `/api/analytics/mistake-notebook/due/` | Entries due for review now (not `mastered`), oldest first: `{ results, count, page, page_size }` with `?page=&page_size=` (default 20, at most 100); `count` is the whole due set |
| GET | `/api/analytics/mistake-notebook/stats/` | `{ total, by_status, flagged, due_today }` |

On a row with `answer_locked: true` (list, `due/`, `?due=true`, PATCH, `review/`, POST), `correct_answer` and `explanation` are `""`, the stem and options are cut at any answer / explanation label, and the options lose correctness flags (`(correct)`, `[Correct answer]`, `(wrong)`, `(Ans)`, ticks, crosses): the same redaction as a locked `/api/tests/<id>/review/` row.

### Feedback & Contact

| Method | Path | Description |
|---|---|---|
| GET / POST | `/api/analytics/feedback/` | List / submit feedback |
| GET / PATCH / DELETE | `/api/analytics/feedback/<id>/` | Detail |
| POST | `/api/analytics/contact/` | `{ "name", "email", "message" }` |
| GET | `/api/analytics/export/` | JSON dump (Google Sheets import) |
| GET | `/api/analytics/export/csv/` | CSV download |

### Announcements

| Method | Path | Description |
|---|---|---|
| GET | `/api/analytics/announcements/` | List active |
| GET | `/api/analytics/announcements/<id>/` | Detail |

### Admin (`IsControlTowerAdmin`)

| Method | Path | Description |
|---|---|---|
| GET | `/api/analytics/admin-dashboard/` | Cross-user aggregate |
| POST | `/api/analytics/admin/weak-area-control/` | Adjust weak-topic thresholds |
| GET / POST | `/api/analytics/admin/campaigns/` | List (`{count, results}`, newest 200; `?status=`) / create campaigns (announcements). A campaign with a future `scheduled_for` is created `scheduled`, otherwise `draft`. |
| POST | `/api/analytics/admin/campaigns/<id>/send-now/` | Publish in-app now: the dashboard feed and the notification bell. Nothing is emailed or pushed. Sets `delivery_status='sent'`, `sent_at`, `delivery_count` = audience size; a future `scheduled_for` is moved to now. `400 {code: "expired"}` when `expires_at` has passed (set a later expiry first). |

---

## AI endpoints — `/api/ai/`

Token costs (`consume_ai_token`): **1 token** for tutor chat, `rag-answer` and a fresh `high-yield` prediction; **10 tokens** for `mnemonic`, `explain`, `analyze`, `explain-answer`, `explain-question/<id>/`, `study-plan` and `generate-questions`. Admins, staff and plans with unlimited AI are never charged. A short balance is `429 { "error": "insufficient_tokens", "message", "available", "required" }`. Free plans also have a daily AI Tutor cap: `402 { "code": "upgrade_required", "feature": "AI Tutor", "remaining": 0, "cap": N }`.

Failure contract: when no provider answers, the view gives back what it charged (tokens and the free slot), stores nothing, and answers with an extractive offline answer or `503 { "code": "ai_unavailable", "error", "message", "offline", "charged": false }`. With `AI_OFFLINE_MODE=1` no provider is called. An AI explanation of a question-bank question reveals its answer, so those endpoints answer `402 upgrade_required` (`charged: false`) when the caller may not see the answer.

**The exam** (2026-11-29): `tutor/`, `mnemonic/`, `explain/`, `analyze/`, `rag-answer/`, `study-plan/` and `generate-questions/` take an optional `exam` in the body, `high-yield/` in the query string (`?exam=`): a key of `questions/exam_catalog.py` or a label (`neet_pg`, `"NEET PG"`, `neet-pg`). Missing or unknown, it is the signed-in student's `target_exam`, else UPSC CMS. The answer is framed for that exam (`system_prompt_for`); UPSC CMS prompts are unchanged. `explain-answer/` uses it only for a question that is not in the bank: a bank question (and `explain-question/<id>/`) is explained for its own exam, since the explanation is stored and shared. The Ask-AI dock (`POST /api/questions/chat/`) and the per-question AI texts follow the same rule. High-yield caches are per exam (the UPSC CMS keys are unchanged); its offline fallback ranks the exam's bank (USMLE has none: `503`).

### Core AI

| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/api/ai/tutor/` | `{ "query": "...", "session_id": null }` | RAG-enhanced chat tutoring |
| POST | `/api/ai/explain/` | `{ "topic": "...", "depth": "beginner\|intermediate\|advanced" }` | Concept explainer |
| POST | `/api/ai/mnemonic/` | `{ "topic": "cranial nerves" }` | Generate mnemonic |
| POST | `/api/ai/analyze/` | `{ "question_id": 35 }` | Analyze question structure |
| POST | `/api/ai/explain-answer/` | `{ "question_id": 35, "selected_answer": "C" }` | Rich JSON explanation |
| POST | `/api/ai/generate-questions/` | `{ "subject": "...", "topic": "...", "count": 5, "difficulty": "easy\|medium\|hard" }` | AI MCQ generator: 10 tokens per batch (refunded when the AI fails or returns no valid question). `count` is 1–10 for everyone and up to 20 when the caller's AI is unlimited (1-year, legacy and admin-granted plans; admins and staff). A larger `count` from anyone else is `402 { "code": "upgrade_required", "feature": "Generate up to 20 MCQs at once", "message", "max_count": 10, "charged": false }`, answered before any token is consumed. A count below 1 becomes 1; an unlimited caller's count above 20 becomes 20. `200 { "questions", "count", "cost" }` |
| POST | `/api/ai/study-plan/` | `{ "weak_topic_ids": [1,2,3] }` | Personalized plan |
| GET | `/api/ai/high-yield/` | `?exam_track=1` | High-yield topics list |

### RAG

| Method | Path | Description |
|---|---|---|
| POST | `/api/ai/rag-search/` | `{ "query": "DKA management" }` → raw textbook passages. **Admin only.** |
| POST | `/api/ai/rag-answer/` | `{ "query": "..." }` → RAG-grounded answer (1 token) |
| POST | `/api/ai/textbook-reference/` | `{ "question_text": "..." }` → `{ "references": [...] }` (at most 3, each with a short locating excerpt). Free, auth required, throttle `ai_tutor`. The exact stem of a question the caller may not see answers `402 upgrade_required`. |
| GET | `/api/ai/screenshot/<question_id>/` | The cited textbook page: `200 { "screenshot_url": "..." }`; `202 { "status": "rendering" }` while another request renders the page; `402 { "code": "upgrade_required" }` when the caller may not see the answer (`questions.views.user_can_view_answer`; scholarship questions are always locked); `404` when no textbook page is available (a miss is cached for 1 h). Free, auth required, throttle `ai_tutor`. The render is stored in `Question.page_screenshot`, a MEDIA file: production must serve `/media/` (Django routes it only with `DEBUG=True`; see [`ARCHITECTURE.md`](./ARCHITECTURE.md) §7). |

### Knowledge base management

| Method | Path | Description |
|---|---|---|
| POST | `/api/ai/knowledge/upload/` | multipart file upload |
| POST | `/api/ai/knowledge/scan/` | Trigger scan + reindex of `Medura_Train/` |
| GET | `/api/ai/knowledge/stats/` | `{ "chunks": 4972, "sources": 79 }` |

### Status / Test

| Method | Path | Description |
|---|---|---|
| GET | `/api/ai/status/` | `{ "providers": [{"name":"groq","healthy":true},...], "current_index": 3 }` |
| GET | `/api/ai/test/` | Quick smoke test (1 token) |

### Chat history

| Method | Path | Description |
|---|---|---|
| GET / POST | `/api/ai/chat/sessions/` | List / create session |
| GET | `/api/ai/chat/sessions/<id>/` | Detail |
| GET | `/api/ai/chat/sessions/<id>/messages/` | List messages |
| POST | `/api/ai/chat/sessions/<id>/messages/add/` | Add message (token-metered) |

### Feedback

| Method | Path | Description |
|---|---|---|
| POST | `/api/ai/feedback/` | `{ "query", "response_text", "is_helpful": false, "report_reason": "ai_tutor: offensive", "comments" }`: Helpful / Report on an AI answer (Google Play's AI-generated content policy; `components/ai/AiAnswerFeedback.tsx`). Fields are bounded (`report_reason` 255 characters) and a string `"false"` is not helpful. Read in Django admin > AI feedback |

---

## Textbook endpoints — `/api/textbooks/`

| Method | Path | Description |
|---|---|---|
| GET | `/api/textbooks/books/` | List indexed textbooks |
| GET | `/api/textbooks/books/<id>/` | Detail with chapters |
| POST | `/api/textbooks/uploads/` | multipart PDF upload (admin) |

---

## Resource endpoints — `/api/resources/`

| Method | Path | Description |
|---|---|---|
| GET | `/api/resources/catalog/` | Resource catalog |
| GET | `/api/resources/download/<resource_id>/` | Returns signed download URL |
| GET | `/api/resources/exam-guide/` | Returns exam-guide JSON |

---

## Job endpoints — `/api/jobs/`

| Method | Path | Description |
|---|---|---|
| GET | `/api/jobs/` | List jobs; `?category=1&is_active=true&exam_track=cms&search=` |
| GET | `/api/jobs/<id>/` | Job detail |
| POST | `/api/jobs/<id>/bookmark/` | Toggle bookmark (auth required; public listings only) |
| GET | `/api/jobs/categories/` | List categories |
| POST / PATCH / DELETE | `/api/jobs/`, `/api/jobs/<id>/` | Admin: create (a draft), edit, delete |
| POST | `/api/jobs/<id>/verify/` | Admin: `{source_url?, approve?}` records a check against the official notification now (`last_verified_at`, `verified_by`); `approve: true` publishes. `400 {status: [reasons]}` unless the apply link and `source_url` are on an official recruitment site |
| POST | `/api/jobs/<id>/reject/` | Admin: `{note}` takes the listing off the board (`status: rejected`) |

Students (and anonymous visitors) see only listings that are active, `status: approved`, verified within `JOBS_VERIFY_MAX_AGE_DAYS` (45) and not past `expires_at` (`jobs/official_sources.py`); admins see all. A payload carries `source_url`, `status` and `last_verified_at`; `review_note` only for admins. Setting `status: approved` by PATCH is refused the same way unless the listing was verified recently; `last_verified_at` is read-only (only `verify` sets it). Official sites: `.gov.in`, `.nic.in`, `.edu.in`, `.ac.in`, `.res.in`, `aiims.edu`, `cdac.in` and `JOBS_EXTRA_OFFICIAL_DOMAINS`. Nothing is fetched or generated.

---

## Import endpoints (admin only)

### Recall importers — `/api/imports/neetpg/` and `/api/imports/inicet/`

Both mounts expose the same admin-only (`IsControlTowerAdmin`) views; each lists, shows and retries only its own importer's jobs (`QuestionImportJob.summary["importer"]`; jobs without one are NEET PG's).

| Method | Path | Description |
|---|---|---|
| GET | `jobs/` | Recall PDF import jobs, newest first, paginated (`count` / `next` / `results`, 20 per page, `?page_size=` up to 100) |
| POST | `jobs/` | `{ "source_dir": "<folder inside RECALL_IMPORT_ALLOWED_ROOTS>", "force": false }` → `202 { job_id, status, task_id }` (runs on the django-q worker) |
| GET | `jobs/<pk>/` | One job |
| POST | `jobs/<pk>/retry/` | Re-queue a `failed` / `completed` job (`400` otherwise) |
| GET | `reports/<run_id>/` | `{ run_id, reports: { "IMPORT_REPORT.md": "...", ... } }` |

### Ingestion platform — `/api/ingestion/`

Admin-only. Jobs: `jobs/` (newest 200, filters `?status=&batch_run=&parent_exam=&material_sha16=`), `jobs/<id>/`, `jobs/<id>/{retry,cancel,checkpoints,logs,stages,staged-questions}/`; materials: `materials/`, `materials/upload/` (PDF only, checked by its bytes), `materials/<sha16>/`; batches: `batches/`, `batches/<id>/`.

| Method | Path | Description |
|---|---|---|
| GET | `/api/ingestion/jobs/counts/` | Jobs per status over every job: `{ "counts": { "queued", "processing", "completed", "failed", "cancelled", "crashed" }, "total" }` |

Job rows carry `exam` (the job's exam, or its material's exam hint), `exam_label` (display name) and `material_filename`. Batch `status`, `total_jobs`, `completed_jobs` and `failed_jobs` are computed from the batch's jobs, not read from stored counters. Stale-job recovery: [`BATCH_SYSTEM.md`](./BATCH_SYSTEM.md#ingestion-platform-jobs).

### Answer-key review queue — `/api/key-audit/`

Admin only (`IsControlTowerAdmin`, throttle scope `review_queue`). Full rules: [`ANSWER_KEY_AUDIT.md`](./ANSWER_KEY_AUDIT.md#4-review-queue).

| Method | Path | Description |
|---|---|---|
| GET | `/api/key-audit/queue/` | Audits by priority (paginated, `page_size` <= 100); filters `status` (comma list), `reason`, `exam`, `year`, `suggested_from`, `has_suggestion`, `unclaimed`, `q`, `include_inactive` |
| GET | `/api/key-audit/queue/summary/` | Counts by status, reason, open signal and suggestion source |
| GET | `/api/key-audit/queue/<question_id>/` | One audit: question, signals, printed source keys, reviews, decisions, key history, claim |
| POST / DELETE | `/api/key-audit/queue/<question_id>/claim/` | Claim for 15 minutes (`409 {code: "claimed"}`) / release |
| POST | `/api/key-audit/queue/<question_id>/resolve/` | Record a decision; `409 {code: "claimed" \| "key_changed"}`, `400` for invalid evidence or non-explanation fields |
| POST | `/api/key-audit/queue/accept-source-keys/` | Accept the confident printed key for up to 25 ticked questions (per-item results) |

### Admin Import Center — `/api/admin/import/`

Staff-only material importer (upload, batches, review queue, publish). See [`IMPORT_API.md`](./IMPORT_API.md).

(`/api/video/` no longer exists: video generation is `POST /api/questions/<id>/generate-video/` plus `video_engine.tasks`.)

---

## Content and medical-accuracy endpoints (2026-11)

Answer keys change only through `POST /api/questions/<id>/change-key/` (`questions.editorial.change_answer_key`:
immutable `AnswerKeyChange` with the old key, who, why and the evidence). The question `PATCH` / `PUT`
refuses a different `correct_answer` (`400`, pointing to change-key); resolve-dispute, the explanation
generator's `update_correct_answer` and undo-to-revision go through `change_answer_key` (sources
`resolve_dispute`, `generate_explanation`, `undo_revision`). After a key change the explanation written for the
old key is not shown to students: detail / reveal / review payloads carry `explanation: ''` and
`explanation_notice` instead (admins still see the text).

**Question editor** (admin role, `IsControlTowerAdmin`; `docs/ANSWER_KEY_AUDIT.md` for the statuses):

| Method | Path | |
|---|---|---|
| POST | `/api/questions/<id>/change-key/` | `{new_key, reason (>= 10), evidence[], expected_key?, explanation_fields?}`; `409 key_changed` for a stale form |
| POST | `/api/questions/<id>/explain-option/` | evidence-first suggestion for one option: `ok` / `conflict` / `insufficient_evidence` / `image_context_missing` / `failed` (throttle `admin_explain`) |
| POST | `/api/questions/<id>/save-explanation/` | explanation / concept explanation / mnemonic for the current key (`409` for another key) |
| POST | `/api/questions/<id>/verify-key/` | `{action: verify | unverify, reason?}`: a decision without evidence ("likely correct") |
| POST | `/api/questions/<id>/review-explanation/` | mark the saved explanation reviewed |
| GET | `/api/questions/<id>/key-history/`, `/api/questions/<id>/provenance/` | key changes; explanation status / origin, audit status and signals, verification |

**Students**: `GET /api/evidence/questions/<id>/citations/` — accepted textbook citations (title, edition, page
label, snippet <= 240 chars, never a page); `200 {citations: [], locked: true}` for a viewer who may not see the
answer (it used to answer `402`); throttle `evidence_student` 300/hour.

**Topic notes**: `GET /api/questions/topic-notes/published/` (filters `exam` (also returns cross-exam notes),
`subject`, `topic`, `q` on title, `id`; filtered per viewer), `GET .../published/facets/`,
`GET .../published/<id>/`, `GET /api/questions/topic-notes/build/` (builder status, admin),
`POST /api/questions/topic-notes/build/` (build from PYQs, admin; `preview` supported),
`GET .../library/<id>/sources/` (admin).

**Tests**: during a test the exam payload has no answer media (explanation figures, explanation video, page
screenshot, book / chapter / page); `GET /api/tests/<id>/review/` rows carry `stem_images`,
`explanation_images` (signed URLs), `video_*` for viewers who may see the answer, and `explanation_notice`.

**AI**: `GET /api/ai/related-figures/?q=<text>` (signed-in) — up to four stem figures from past questions on the
topic (free users: questions they may open), no AI call, throttle `ai_figures`.

**Newsletter** (`blog_engine/newsletter.py`, 2026-11-14; public, throttle scope `newsletter`, per IP):
`POST /api/blog/newsletter/subscribe/` `{email, topics?: ['cms'|'jobs'|'articles'], source?, website?}` answers
`200 {detail}` with the same message for a new, pending or confirmed address (`400` only for an invalid address; a
filled `website` honeypot stores nothing) and e-mails a confirmation link (at most once per 10 minutes while pending);
`POST /api/blog/newsletter/confirm/` and `POST /api/blog/newsletter/unsubscribe/` take `{token}` (`404` for an unknown
token; a confirmation after unsubscribing is void). The e-mailed links open `/newsletter/confirm?token=…` and
`/newsletter/unsubscribe?token=…`, which call these on a click.

**Blog editorial workflow** (`blog_engine/editorial.py`, `editorial_views.py`, 2026-11-14):
* Posts carry `editorial_status` (Researching, Draft, Source verified, Awaiting medical review, Medically reviewed,
  Editorial approved, Published, Needs update, Archived; always in step with `is_published`: a live post is
  Published or Needs update), `article_type` (20 formats, `editorial_options.py`), `ai_assisted`, and read-only
  `medical_review` (`{slug, name, qualifications, specialty, registration, profile_url, reviewed_on}` or null) and
  `medical_review_state` (`none` / `current` / `out_of_date` / `hidden`). A PATCH of `editorial_status` follows
  `check_status_change` (400 under `editorial_status`: Medically reviewed needs a recorded review; a live post is
  unpublished before a pre-publication status). A `revision_log` line may have `kind` `correction` or `review`; a
  `review` line is written only by the review action (a typed one is refused).
* `POST /api/blog/posts/<id>/medical-review/` (blog admin) `{reviewer: <MedicalReviewer id>, reviewed_on: 'YYYY-MM-DD',
  confirm: true}` records a doctor's review of the post's current text (400: reviewer not verified / consenting /
  active, a future date, no confirm); `DELETE` removes it. The review is shown only while the post still has the
  reviewed title, body, FAQs and references.
* `GET /api/blog/reviewers/` (`/<slug>/`): public = verified, consenting, active reviewers with the posts they
  currently review; blog admins see every reviewer (never `verification_notes`).
* Proposed revisions (blog admin): `GET /api/blog/revisions/` (`?status=proposed|applied|rejected|superseded|reverted`,
  `?post=<id>`, `?search=`), `GET /api/blog/revisions/<id>/` (with `content`, `current`, `previous_content`,
  `sources_checked`), `GET /api/blog/revisions/counts/`, `POST .../<id>/apply/ | reject/ | revert/` `{note?}` (409 for
  a revision not in the right state, or a revert after a later edit). Apply copies title, description, excerpt,
  body, FAQs and references into the post, keeps the previous text, sets `ai_assisted` for an AI-assisted revision and
  adds `note` (or a default) to the public revision history. `manage.py import_blog_revisions --apply` (release.sh)
  loads `seed_data/revisions/<slug>.json` as proposals, once per post and text.
* Reader feedback: public `POST /api/blog/feedback/` `{slug, helpful: bool, reason?: inaccurate|outdated|unclear|missing|other,
  comment? (≤1000), website (honeypot)}` → `201` (anonymous: no account, IP or e-mail stored; throttle scope
  `blog_feedback`, default 30/hour; 404 for a draft or unknown slug). Blog admins: `GET /api/blog/feedback-reports/`
  (`?helpful=`, `?resolved=`), `GET .../summary/` (yes / no / open per post), `POST .../<id>/resolve/`.
  `GET /api/blog/posts/facets/` adds `editorial_statuses`, `article_types`, `proposed_revisions`, `medically_reviewed`
  and `feedback`.

**Blog** (`blog_engine`): public `GET /api/blog/posts/catalog/` (every published post with a body, unpaginated;
what the public pages read), `GET /api/blog/posts/`, `GET /api/blog/posts/by-slug/<slug>/` (published only for
non-admins; throttle `blog_read`). Admin role or staff: create / update / delete,
`POST /api/blog/posts/<id>/toggle-publish/`, `GET /api/blog/posts/facets/` (`total`, `published`, `drafts`, `thin`,
`thin_words`, `categories`). Writes are validated (slug format and reserved slugs, ISO dates, links internal or
http(s) only, structured FAQs / TOC / references); publishing an empty body answers `400`.
`word_count` and `reading_time` in every response are **read-only and computed from the body**
(`BlogPost.body_word_count`, `blog_engine/text_stats.py`: "N min" at 200 words a minute, at least 1); values sent for
them are ignored. List rows carry `is_thin` (under 400 words); the list takes `?thin=true|false` and
`?ordering=body_word_count` / `-body_word_count`.

**Blog images**: `POST /api/blog/images/` (admin role or staff; multipart `file`) → `201 {src, width, height, bytes,
mime}`, `src` = `/api/blog/images/<yyyy>/<mm>/<sha256-32>.<png|jpg|gif|webp>` (a path on the API origin, stored in the
post body). Only PNG / JPEG / GIF / WebP typed from the content (magic bytes + Pillow verification; never the name or
Content-Type), at most 5 MB (`BLOG_IMAGE_MAX_BYTES`) and 8,000 px a side / 40 MP; anything else answers `400
{file: [...]}`. Files are stored under `MEDIA_ROOT/blog/` (Railway: `/data/media` on the volume), once per content
hash. `GET /api/blog/images/<name>` (public, throttle `blog_read`) serves only stored raster files, with
`X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`,
`Cache-Control: public, max-age=31536000, immutable`; any other name is `404`.

**Blog revalidation (Next.js, frontend origin)**: `POST /api/blog-revalidate` `{slugs: [...]}` with the admin's
`Authorization: Bearer` token (and `X-Session-ID`). The route asks `GET /api/auth/profile/` with that token; only
`role === 'admin'` or `is_admin` passes (`401` expired session, `403` not an admin). It then calls
`revalidateTag('blog', { expire: 0 })` and `revalidatePath` for `/blog` and each slug. Frontend env: `BLOG_API_URL`
(server-side base, optional), `BLOG_SOURCE=static` (skip the API).

---

## Health endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/health/` | `{ "status": "ok" }` |
| GET | `/api/live/` | Liveness, no DB call: `{ "status": "live" }` |
| GET | `/api/ready/` | Readiness: `SELECT 1`, `503 {"status": "not-ready"}` when the database is unreachable |
| GET | `/api/health/client-ip/` | **Admin only** (`IsControlTowerAdmin`). Echoes the caller's own `REMOTE_ADDR`, the client-IP headers that reached Django (`X-Forwarded-For`, `X-Real-IP`, `DO-Connecting-IP`, `CF-Connecting-IP`, `True-Client-IP`, `Forwarded`), the configured `num_proxies` / `trusted_client_ip_header` / `trusted_client_ip_header_from` (and whether `trusted_client_ip_secret_set`), the `peer` (the hop the platform proxy appended, `X-Forwarded-For` read `NUM_PROXIES` from the right, else `REMOTE_ADDR`), whether the edge header was read for this request (`edge_header_honoured`: only from the edge's addresses, Cloudflare's published ranges by default for `CF-Connecting-IP`), and the address the question-bank limiter and django-axes (`rate_limit_client_ip`), DRF's throttles (`drf_throttle_ident`) and the sign-in throttles (`sign_in_throttle_ident`) derive (`crack_cms/client_ip.py`). Use it to set `NUM_PROXIES` / `TRUSTED_CLIENT_IP_HEADER`, and call it on the platform hostname with forged headers to check they are ignored; nothing is stored. |
| GET | `/api/` | API root index |
| GET | `/sentry-debug/` | Triggers a test exception (gated to dev only) |

---

## Authentication Examples

### Supabase (the only production sign-in)

Frontend `api.ts` interceptor automatically attaches `Authorization: Bearer <supabase_access_token>`. The backend verifies it with Supabase (`GET /auth/v1/user`) and resolves the local user by `CustomUser.supabase_uid`.

```bash
curl https://crackcms-vsthc.ondigitalocean.app/api/auth/profile/ \
  -H "Authorization: Bearer <supabase_access_token>" \
  -H "X-Session-ID: dev_a1b2c3d4_1719900000"
```

### Django JWT (local development only)

`POST /api/auth/login/` is disabled (`410`). Django-issued JWTs exist only for the dev-only local auth (`LOCAL_DEV_AUTH`, `DEBUG=True`): `/api/auth/local/login/`, `/local/register/`, `/local/refresh/`.

### X-Session-ID

`api.ts` generates and sends a per-browser fingerprint:

```bash
curl https://crackcms-vsthc.ondigitalocean.app/api/questions/ \
  -H "Authorization: Bearer <token>" \
  -H "X-Session-ID: dev_a1b2c3d4_1719900000"
```

---

## Error Code Reference

| Code | Status | When |
|---|---|---|
| `account_blocked` | 401 | The account is blocked (`is_active=False`). `api.ts` signs out and shows the reason on `/login`. |
| `email_not_confirmed` | 401 | The Supabase identity has not confirmed its email. Signs out. |
| `email_required` | 401 | A Supabase identity without an email (phone-only / anonymous). Signs out. |
| `account_link_required` | 401 | The email belongs to an admin/staff row (or a row linked to another identity) that this Supabase identity may not link to automatically; an operator links it with `manage.py link_supabase_identity`. The frontend signs out with "This account must be verified by an administrator". |
| `device_inactive` | 401 | This device's Supabase session was logged out (Settings or admin) or replaced by a newer sign-in on that browser; refused whatever `X-Session-ID` is sent. `api.ts` retries a request sent with an older session's token once with the current token; otherwise it drops the device id and signs out. |
| `device_limit_reached` | 401 | A new device beyond the plan's cap (2 free / 4 subscribed). `api.ts` keeps the session and opens `/settings?deviceLimit=1` (not while on `/settings` or `/subscription`). |
| `upgrade_required` | 402 | Paywall; carries `feature` (`PYQ answers`, `Mock Tests`, `AI Tutor`, `Generate up to 20 MCQs at once`, ...) and `message`. Opens the upgrade modal (for the 20-MCQ batch it names the 1-year plan). The generator's answer also carries `max_count: 10` and `charged: false`. |
| `insufficient_tokens` | 429 | AI token balance below the action's cost (in `error`, with `available` / `required`). |
| `auth_verification_busy` | 429 | The access token could not be checked with Supabase right now (verification capacity or the per-IP budget, [`AUTHENTICATION.md`](./AUTHENTICATION.md) §12); `Retry-After: 1`. `api.ts` retries once. |
| `already_subscribed` | 409 | Scholarship start / verify by a caller with an active plan (staff excepted). |
| `ai_unavailable` | 503 | No AI provider answered and no offline answer exists; nothing was charged. |
| `already_submitted` | 400 | A test attempt was submitted again; the body carries the stored `result`. |
| `scholarship_not_started` / `scholarship_expired` | 400 | Scholarship verify without a valid, current challenge token. |
| `confirmation_required` | 400 | A platform-wide admin system action (`scope=all`) without `confirm: "RESET ALL"`. |
| `expired` | 400 | Campaign send-now after its `expires_at`. |
| `backup_not_configured` | 503 | Admin backup / restore without `CORE_DATA_BACKUP_PATH` in production. |
| `payments_unavailable` | 503 | `POST /api/auth/tokens/purchase/` (not wired to a gateway). |
| `endpoint_gone` | 410 | Disabled legacy endpoints (local login, password reset). |

`session_invalid` (the old single-session code) is no longer emitted; `api.ts` still treats it as session-ending for older backends.

See [`AUTHENTICATION.md`](./AUTHENTICATION.md) for the auth flow; [`ADMIN_SYSTEM.md`](./ADMIN_SYSTEM.md) for admin-only endpoints.

## Library (`/api/library/`, 2026-11-29)

Public: `home/`, `resources/` (search and filters), `facets/`, `resources/<id>/`, `resources/<id>/view/`,
`resources/<id>/file/` (hostable records only), `sitemap/`. Login: bookmarks, reading progress, notes, `me/`,
collections, `resources/<id>/summary/` (1 AI token the first time, refunded on failure). Admin: `admin/stats/`,
`admin/runs/` (+ detail, retry), `admin/import-url/`, `admin/resources/` (+ `bulk/`), `admin/sources/<id>/`.
Parameters, responses and rules: [LIBRARY.md](./LIBRARY.md#api-apilibrary).
