# Publishing CrackCMS on Google Play: the owner's step-by-step guide

Written 2026-11-29 from Google's own policy and help pages (sources, quotes and dates:
[`play_policy_research.md`](play_policy_research.md)). Google renames Play Console menus now and then: if a menu below
looks different, open the **Dashboard**; its setup checklist links every task by name.

**What the app is.** A Trusted Web Activity (TWA): a small Android app that opens `https://www.cracklabs.app` full
screen in Chrome, with no browser bar (`android/README.md`). There is no second codebase and no extra hosting cost:
every website change appears in the app at once. A new app file is needed only to change the app's name, icon,
start page or Android target version.

**Already built into the website for the app** (nothing to do; listed so you can answer Google's questions):

| Google Play rule | What the site does in the app |
|---|---|
| Payments: no purchase outside Google Play billing | Opened from the app (`/dashboard?app=android`), the site sells nothing: no plans, prices, coupons, token packs or checkout (`frontend/src/lib/playApp.ts`). Members keep everything they bought on the website. |
| Ads must be declared | No ads load in the app, so you answer **No ads**. |
| Account deletion in the app and on the web | Settings > Delete account, and https://www.cracklabs.app/account-deletion (works without signing in). |
| AI content must be reportable | **Report** under every AI tutor answer and every generated question set. Reports: Django admin > *AI feedback*. |
| User posts: report and block | **Report** and **Block** on every discussion post; Settings > *Blocked learners*. Reports: Django admin > *Discussion reports* (3 reports hide a post until you decide). |
| Not pretending to be a government body | The footer says CrackCMS is independent of UPSC, NBEMS, AIIMS, NMC, ICMR and any government body, and links the official sites. |
| Google sign-in | A TWA runs in Chrome, which Google allows for sign-in (it blocks WebViews). |

---

## Step 0. Two checks before you start (do these first)

### 0.1 Ask Google whether a medical-education app needs an organization account

Google's *Play Console requirements* say that "Health apps, such as Medical apps" must be published from an
**organization** account (which needs a D-U-N-S number for a registered business). Google counts "medical reference"
apps as medical apps, and the Health apps declaration has a category, **Medical Reference and Education**, that fits
an exam-preparation app for doctors and nurses. No Google page says whether exam preparation falls under the
organization rule. Your account is probably a **personal** account, so ask before you build anything:

1. Play Console > the **?** (Help) icon at the top right > **Contact support** (or *Contact us*).
2. Choose the topic closest to *Account / developer verification* and paste:

   > I have a personal developer account. My app, CrackCMS: Medical Exam Prep, is an exam-preparation app for
   > medical and nursing students in India (practice questions, mock tests and an AI study tutor). It gives no
   > diagnosis or treatment advice to patients and is not a medical device. In the Health apps declaration I plan to
   > select "Medical Reference and Education". Can I publish it from a personal account, or do I need an
   > organization account?

3. **If Google says a personal account is fine:** continue with this guide.
   **If Google says you need an organization account:** you need a registered business (for example a
   proprietorship or company) and a free D-U-N-S number from Dun & Bradstreet; then create or convert the account as
   Google tells you. Good news in that case: organization accounts do **not** need the 14-day closed test (Step 8).

### 0.2 Deploy this branch first

The two pages Google checks are only in this branch. Push it, open the pull request, merge it and let Railway
deploy (see the final report for the push command). Then open these in any browser:

| Check | Expected |
|---|---|
| https://www.cracklabs.app/account-deletion | The "Delete your CrackCMS account" page, without signing in. |
| https://www.cracklabs.app/.well-known/assetlinks.json | `[]` (an empty list is right until Step 5). |
| https://www.cracklabs.app/manifest.json | `"name": "CrackCMS: Medical Exam Prep"`. |
| https://www.cracklabs.app/privacy-policy | Section 8 mentions *Settings → Delete account*. |

---

## Step 1. Finish the developer account (one time)

In Play Console, the Home page lists what is missing. For a personal account in India:

1. **Identity**: one government ID: passport, driving licence, Voter ID or PAN card (Aadhaar is not accepted).
2. **Address proof** issued in the **last 90 days** (utility bill, bank or credit-card statement, or a photo ID with
   the address). The name and address must match your Google payments profile **exactly**.
3. **Email**: enter the 6-digit code (Manage account > Account details). **Phone**: SMS or voice code.
4. **Device verification**: Home > *Verify that you have access to an Android mobile device* > View details >
   scan the QR code with the **Play Console app** on a non-rooted phone with Android 10 or later > Verify.
5. **Developer email shown on Google Play**: use `crackwith.ai@gmail.com` (the address the website lists). Google
   also shows your legal name and country publicly. (Your full address is shown only if you sell through Google
   Play billing, which this app does not.)

## Step 2. Create the app

Play Console > **Home** > **Create app**:

| Field | Write / choose |
|---|---|
| App name | `CrackCMS: Medical Exam Prep` |
| Default language | English (India) – en-IN |
| App or game | App |
| Free or paid | **Free** (a free app can never become paid; membership stays on the website) |
| Declarations | Tick *Developer Program Policies* and *US export laws* |

Then **Create app**.

## Step 3. Build the app file (.aab) with PWABuilder (no coding)

1. Open https://www.pwabuilder.com, type `https://www.cracklabs.app`, press **Start**.
2. When the report card appears, choose **Package for stores** > **Android** > **Generate package**
   (labels can differ a little).
3. Fill the Android options exactly like this:

| PWABuilder option | Value |
|---|---|
| Package ID | `app.cracklabs.twa` (**permanent**: it can never change after the first upload) |
| App name | `CrackCMS: Medical Exam Prep` |
| Short name (under the icon) | `CrackCMS` |
| Host | `www.cracklabs.app` (with **www**: the bare domain redirects, and Google needs no redirect) |
| Start URL | `/dashboard?app=android` (this is how the site knows it is inside the app) |
| App version | `1.0.0` |
| App version code | `1` (add 1 for every new upload: 2, 3, ...) |
| Theme color / Nav color | `#0ea5e9` |
| Background color | `#ffffff` |
| Display mode | Standalone |
| Notification delegation | Off |
| Location delegation | Off |
| Google Play billing | Off |
| Signing key | **New**: your name, organization `CrackLabs AI`, country IN, and a strong password you write down |
| Fallback behavior | **Custom Tabs** (never *Web View*: Google blocks Google sign-in in WebViews) |
| ChromeOS only | Off |
| Include source code | On (handy for later updates) |

4. **Download** the zip. Inside: `app-release-bundle.aab` (the file you upload), `assetlinks.json`,
   `signing.keystore` and `signing-key-info.txt`.
5. **Keep `signing.keystore` and `signing-key-info.txt` safe** (a private cloud folder *and* an offline copy). Every
   future update must be signed with this key. If it is ever lost, Play support can reset the upload key, but it
   takes days.

(Prefer the command line? `android/README.md` has the same build with Bubblewrap.)

## Step 4. Upload the first build to Internal testing

Internal testing lets you install the app on your own phone in minutes, before any review.

1. Play Console > your app > **Test and release** > **Testing** > **Internal testing** > **Create new release**.
2. If asked, accept **Play App Signing** (Google keeps the final signing key; you keep the upload key from Step 3).
3. Upload `app-release-bundle.aab`. Release name: `1.0.0 (1)`. Release notes:
   `First test build of the CrackCMS Android app.`
4. **Save** > **Review release** > **Start rollout to Internal testing**.
5. **Testers** tab: create an email list with your own Gmail address; copy the **opt-in link**, open it on your
   phone, accept, and install the app from Google Play.

Right now the app opens with a browser bar at the top. Step 5 removes it.

## Step 5. Connect the app to the website (removes the browser bar)

1. Play Console > **Protected with Play** > **Play Store protection** > **Manage Play app signing** (older consoles:
   *Test and release > App integrity > App signing*).
2. Copy the **SHA-256 certificate fingerprint** of every **app signing key** shown (new apps can show up to three),
   and the SHA-256 of the **upload key**. Each looks like `14:6D:E9:...:E5` (32 pairs).
3. Railway > your **frontend** (Next.js) service > **Variables** > add:

| Variable | Value |
|---|---|
| `ANDROID_APP_PACKAGE` | `app.cracklabs.twa` |
| `ANDROID_APP_SHA256_FINGERPRINTS` | all the fingerprints, separated by commas |

4. Let Railway redeploy, then open https://www.cracklabs.app/.well-known/assetlinks.json: it must show your package
   name and the fingerprints.
5. On the phone: uninstall the app, install it again from the testing link, open it. **No browser bar** = done.
   Still a bar? A fingerprint or the package name does not match, or the page still shows `[]`.
6. Test on the phone: sign in with Google **and** with email + password, open questions, a mock test, the AI tutor,
   Settings > Delete account (cancel before confirming), and the plans page (it must say plans are not sold in the
   app).

## Step 6. Store listing

Play Console > **Grow users** > **Store presence** > **Main store listing**. Copy the texts from
[`store_listing.md`](store_listing.md):

| Field | What to enter |
|---|---|
| App name | `CrackCMS: Medical Exam Prep` (27 of 30 characters) |
| Short description | from `store_listing.md` (under 80 characters) |
| Full description | from `store_listing.md` (under 4,000 characters) |
| App icon | `docs/mobile/assets/icon-512.png` (512 × 512, 32-bit PNG) |
| Feature graphic | `docs/mobile/assets/feature-graphic-1024x500.png` (1024 × 500, no transparency) |
| Phone screenshots | 4 to 8 screenshots from your phone (see below) |
| Tablet screenshots | skip |
| Video | skip |

**Screenshots.** On the phone, open the app (signed in to an account with a plan) and press *power + volume down*
on: 1) the dashboard, 2) a question with its explanation, 3) a mock test running, 4) the AI tutor answering,
5) analytics, 6) flashcards. Use real screens only, with no prices, no "best/#1" text and no other person's data.
Phone screenshots are already within Google's size rules (PNG or JPEG, up to 8 MB, sides 320 to 3,840 px).

**Store settings** (Store presence > *Store settings*):

| Field | Value |
|---|---|
| App category | **Education** ("Exam preparations, study-aids...") |
| Tags | the closest exam / education tags offered |
| Email address | `crackwith.ai@gmail.com` |
| Website | `https://www.cracklabs.app` |
| Phone | optional; leave empty |

## Step 7. App content (the declarations)

Play Console > **Monitor and improve** > **Policy and programs** > **App content**. Answer each card:

### 7.1 Privacy policy
`https://www.cracklabs.app/privacy-policy`

### 7.2 App access (reviewer sign-in)
Google's reviewers must get past sign-in and the paywall.

1. On the **website** (not the app), sign up a new account with **email and password**, for example
   `crackcms.playreview@gmail.com` (create that Gmail first), with a long password that is easy to type and has no
   look-alike characters. Confirm the email.
2. Admin panel > **Users** > that user > give it the **1 year** plan (the admin subscription grant; no payment).
3. Railway > **backend** service > Variables: `DEVICE_LIMIT_EXEMPT_EMAILS` = the reviewer email (reviewers use
   many phones; this lifts the 2/4-device limit for that account only). Redeploy.
4. Never change this password, and do not sign in to it yourself with wrong passwords (5 wrong tries lock it for
   30 minutes).
5. In **App access**: choose *All or some functionality is restricted* > **Add new instructions**:
   - Name: `Reviewer account`
   - Username: the reviewer email · Password: the password
   - Any other instructions:
     `Open the app and tap Log in, then sign in with this email and password (do not use "Sign in with Google"). No
     one-time code is needed. The account has an active membership, so every feature is open: question banks, mock
     tests, the AI tutor, flashcards and analytics.`

### 7.3 Ads
**No, my app does not contain ads.** (The site never loads ads inside the app.)

### 7.4 Content rating
Start questionnaire > your email > category: the one for **reference, news or educational** apps. Answer truthfully:
no violence, sexual content, profanity, gambling or drug use is shown. Medical study content names medicines in an
educational way. **Users can interact / share content: Yes** (question discussions, with reporting and blocking).
**Shares location: No.** **Digital purchases: No** (nothing is sold in the app). Submit and apply the rating.

### 7.5 Target audience and content
Age groups: **18 and over** only. (Optional: tick *Restrict Minor Access*.) "Could your store listing
unintentionally appeal to children?": **No**.

### 7.6 Data safety
How it works: everything the website collects while it runs inside the app counts. Vendors that only process data
for CrackCMS (hosting, analytics, error monitoring, AI providers) are "service providers": the data is **collected**
but **not shared**. Answers:

**Data collection and security**
- Does your app collect or share any of the required user data types? **Yes**
- Is all of the user data collected by your app encrypted in transit? **Yes** (HTTPS only)
- Which ways can users request that their data is deleted? Tick *In-app* and add the URL
  `https://www.cracklabs.app/account-deletion`

**Data types** (collected = Yes, shared = No for every row; processed ephemerally = No):

| Category > type | Required or optional | Purposes to tick |
|---|---|---|
| Personal info > Name | Optional | App functionality, Account management |
| Personal info > Email address | Required | App functionality, Account management, Developer communications |
| Personal info > User IDs | Required | App functionality, Account management, Fraud prevention, security and compliance |
| Personal info > Phone number | Optional | Account management |
| Personal info > Other info (college, state, exam goals) | Optional | App functionality, Personalization |
| Financial info > Purchase history | Optional | App functionality, Account management |
| Location > Approximate location (from the IP address, by analytics) | Optional | Analytics |
| Messages > Other in-app messages (AI tutor chats, feedback and contact messages) | Optional | App functionality |
| Files and docs (PDFs a learner uploads) | Optional | App functionality |
| App activity > App interactions | Required | App functionality, Analytics, Personalization |
| App activity > In-app search history | Optional | App functionality |
| App activity > Other user-generated content (notes, flashcards, bookmarks, discussion posts) | Optional | App functionality |
| App info and performance > Crash logs | Required | Analytics, App functionality |
| App info and performance > Diagnostics | Required | Analytics, App functionality |
| Device or other IDs | Required | Fraud prevention, security and compliance (device limit), Analytics |

Two checks before you submit:
- **AI providers.** AI tutor messages go to the AI providers in `backend/.env`. If any of them uses prompts to train
  or improve its own models on the plan you use (some free tiers do; read each provider's terms), change
  *Messages > Other in-app messages* to **shared**.
- **Health info: No.** The PHQ-9 / GAD-7 screening tools compute the score on the phone and send nothing to
  CrackCMS. If you ever turn on session recording in Microsoft Clarity for those pages, answer *Yes* to Health info.

### 7.7 Health apps
Select **Medical** > **Medical Reference and Education** (honest for an exam-study app for doctors and nurses), and
nothing else. The full description already carries the disclaimer Google asks for ("not a medical device...").
(If Step 0.1 said an organization account is needed, do that first.)

### 7.8 The other cards
| Card | Answer |
|---|---|
| Government apps | No, the app is not developed by or for a government |
| Financial features | My app doesn't provide any financial features |
| News apps | No |
| Advertising ID | No (the app does not use the Android advertising ID) |
| COVID-19 apps (if shown) | No |

## Step 8. Closed test: 12 testers for 14 days (personal accounts)

1. **Test and release** > **Testing** > **Closed testing** > **Create track** (or use *Alpha*) > **Countries**: India.
2. **Testers**: create an email list of **15 to 20** Gmail addresses (students, friends, colleagues; more than 12 in
   case some drop out). Copy the opt-in link and send it with:

   > Please help us test the CrackCMS Android app for 14 days. 1) Open this link on your Android phone and tap
   > "Become a tester". 2) Install CrackCMS from Google Play. 3) Use it a few times a week: practise questions, try a
   > mock test and the AI tutor. 4) Please stay in the test for at least 14 days. Send feedback to
   > crackwith.ai@gmail.com or on this WhatsApp group.

3. **Create new release** on the closed track > upload the same `.aab` (or a new one with version code 2) >
   **Review release** > **Start rollout**. Google reviews closed releases too (usually a few days).
4. Keep a simple note of the feedback and what you changed: Google asks for it next.

## Step 9. Apply for production

After **14 continuous days** with at least **12 opted-in testers**: **Dashboard** > **Apply for production**.
Example answers (adapt them):

- *How easy was it to recruit testers?* "Moderately easy: we invited medical and nursing students from our website
  and study groups; 18 joined."
- *Did testers use all features?* "Yes: question practice, mock tests, the AI tutor, flashcards and analytics."
- *Summary of feedback and how it was collected:* "Through a WhatsApp group and email: testers asked for faster
  loading on slow networks and clearer test timers, and reported two display issues on small phones."
- *Who is the app for?* "Indian medical graduates and nursing students preparing for UPSC CMS, NEET PG, INI-CET,
  FMGE, state medical officer and nursing officer exams, and postgraduates taking the ICMR BCBR course."
- *Expected installs in the first year:* your honest estimate (for example 10,000-50,000).
- *Changes made after the test:* list the real changes.
- *How did you decide it is ready?* "All features worked for testers across Android versions; reported issues were
  fixed; account deletion, reporting and sign-in were tested."

Google says the review usually takes 7 days or less. If it asks for more testing, continue the closed test and
apply again.

## Step 10. Release to everyone

1. **Test and release** > **Production** > **Countries / regions** > add **India** (and others if you want).
2. **Create new release** > add the `.aab` (version code higher than any earlier upload) > release notes:

   > First release: practise UPSC CMS, NEET PG, INI-CET, FMGE, nursing officer and BCBR questions, take full mock
   > tests, and ask the AI tutor, on your phone.

3. **Review release** > **Start rollout to Production**. The listing appears within hours to a few days.

## Step 11. After launch

- **Website updates reach the app at once.** Question banks, features and fixes need no new upload.
- **A new `.aab` is needed only** to change the name, icon, colours or start URL, or when Google raises the
  required Android target (new apps must target Android 16 / API 36 since 31 Aug 2026; Google announces each new
  deadline). Rebuild with PWABuilder using **Signing key: Mine** (your `signing.keystore`), the same package ID
  `app.cracklabs.twa`, and the next version code; upload it to Production as a new release.
- **Moderation, every few days:** Django admin (`https://api.cracklabs.app/admin/`) > *Discussion reports* (hide or
  keep reported posts) and *AI feedback* (reported AI answers).
- **Selling inside the app later** needs Google Play billing (15% fee on subscriptions in India) or India's
  alternative billing programme (11%, plus native Android billing code and PCI DSS certification). Both need
  development work; until then, never set `NEXT_PUBLIC_PLAY_APP_PURCHASES`. Outside the app (emails, WhatsApp, the
  website) you may still promote the website's plans; never inside the app or in the store listing.

## Troubleshooting

| Problem | Fix |
|---|---|
| Browser bar at the top | `assetlinks.json` is missing a fingerprint, has the wrong package, or is not deployed (Step 5). Reinstall after fixing. |
| Google sign-in fails in the app | The package must use *Fallback behavior: Custom Tabs*. Email + password always works. |
| Reviewer says sign-in failed | Check the reviewer account still has its plan, `DEVICE_LIMIT_EXEMPT_EMAILS` is set, and it is not locked (wait 30 minutes). |
| Rejected for payments | Make sure `NEXT_PUBLIC_PLAY_APP_PURCHASES` is not set and the listing text mentions no prices or plans. |
| Rejected for health / account type | Follow Step 0.1 (organization account). |
| "Target API level" error | Rebuild with the latest PWABuilder (it targets the current level) and upload with a higher version code. |
