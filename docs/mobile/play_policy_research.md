# Google Play publishing research: CrackCMS as a Trusted Web Activity

Researched 2026-11-29 from Google's own pages, the PWABuilder docs and the Bubblewrap repository. Quotes are
verbatim. support.google.com pages show no "last updated" date (only "©2026 Google"), so they are marked "no date
shown". **H** = stated on an official page; **M** = official text, applied to CrackCMS by us; **L** = inference or
non-Google source; "not found" = no official page said it. Nothing was confirmed with Google support.

App facts used: TWA host `https://www.cracklabs.app` (`cracklabs.app` answers 301 to www); ₹129/month plans and
token packs sold through Razorpay on the website; Google and email sign-in; AI tutor; discussions and notes;
AdSense on some public pages; GA4, PostHog, Clarity and Datadog RUM (`frontend/src/components/DatadogInit.tsx`).

## Blocking issues (read first)

1. **Possible blocker: the personal account may not be allowed for a "health app".** Play Console Requirements:
   "When creating your Play Console account, developers providing the following services must register as an
   Organization: ... 1.2. Health apps, such as Medical apps and Human Subjects Research apps." Google counts
   "medical reference apps" as medical apps, and the Health apps declaration has a "Medical Reference and Education"
   feature ("Educational resources for healthcare professionals and patients ..."). No Google page says whether exam
   preparation for doctors falls under it (not found). If it does, publishing needs an organization account
   (D-U-N-S number). The owner should ask Play support (Help page inside Play Console) before the closed test. [M]
2. **Blocker if left on: Razorpay checkout inside the app.** Play lists "education" subscriptions among purchases
   that must use Google Play's billing system. India's alternative billing programme still requires Play billing
   offered alongside it. Ship the app **consumption-only** (section 3). [H]
3. **Blocker for review: production pages missing (checked 2026-11-29).**
   `https://www.cracklabs.app/.well-known/assetlinks.json` answers **404 text/html**, so the app would open with a
   browser URL bar. `https://www.cracklabs.app/account-deletion` answers **404**, but Play requires a working
   deletion web link. Both exist in this branch's code but are not deployed. [H]
4. **Time gate:** at least 12 testers opted in to a closed test for 14 continuous days, then an "Apply for
   production" review ("usually takes seven days or less"). [H]
5. **Listing fix:** the manifest name "CrackCMS — UPSC CMS, NEET PG, INI-CET AI Preparation" is 52 characters. The
   Play app-name limit is 30. [H]

Also needed before the first closed-test release: privacy policy URL, Data safety form with the deletion link,
Health apps and Ads declarations, sign-in details for a subscribed reviewer account, 18+ target audience, IARC
questionnaire, in-app flag for AI answers, report/block for discussions, and a "not affiliated with UPSC" statement.

## 1. Testing requirement and identity verification (new personal account)

- Scope: "Developers with personal accounts created after November 13, 2023, must run a closed test for their app
  with a minimum of 12 testers". [H]
- "At least 12 testers must be opted in to your closed test when you apply for production access" and "they must
  have been opted in continuously for the preceding 14 days". "Testers who opt in, test for fewer than 14 days, and
  then opt out do not count toward the requirement." "You can start a closed test after completing your app
  setup." [H]
- How to apply: "Open the Dashboard in Play Console." then "Click Apply for production." The form has three parts:
  *About your closed test* (how easy it was to recruit testers, whether testers used all features, a summary of
  feedback and how it was collected), *About your app/game* (target audience, estimated first-year installs) and
  *About your production readiness* (changes made after the test, how you decided it was ready). "Review usually
  takes seven days or less, but can occasionally take longer." "Reasons for required continued testing include having
  fewer than 12 opted-in testers or insufficient tester engagement during the testing period." [H]
- Source: https://support.google.com/googleplay/android-developer/answer/14151465 (no date shown)

Identity, contact and device verification (personal account):
- Legal name and address come from the linked Google payments profile. If that profile is not yet verified, a
  personal account must provide an "Official government identity document". "You must verify your developer
  account before you can submit apps for consideration on Google Play." [H]
  https://support.google.com/googleplay/android-developer/answer/10841920 (no date shown)
- India documents: ID = India passport, Driving licence, Voter ID or PAN card (Aadhaar is not listed). Proof of
  address = a government photo ID with the address, a utility bill (electricity, water, gas, internet, cable TV), an
  insurance statement, or a credit card or bank statement. The name and address must match the payments profile
  exactly, and the document must be "issued within the last 90 days". [H]
  https://support.google.com/googleplay/android-developer/answer/15633622?co=GENIE.CountryCode%3DIN (no date shown)
- Email: 6-digit code (Manage account > Account details). Contact phone: SMS or voice code, only after identity and
  device verification. [H] (answer 10841920)
- Device: Play Console Home task "Verify that you have access to an Android mobile device" > View details > scan the
  QR code > Play Console mobile app, signed in as the owner > Verify. The device: "any non-rooted physical Android
  mobile device that runs at least the Android 10 operating system". [H]
  https://support.google.com/googleplay/android-developer/answer/14316361 (no date shown)
- Public details: "Google displays your legal name, your country (based on your legal address), and your developer
  email address on Google Play. If you monetize on Google Play, Google displays your full address." [H]
  https://support.google.com/googleplay/android-developer/answer/13628312 (no date shown)
- Package registration: "Effective September 30, 2026, all Play packages must be registered to meet Android
  developer verification requirements." "Google will attempt to auto-register both existing and new Play apps".
  Check the "Android developer verification" page in Play Console after creating the app. [H]
  https://support.google.com/googleplay/android-developer/answer/16984799 (no date shown)

## 2. Target API level

- "Starting August 31 2026: New apps and app updates must target Android 16 (API level 36) or higher" (Wear OS and
  Android Automotive OS: 35; Android TV and Android XR: 34). Existing apps must target API 35 to stay available
  to new users on newer Android versions. The extension "to November 1, 2026" has already ended. [H]
  https://developer.android.com/google/play/requirements/target-sdk (Last updated 2026-10-28) and
  https://support.google.com/googleplay/android-developer/answer/11926878 (no date shown)
- Next deadline: **not found**. Neither page announces a later requirement as of 2026-11-29.
- Tools: Bubblewrap v1.25.0 (2026-07-31) has "#1047 Bump targetSdkVersion to 36", and PWABuilder's packager uses
  `"@bubblewrap/core": "^1.27.0"` (pwa-builder/PWABuilder `apps/pwabuilder-google-play/package.json`, viewed
  2026-11-29), so packages should target 36; confirm on the uploaded bundle. PWABuilder packages "require Android
  7.0 (API level 24) or newer". [M]
- Only if Play billing is added: "By Aug 31, 2026, all new apps and updates to existing apps must use Billing Library
  version 8 or later." (developer.android.com/google/play/billing/alternative, Last updated 2026-04-03) [H]

## 3. Payments: Razorpay, India programmes, anti-steering, consumption-only

- Rule: "Play-distributed apps requiring or accepting payment for access to in-app features or services, including
  any app functionality, digital content or goods ... must use Google Play's billing system for those transactions
  unless Section 3, 8, or 9 applies." The examples include "subscription services (such as fitness, game, dating,
  education, ...)". [H] https://support.google.com/googleplay/android-developer/answer/9858738 (no date shown)
- Anti-steering: "Other than the conditions described in Section 3, Section 8, and Section 9, apps may not lead
  users to a payment method other than Google Play's billing system." This covers "An app's listing in Google Play",
  "In-app webviews, buttons, links, messaging, advertisements, or other calls to action", and "In-app user interface
  flows, including account creation or sign-up flows, that lead users from an app to a payment method other than
  Google Play's billing system". [H] (answer 9858738)
- Consumption-only is allowed: "Google Play allows any app to be consumption-only, even if it is part of a paid
  service." "Remember, consumption-only means that any product(s) or service(s), whether digital or physical, cannot
  be purchased from within the app." [H] https://support.google.com/googleplay/android-developer/answer/10281818
- What may be said: "Outside of your app, you are free to communicate with your users about alternative purchase
  options." Inside the app, steering "includes directly linking to a webpage that could lead to an alternate payment
  method". "Developers can refer users to administrative information – like an account management page, privacy
  policy, or to a help center – as long as the webpage does not eventually lead to an alternate payment method". A
  consumption-only app "may choose to provide additional information about purchasing options without direct
  links", for example "Go to our website to upgrade your subscription to Premium". [H] (answer 10281818)
- India: "we are now offering all developers the ability to offer an alternative billing system alongside Google
  Play's for their mobile and tablet users in India. If a user pays through an alternative billing system, the
  Google Play service fee will be reduced by 4%." Requirements: enrol under "Manage account > Play apps settings >
  Monetization settings > Alternative billing", certify PCI DSS compliance and give users a way to report fraudulent
  transactions, integrate the alternative billing APIs, upload payment-method logos and subscription-management
  URLs, "Report to Google Play all authorized transactions from users in India within 24 hours", and pay the
  adjusted fee. Web payments are allowed under the programme: "Yes, this program allows developers to use web-based
  payments as an alternative payment method in an embedded webview within their app." [H]
  https://support.google.com/googleplay/android-developer/answer/13306652 (no date shown)
- "Manual reporting of alternative billing only and user choice billing is being sunset." The alternative billing
  APIs are Play Billing Library (native Android) APIs. A Google page that shows them used from a TWA or through the
  Digital Goods API: **not found**. [H/L] https://developer.android.com/google/play/billing/alternative
  (Last updated 2026-04-03)
- Fees in India (among the "remaining markets until the announced updated service fees are rolled out globally"):
  "Subscriptions 15% for automatically renewing subscription products"; with alternative billing, 15% becomes 11%.
  The new fee table covers only the EEA, UK and US (from June 30, 2026) and Australia and Japan (from September 30,
  2026); an India date: **not found**. Linking out to buy is not offered for India: the FAQ names the EEA and the US,
  and the new fee table prices "external web links" only for Australia, the EEA, Japan, the UK and the US. [H]
  https://support.google.com/googleplay/android-developer/answer/112622 (no date shown) and answer 10281818
- Play billing in a TWA, if ever wanted: "In a Trusted Web Activity, you integrate with it using ... Digital Goods
  API ... Payment Request API" (Chrome 101+, linked merchant account; PWABuilder option "Google Play billing"). [H]
  https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing (Last updated 2026-10-15)

**Safest compliant setup now [M]:** keep the TWA consumption-only. When the page is opened by the app (start URL
`?app=android` or an `android-app://` referrer, remembered for the session), hide every plan, price, token pack and
coupon purchase, the Razorpay checkout and every "Upgrade" or "Buy" link. Sign-up and onboarding must not end on a
payment page. Account, help and privacy pages may stay if they never lead to checkout. Leave out "buy on the
website" text in the app (allowed without a link, but not needed) and any price or purchase hints in the store
listing. Email and other channels outside the app may promote web offers. Selling through Play later (Digital Goods
API, 15%) needs a merchant account and server-side purchase checks. India user choice billing (11%) needs that too,
plus the native alternative billing APIs. A personal account that monetizes on Play shows the owner's full address.

## 4. Account deletion

- "If your app allows users to create an account from within your app, then it must also allow users to request for
  their account to be deleted. Users must have a readily discoverable option to initiate app account deletion from
  within your app and outside of your app (for example, by visiting your website). A link to this web resource must
  be entered in the designated URL form field within Play Console." "Temporary account deactivation, disabling, or
  “freezing” the app account does not qualify as account deletion." [H] User Data policy,
  https://support.google.com/googleplay/android-developer/answer/10144311, and the FAQ quoted below,
  https://support.google.com/googleplay/android-developer/answer/13327111 (both no date shown)
- In-app path: "the pathway should be prominent (for example, within the account settings or a similar section)". A
  link from the app to the web deletion page is acceptable: "you can choose to provide a link within your app that
  takes users to your app account deletion web resource." [H]
- Web link: it "must be functional (for example, loads without error), relevant in scope ... and reference the app or
  developer name (that is, as it appears on your store listing in Google Play)". It must let users request deletion
  "without sending the user back to the app". A link, a support email address or a form is acceptable. "If the user
  needs to take additional steps before deleting their account (for example, canceling a subscription), this must be
  clearly outlined". [H]
- What is deleted: "you must also delete the user data associated with that app account". "All user data indicated
  as collected in your data safety section is within scope." With service providers: "delete the data from your own
  servers and request the service provider to do the same." [H]
- What may be kept: "certain data for legitimate reasons such as security, fraud prevention or regulatory
  compliance", but "you must clearly inform users about your data retention practices, for example, within your
  privacy policy" (for example, payment and invoice records kept for tax law). Deadline: "within a reasonably quick
  period of time". [H]

## 5. Data safety form

- Required for every app on closed, open or production tracks (internal testing is exempt). [H]
  https://support.google.com/googleplay/android-developer/answer/10787469 (latest change-log entry: December 5, 2023)
- A TWA shows the owner's own site, so the site's collection counts. Google says collection "includes user data
  collected from a webview which has been opened from your app, if your app is in control of the code/behavior
  delivered through that webview". [H for the rule; M for applying it to a TWA]
- "Sharing" means "transferring user data collected from your app to a third party". Not sharing: "Service providers.
  Transferring user data to a 'service provider' that processes it on behalf of the developer"; legal purposes;
  user-initiated transfers; fully anonymized data. Data sent to service providers is still declared as
  **collected**. [H]
- Likely declarations for CrackCMS [M]: Personal info (Name, Email address, User IDs); Financial info (Purchase
  history; "User payment info" stays with Razorpay on the website when checkout is hidden); App activity (App
  interactions, In-app search history, Other user-generated content for notes and posts; AI tutor chats fit
  "Other in-app messages", "chat content"); App info and performance (Crash logs, Diagnostics: Datadog RUM); Device
  or other IDs (analytics IDs); Approximate location if analytics store it ("Approximate location that is inferred,
  such as via IP address ... must be disclosed"). Analytics and AI vendors that only process data for CrackCMS are
  service providers; one that uses data for its own purposes (AdSense ad personalisation, model training) makes it
  "shared". Check each vendor's terms. [M/L]
- The form also asks whether data is encrypted in transit (yes, HTTPS) and whether users can request deletion, with
  the web link from section 4. [H]

## 6. Health apps declaration

- "All developers that have an app published on Google Play must complete the Health apps declaration, including
  apps on closed testing, open testing, or production tracks." Apps without health features still answer: "My app
  doesn't provide any health features". The declaration is under App content ("Policy > App content" on this page;
  other Google pages call the path "Monitor and improve > Policy and programs > App content"). [H]
  https://support.google.com/googleplay/android-developer/answer/14738291 (no date shown)
- Closest category: **Medical > "Medical Reference and Education"**: "Educational resources for healthcare
  professionals and patients, including medical encyclopedias, treatment guidelines and symptom checkers." Do not
  pick "Medical Device Apps" (that is for regulated devices). [M]
- Consequences if declared as a health app: blocking issue 1 (organization account). The listing must also state the
  app is "not a medical device and does not diagnose, treat, cure, or prevent any medical condition" and "remind
  users to consult a healthcare professional", and a privacy policy link is needed in Play Console and in the app.
  [H] https://support.google.com/googleplay/android-developer/answer/16679511 (Health Content and Services, no date
  shown) and https://support.google.com/googleplay/android-developer/answer/13996367 (no date shown)

## 7. Ads (AdSense inside a TWA)

- AdSense allows it: for "web content viewing frames", the AdSense policies list "Other supported viewing frames:
  Android: Chrome Custom Tabs and Trusted Web Activities". [H] https://support.google.com/adsense/answer/48182
  (Last updated: August 4, 2026)
- Play declaration: "You must declare whether your app contains ads. This includes ads delivered through third-party
  ad software development kits (SDKs), display ads, native ads, or banner ads". Apps that do get a "Contains ads"
  label. "Misrepresenting the presence of ads in your app is considered a violation". Answer **Yes** if any AdSense
  unit can appear in the app. Answer No only if the site hides all ads when opened by the app. [H]
  https://support.google.com/googleplay/android-developer/answer/9859455 (no date shown)
- Play Ads policy (Better Ads Experiences): "Full screen interstitial ads of all formats ... that show unexpectedly
  ... are not allowed", and neither are those "not closeable after 15 seconds". Consider turning off AdSense
  full-screen (vignette) formats in the app. [H/M]
  https://support.google.com/googleplay/android-developer/answer/9857753 (no date shown)
- Ads "must not be significantly more mature in content than the primary content within the app itself". [H]
  (Content Ratings policy, answer 9898843)

## 8. App access (reviewer login)

- Path: App content ("Monitor and improve > Policy and programs > App content") > "Sign-in details" > Start
  declaration > "+ Add new instructions". "You can add up to five sets of instructions." Use "Any other
  instructions" for OTP, MFA or special logins. [H] (answer 9859455)
- Rules: the details "must be accessible at all times, reusable, and valid regardless of user location", with
  "reusable login credentials that can bypass" 2-step or OTP codes. A password that expires can get the app
  rejected. Details must be in English. For "sign-in with Google" logins, "provide all account information with
  detailed instructions". For paywalled content, provide access "to fully and freely access and review the app
  behind the paywall". [H] https://support.google.com/googleplay/android-developer/answer/15748846 (no date shown)
- For CrackCMS [M]: create a dedicated email and password reviewer account (Django sign-in, not Google) with an
  active subscription. Keep it clear of the 2/4-device limit and the django-axes lockout after 5 failed attempts
  (both described in CLAUDE.md), and never change its password.

## 9. Content rating (IARC), target audience, Families

- "All apps must have a content rating from the IARC to be on Google Play." Steps: App content > content rating >
  Start > enter an email address (used by IARC) > "Select a category" > questionnaire > Save draft or submit. "Unrated
  apps may be removed from Google Play." Appeals go to the IARC authority through the link in the certificate email. The list of
  questionnaire categories (for example, an "education" category): **not found** on Google's pages. [H]
  https://support.google.com/googleplay/android-developer/answer/9898843 and answer 188189 (no date shown)
- Target audience: choose **"18 and over"** only. Optional: "If your app is only suitable or designed for an adult
  audience, you can enable the Restrict Minor Access feature" (select 18 and over as the only target age group, then
  tick the box). Any age group that includes children brings in the Families policy. [H]
  https://support.google.com/googleplay/android-developer/answer/9867159 (no date shown)
- Avoid the Families policy: no child-appealing graphics ("youthful animation or young characters in the graphic
  assets" can cause rejection). PWABuilder warns: "PWAs on Android cannot currently target children as their
  audience." [H]

## 10. Store listing limits

- App name 30 characters, short description 80, full description 4,000 ("Character limits apply to both full-width
  and half-width characters"). [H] https://support.google.com/googleplay/android-developer/answer/9859152
- App icon: "32-bit PNG (with alpha) Dimensions: 512px by 512px Maximum file size: 1024KB". Feature graphic: "JPEG or
  24-bit PNG (no alpha) Dimensions: 1024px by 500px" (no file-size limit stated). [H]
  https://support.google.com/googleplay/android-developer/answer/9866151 (no date shown)
- Screenshots: "up to 8 screenshots for each supported device type". Phones: "between 2 and 8 phone screenshots (PNG
  or JPEG, up to 8 MB each, with each side between 320 px and 3,840 px)". The long side can be at most 2.3 times the
  short side. To qualify for recommendations, provide 4+ screenshots of at least 1080 px (9:16 at 1080x1920 or 16:9
  at 1920x1080). Tablets and Chromebooks (7-inch and 10-inch): "a minimum of 4 screenshots", "between 1,080 and
  7,680px", 16:9 or 9:16. [H] (answer 9866151)
- Text rules: no emojis, ALL CAPS, "#1", "Best" or price and promotion text in the title, icon or graphics. [H]
  https://support.google.com/googleplay/android-developer/answer/9898842 (Metadata, no date shown)
- Category: **Education** = "Exam preparations, study-aids, vocabulary, educational games, language learning".
  Medical = "Drug and clinical references, calculators, handbooks for healthcare providers, medical journals and
  news". Education fits the core product. [H for the definitions, M for the choice]
  https://support.google.com/googleplay/android-developer/answer/9859673 (no date shown)

## 11. TWA specifics

- A TWA opens the PWA "using a protocol based on Custom Tabs", "rendered by the user's browser"; "the app and the site
  it opens are expected to come from the same developer. (This is verified using Digital Asset Links.)" Chrome 72+.
  [H] https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities (Last updated 2026-02-26)
- assetlinks.json format [H] (https://developers.google.com/digital-asset-links/v1/getting-started, Last updated
  2025-08-28):
  `[{"relation": ["delegate_permission/common.handle_all_urls"], "target": {"namespace": "android_app",
  "package_name": "<package id>", "sha256_cert_fingerprints": ["<SHA-256>", "..."]}}]`
- Hosting: serve it at `https://www.cracklabs.app/.well-known/assetlinks.json` "with content-type application/json",
  over HTTPS, "accessible without any redirects (no 301 or 302 redirects)". It must be published on each domain.
  The apex domain redirects, so the TWA host must be `www.cracklabs.app`. [H]
  https://developer.android.com/training/app-links/configure-assetlinks (Last updated 2026-10-28)
- Fingerprint in Play Console: "Protected with Play > Play Store protection > Manage Play app signing". Scroll to the
  App signing key section and copy the SHA-256. **New apps are "automatically enrolled in quantum-ready, hybrid
  signing" with three keys.** Google says to copy "the fingerprints for three keys" and adds: "Tip: Update your
  assetlinks.json file with these fingerprints if you use Android App Links." Also add the upload-key fingerprint so
  test builds installed outside Play are verified too. PWABuilder's FAQ example lists two fingerprints. [H]
  https://support.google.com/googleplay/android-developer/answer/9842756 (no date shown). PWABuilder's docs still
  give the older path "Setup > App integrity > App signing".
- Check an APK's fingerprint: `apksigner verify --print-certs app.apk` (answer 16641489). [H]
- If verification fails: "If verification fails, the browser falls back to displaying your website as a Custom
  Tab" ("you'll launch your website as a Custom Tab with browser UI at the top of the page"). [H]
  https://developer.chrome.com/docs/android/trusted-web-activity/quick-start (Last updated 2019-08-28). PWABuilder:
  "If you're seeing a browser address bar in your app on Android, or if your app is crashing on launch, it means your
  assetlinks.json file is missing, inaccessible, or incorrect."
- PWABuilder Android options (exact labels): Package ID; App name; Short name (the launcher label; "Google recommends
  no more than 12 characters"); Include source code; Host; Start URL ("Must be relative to the Host URL"); App
  version; App version code; Theme color; Theme dark color; Background color; Nav color; Nav dark color; Nav divider
  color; Nav divider dark color; Icon URL; Maskable icon URL; Monochrome icon URL; Manifest URL; Splash fade out
  duration (ms); Settings shortcut; Display mode (Standalone / Fullscreen / Fullscreen sticky); Notification
  delegation; Location delegation; Google Play billing; Signing key (`New`, `Mine` ("Use mine" in the update steps),
  `None` = "raw, unsigned APK", which "cannot be uploaded"); ChromeOS only; Fallback behavior (`Custom Tabs` /
  `Web View`). [H] https://docs.pwabuilder.com/#/builder/android (source:
  github.com/pwa-builder/PWABuilder/blob/main/docs/builder/android.md, last commit 2026-09-22)
- PWABuilder download: the ".aab (Android App Bundle)", "assetlinks.json", and with `New` "signing.keystore and
  signing-key-info.txt" ("Keep both of these files in a safe place"), plus source code if chosen. A test APK in the
  zip: not stated. [H]
- Bubblewrap CLI (alternative): "Node.js 18.0.0 or above", JDK 17 and the Android command line tools (offered as an
  automatic download on first run). Docker image `ghcr.io/googlechromelabs/bubblewrap:latest`. Commands:
  `npm i -g @bubblewrap/cli`, `bubblewrap init --manifest https://www.cracklabs.app/manifest.json`,
  `bubblewrap build` (outputs `app-release-signed.apk` for testing and `app-release-bundle.aab`), and
  `bubblewrap fingerprint add|list|remove|generateAssetLinks`. Latest release v1.28.0 (2026-11-26). [H]
  https://github.com/GoogleChromeLabs/bubblewrap/tree/main/packages/cli
- Choose fallback `Custom Tabs`, not `Web View` (section 12). Navigating away from the verified origin shows "Custom
  Tab UI" with a URL bar and an X button. Origins inside the app need assetlinks or multi-origin setup. [H]
  https://developer.chrome.com/docs/android/trusted-web-activity/multi-origin (Last updated 2020-01-17)

## 12. Google sign-in: TWA versus WebView

- Google Identity Services: "Note: Android and iOS webviews are not supported for user sign-in. We recommend using
  Chrome Custom Tabs on Android and SFSafariViewController on iOS instead." [H]
  https://developers.google.com/identity/gsi/web/guides/supported-browsers (Last updated 2026-09-01)
- OAuth 2.0 policy "Use secure browsers": "A developer must not direct a Google OAuth 2.0 authorization request to an
  embedded user-agent under the developer's control." [H]
  https://developers.google.com/identity/protocols/oauth2/policies (no date shown)
- Error: "disallowed_useragent: The authorization endpoint is displayed inside an embedded user-agent disallowed by
  Google's OAuth 2.0 Policies." The current page's examples name iOS/macOS WKWebView. An Android-WebView-specific
  sentence was not found on the pages fetched. [H]
  https://developers.google.com/identity/protocols/oauth2/web-server (Last updated 2026-11-19)
- A TWA is Chrome over the Custom Tabs protocol (section 11), which Google recommends, so Google sign-in should work;
  accounts.google.com is off-origin and shows the Custom Tab URL bar, letting the user verify the connection. [M]
  How the site's button or One Tap flow behaves inside a TWA is not documented (not found): test it in the closed
  test. PWABuilder's `Web View` fallback would break Google sign-in.

## Other Play policies that apply to this app

- AI tutor: "Apps that generate content using AI must contain in-app user reporting or flagging features that allow
  users to report or flag offensive content to developers without needing to exit the app." Add a "report this
  answer" control. [H] https://support.google.com/googleplay/android-developer/answer/13985936 (no date shown)
- Discussions and notes (UGC): users must accept terms of use before posting, objectionable content must be defined
  and prohibited, and there must be "an in-app system for reporting and blocking objectionable UGC and users". [H]
  https://support.google.com/googleplay/android-developer/answer/9876937 (no date shown)
- UPSC and government job information: unaffiliated apps must "Include easy-to-see information sources in your app's
  description and store listing page" and "Make it clear that the app doesn't represent a government or political
  entity" (for example, cite upsc.gov.in). [H] https://support.google.com/googleplay/android-developer/answer/9514050
  (no date shown)
- Webview spam: forbidden only "without permission from the website owner or administrator" (the owner owns the
  site). Under "Limited Functionality and Content", apps must still be stable and offer real functionality. [H]
  https://support.google.com/googleplay/android-developer/answer/9899034 and answer 9898783 (no date shown)
- Privacy policy: on "an active, publicly accessible URL", "not a PDF", linked in Play Console and inside the app. [H]
  (answer 9859455)
