# CrackCMS Android app (Google Play)

The Android app is a **Trusted Web Activity (TWA)**: a small Android app that opens https://www.cracklabs.app full
screen in Chrome, with the app's own icon, splash screen and Play Store listing. It is Google's supported way to
publish a progressive web app on Google Play. The app *is* the website: every feature, every fix and every new
question reaches the app the moment the website is deployed, with no app update and no extra hosting cost.

Owner's step-by-step publishing guide (every Play Console field, what to write): **docs/mobile/PLAY_STORE_GUIDE.md**.

## Why a TWA and not the old Capacitor shell (`mobile-app/`)

- Google blocks Google sign-in inside embedded WebViews (`disallowed_useragent`); a TWA runs in Chrome, so Google
  sign-in, saved passwords and payments work as in the browser.
- A TWA uses the site's installability work already in place: `frontend/public/manifest.json`, the service worker
  (`frontend/public/sw.js`, offline page) and the icons in `frontend/public/brand/`.

## What the website provides for the app

| Piece | Where |
|---|---|
| Web app manifest (name, icons, start URL, shortcuts) | `frontend/public/manifest.json` |
| Offline page when the network fails | `frontend/public/sw.js`, `frontend/public/offline.html` |
| Digital Asset Links (proves the app may open the site full screen) | `/.well-known/assetlinks.json`, from the `ANDROID_APP_PACKAGE` and `ANDROID_APP_SHA256_FINGERPRINTS` environment variables of the frontend service (`frontend/src/lib/assetLinks.ts`) |
| App mode: the app opens `/dashboard?app=android`; nothing is sold and no ads load inside the app | `frontend/src/lib/playApp.ts` (the `<head>` boot script marks the page; `data-sale` elements are hidden; `NEXT_PUBLIC_PLAY_APP_PURCHASES=web` would turn the website checkout back on in the app) |
| Reporting AI answers and discussion posts, blocking learners | `components/ai/AiAnswerFeedback.tsx`, `components/DiscussionThread.tsx`, Settings > Blocked learners |
| Account deletion (in the app and on the web) | Settings > Delete account; https://www.cracklabs.app/account-deletion |
| Store graphics | `docs/mobile/assets/` (`node frontend/scripts/generate-play-assets.mjs` regenerates them) |

## Building the app package (.aab)

**Easiest: PWABuilder** (nothing to install). https://www.pwabuilder.com > enter `https://www.cracklabs.app` >
Package for stores > Android > Google Play. Fill the options as listed in the guide (package ID
`app.cracklabs.twa`, start URL `/dashboard?app=android`), generate, and download the zip. It contains the `.aab`
to upload, an `.apk` for testing on a phone, and the **signing key** (`signing.keystore` + `signing-key-info.txt`).

**Alternative: Bubblewrap CLI** (needs Node.js; it installs a JDK and the Android SDK on first run):

```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest https://www.cracklabs.app/manifest.json
# answers: domain www.cracklabs.app, start URL /dashboard?app=android, package ID app.cracklabs.twa,
#          app name "CrackCMS: Medical Exam Prep", launcher name CrackCMS, create a new signing key
bubblewrap build        # writes app-release-bundle.aab and app-release-signed.apk
```

**Keep the signing key safe** (a password manager plus an offline copy). With Play App Signing (the default for new
apps) it is your *upload* key: if it is lost, Google can reset it, but only after a support request.

## The package ID is permanent

`app.cracklabs.twa` can never change once the app is published. Pick it before the first upload.
