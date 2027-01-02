# Snakkespil

Free Danish conversation cards for couples, families, friends and colleagues. Draw a card, read the question out loud, talk. The website is free; the apps have a free core and one optional one-time purchase (see "In-app purchase").

Live at **https://snakkespil.dk**.

## What it is

- About 2,700 cards in 35 decks grouped by audience (couples, family, friends, school, scouts, deep talks) plus an 18+ deck on the website and in the separate Snakkespil 18+ app; counts are derived from `src/data/`
- Card types: question, task, point-at, never-have-I-ever and joker (`src/data/cardTypes.ts`), and a "family friendly" filter
- Play screen per deck, "shuffle all", pass-the-phone, Trappen, Aftensmad, Året der gik, Gæt svaret (secret answers and points), "Spørg videre" follow-ups and your own question sets
- Server-rendered pages for search: decks and curated pages under `/spoergsmaal/`, party games under `/lege/`, guides under `/guide/`, `/til-arbejdspladsen/`, `/dagens-spoergsmaal/` and `/generator/`
- Free print-yourself PDFs for every deck under `/print/`, built at export time (`src/lib/printPdf.ts`)
- "Del som billede" on the websites: the share button on a card opens a dialog with the card drawn as a 1080x1350 PNG in the deck's colour and pattern (`src/lib/cardImage.ts`, `ShareCardDialog`), shared as a file where the browser can and downloaded otherwise; text and link are still there. The apps share text and link only, because their share plugin cannot take the image. Phone tests and their status: `docs/del-som-billede.md`
- "Rapportér" on every card and a public stats page (`/statistik/samlet/`), served by the Cloudflare Worker in `worker/`
- The iOS and Android apps are free to play with 14 decks and every game mode; one one-time purchase, "Alle bunker", opens the other 22 decks (see "In-app purchase").
- No accounts and no cookies: favourites, progress and custom questions live in `localStorage`
- Cookieless analytics with self-hosted Umami (stats.mahoje.dk): `src/utils/track.ts` sends the custom events, `data-before-send` strips query strings from every pageview (`src/config/headScripts.ts`)
- Error reports from the apps only (`src/lib/fejl.ts`, `@sentry/capacitor` with `@sentry/react`) to our own server, fejlspor.mahoje.dk; see "Error reports"
- Installable PWA and native iOS/Android apps (Capacitor) built from the same export; the Snakkespil app holds Danish and English (Goodtalk) in one build and leaves out the 18+ deck; `APP_VARIANT=voksen` builds the separate Snakkespil 18+ app (adult and couple decks only, behind an age check)

## Stack

Next.js 16 (App Router, `output: "export"`, `trailingSlash: true`), React 19, TypeScript, Tailwind CSS 4, Motion, Vitest.

The static export is served by nginx in Docker (`Dockerfile`, `deploy/nginx.conf`) on Dokploy.

## Layout

```
src/app/                 routes (play screens are noindex; content pages are indexed)
src/app/spoergsmaal/     landing page per deck, with every question in the HTML
src/components/deck/     card face, card back, deck tiles
src/components/site/     header, footer, text pages
src/data/categories.ts   all questions (ids are stable: localStorage depends on them)
src/data/deckIndex.ts    names, sizes and deep card ids without the questions (generated: bun scripts/deck-index.ts after a card change)
src/data/decks.ts        deck colours, patterns and marks: the single colour source
src/data/categoryTexts.ts  copy for the landing pages
src/config/site.ts       site URL, name and derived counts
scripts/generate-icons.mjs  renders favicon, PWA and store icons from assets/icon*.svg
```

## Design

"Spillebordet": a green felt table, white playing cards and one coloured, patterned box per deck. Tokens live in `src/app/globals.css` (`papir`, `flade`, `blaek`, `bord`, `kridt`). Tailwind's `slate`, `violet` and `rose` scales are remapped to the palette so older screens follow along. Display type is Bricolage Grotesque, body type Atkinson Hyperlegible Next.

## Development

The repo lives on Forgejo (`git.mahoje.dk/mahope/samtale-spil`); GitHub is a push mirror.

```bash
bun install --frozen-lockfile
bun run dev        # local dev server
bun run typecheck
bun run lint
bun run test:run
bun run build      # static export to out/
```

Bun is pinned to 1.5.0 (`packageManager`, `setup-bun` in `.forgejo/workflows/*.yml`, and `oven/bun:1.5.0-alpine` with its digest in the `Dockerfile`). Bun only installs dependencies and runs scripts here; Next, eslint, tsc and vitest still run on Node. No process in this repo runs under Bun at runtime (the site is static files served by nginx, the API is a Cloudflare Worker), so there is no AOT build (`bun build --compile --aot`). Exit plan: set the three pins back to 1.4.4 and run `bun install --lockfile-only`. Details: `docs/bun-1.5-aot-maaling.md`.

CI (`.forgejo/workflows/ci.yml`) runs as three parallel jobs (`checks`, `app`, `variants`) plus a gate job named `check`, which is the required status check and fails unless all three succeeded (`scripts/ci-parallel.sh` runs independent checks side by side; `scripts/build-in-tree.sh` and `APP_BUILD_JOBS` run the differently configured builds in private copies of the tree) and runs typecheck, lint, tests, build, checks the export (noindex on play screens, questions in landing-page HTML, canonical URLs) and validates the nginx config. `.forgejo/workflows/safari.yml` shares a card as an image in the real Safari on an iPhone simulator (Mac runner), when a pull request touches the sharing code.

### Secrets

The repo is public, so nothing secret is committed: signing keys, store credentials and worker secrets live in Bitwarden, Forgejo repo secrets and Cloudflare worker secrets, and the code reads them from the environment. `.gitignore` covers `.env*` and `*.pem`. The `checks` job runs `scripts/secret-scan.py` (and its tests) first and fails on any finding in tracked files; it prints only `path:line:rule`, never the matched value.

```bash
python3 scripts/secret-scan.py            # tracked files (what CI runs)
python3 scripts/secret-scan.py --history  # every blob in all branches and tags
python3 -m unittest discover -s scripts -p 'test_*.py'
```

It covers AWS, Anthropic and OpenAI key formats, private keys, JWTs, database URLs with a password, `password`/`secret`/`token` assignments and high-entropy `*key` values. Harmless matches (public keys, examples, test data) are allowlisted in `.gitleaks.toml` (gitleaks format, so `gitleaks detect` reads the same list), one exact path and rule per entry with the reason.

The Danish website footer links to Natsnak (18+). It uses the existing `APP_BUILD` flag to omit the link from native builds; the English website uses its own footer. CI requires the link and age label in the Danish web export and checks that no `natsnak` text exists anywhere in the bilingual app export or English web export.

## Error reports

The native apps send errors and crashes to our own server, which speaks Sentry's protocol. The address is in `src/lib/fejl.ts`; `NEXT_PUBLIC_FEJL_DSN` overrides it at build time, and an empty value turns reports off. Websites, the 18+ app, tests and development builds send nothing. Errors only: no traces, replay, screenshots or sessions, and no source maps are uploaded.

`src/lib/fejlRens.ts` rebuilds each report from a short list of fields (error type, stack, app version, OS, phone model) and hides quoted text, addresses, codes and contact details in messages. Native crashes never pass through JavaScript, so `patches/@sentry%2Fcapacitor@4.6.0.patch` cleans them in Swift and Java, down to the same fields. It keeps only file names from paths, because the install path holds a random code per phone, and removes registers and variables; if the cleaning fails on Android, only the error type is sent. The patch also makes the native SDKs obey `enableAutoSessionTracking` and `sendClientReports`, which 4.6.0 forgets, and turns off swizzling and network tracking on iOS, so the SDK adds no headers to native requests. `src/__tests__/fejlNative.test.ts` compares the installed source with the cleaning code, line by line. Bun applies the patch at install. When upgrading, keep `@sentry/react` on the exact version `@sentry/capacitor` asks for, and move the patch to the new version.

## Deploy

Every push to `master` triggers a Dokploy deploy through a Forgejo webhook. Dokploy builds the Dockerfile and serves the export on port 3000 behind Traefik and Cloudflare.

After deploy, check the live site directly: `/`, `/spil/`, `/spil/parforhold/`, `/spoergsmaal/parforhold/`, a missing path (should be 404) and the response headers.

## API worker

`worker/` is a Cloudflare Worker on `snakkespil.dk/api/*`: `POST /api/flag` mails reports to the owner via Resend (Turnstile, honeypot, rate limit, card ids in a fixed format; a card missing from its list is mailed with a note) and `GET /api/stats` serves cached Umami totals (the Worker reads the Umami REST API with the secret `UMAMI_API_KEY`, optional var `UMAMI_API_URL`; `worker/src/umami.ts`). `scripts/export-cards.ts` generates the card list it takes texts from; `GET /api/stats` only shows cards and decks on it. Deploy with wrangler from agent-worker; secrets live in Bitwarden and as worker secrets.

App-only languages report through `goodtalkcards.com/api/flag` with `sprog` in both the query string and JSON body. The query lets even rate-limit, parsing and upstream errors use the app language; the body remains compatible with older app builds. The worker includes the reported language's card text and deck in the mail. New languages must register their card data in `scripts/export-cards.ts` and their brand and error translations in `APP_LANGS` and `TEXT` in `worker/src/index.ts` (see `docs/app-butikker.md`). Tests generate the worker's card list from the real decks before running.

## Research

`docs/forskning.md` (relationship and conversation research behind decks, game modes and guidance) and `docs/butik-og-seo.md` (store-bought conversation games and SEO page plan).

## International sites

`SITE_LOCALE=en bun run build` builds Goodtalk (goodtalkcards.com) from the `*.intl.tsx` route files only; the Danish site is unchanged. Unknown locales fail the build. See issue #30.

## Native apps

`capacitor.config.ts` wraps `out/` as `dk.snakkespil.app` (the iOS bundle id; the Android app is built as `dk.mahoje.snakkespil`, see `APP_ID` in `android/app/build.gradle`). The app speaks every language in `src/locales/appLocales.ts` (Danish, English as Goodtalk, Swedish as Pratspel, Norwegian Bokmål as Pratespill, German as Plauderspiel, Dutch as Praatspel, French as Goodtalk, Spanish as Charlando): `bun run build:app` (`scripts/build-app.sh`) exports one app shell per language to `out/<code>/` (basePath `/<code>`) and writes `out/index.html`, which opens the stored language or else the device language (Danish gets Danish, Swedish gets Swedish, Norwegian `nb`/`nn`/`no` gets Norwegian Bokmål, German gets German, Dutch gets Dutch, French gets French, Spanish gets Spanish, everyone else English; `src/lib/appLang.ts`). Users pick a language from the list under Mere / More. Languages with `web: false` exist in the app only and cannot be built as a website. Adding a language: `docs/app-butikker.md`, "Et nyt sprog i appen". Apple rejected the separate Goodtalk app (`com.goodtalkcards.app`) under guideline 4.3 on 10 November 2026, so it is no longer built. Native-only code lives in `src/lib/platform.ts` (haptics, share sheet; no-ops on the web), `src/lib/native.ts` ("Dagens spørgsmål" local notifications, loaded on demand) and `src/components/NativeBoot.tsx` (status bar, splash, Android back button, notification taps, deep-reload guard). The service worker is disabled inside the apps. The websites' build swaps `@capacitor/core` and the app shell's `AppList`, `AppScreen` and `AppShelves` for small stand-ins (`siteStubAlias` in `next.config.ts`), so visitors do not download app code. A new export from one of them that shared code uses must be added to `src/lib/capacitor.web-stub.ts` or `src/components/app/web-stub.tsx`; CI checks that the native bridge and `AppScreen` are in the app and not on the websites.

- `android/`: `.forgejo/workflows/android.yml` builds an unsigned `.apk` on pull requests and master, and a signed `.aab`/`.apk` for a release (upload key in repo secrets and in Bitwarden, "Snakkespil: Android upload-keystore"). Google Play App Signing holds the app key. The Play app is `dk.mahoje.snakkespil` (a new app on the Mahoje organisation account): the older `dk.snakkespil.app` was transferred from the personal Play account and keeps the closed-test rule (12 testers for 14 days) before production. The iOS bundle id is still `dk.snakkespil.app`. Only a tag `app-v<version>` on master, or a manual run from master with the `upload` field on, signs the app and uploads it to the closed test track (`scripts/store/release-check.sh`, `scripts/store/play-upload.py`).
- `ios/`: Swift Package Manager project; `.forgejo/workflows/ios.yml` compiles it unsigned on the Mac runner. The same tag or manual run signs it with the Apple team's certificate and uploads it to App Store Connect. The steps are in `docs/app-butikker.md`, "Builds til butikkerne".
- After changing web code for the apps: `bun run cap:sync` (runs `scripts/build-app.sh` with `APP_BUILD=1`, which leaves out the 18+ deck so the app can carry a 13+ rating). Icons and splash screens: `bun run cap:assets`.

## Store texts and screenshots

`store/ios/<code>/`, `store/android/<code>/` and `store/iap/<code>.json` hold the App Store and Google Play texts for the eight app languages, one field per file; `store/locales.json` maps them to the stores' locale codes. `bun run check:store` (and the test `storeTexts.test.ts`) checks the character limits and the product rules. `scripts/store/screenshots.mjs` makes six screenshots per language and device (iPhone 6.9", iPad 13", Play phone) from the app export, on agent-worker. Details: `docs/app-butikker.md`, "Butikstekster som filer".

## In-app purchase (apps only, 2.2.0; trial and funnel in 2.3.0)

The apps are free with a real core and sell **one** non-consumable purchase, "Alle bunker" (no subscription; the price is set in the stores, never in code). The websites are free and unchanged: every lock is behind `APP_BUILD`/`isNative()` and is dead code in the web build.

- **Free:** 16 decks (about 1,270 cards: parforhold, foerste-date, kend-din-partner, familie, boern, barndom, venner, sjove, dilemmaer, dybe, filosofiske, droemme, fremtid, nytaar, juleaften-boern, juleaften-uden-boern), every game mode, favourites, streak, reminders, sharing, Rapportér, all eight languages, "Når det bliver svært", and "Dagens spørgsmål"/"Ugens kort" (drawn from free decks only without the purchase).
- **Paid:** the other 22 decks (about 1,570 cards; 21 outside Danish, `efterskolen` is Danish only). "36 spørgsmål" (`36-spoergsmaal`) is one of them in the apps and free on the websites. All cards are in the bundle, so the lock is UI only, on purpose.
- **Where:** `src/purchases/` (`products.ts` ids, `entitlements.ts` the one list of free and paid decks and `isDeckLocked`, `grandfather.ts`, `store.ts` the state machine, `revenuecat.ts` + `sdk.ts` the adapter around `@revenuecat/purchases-capacitor`, `runtime.ts`/`access.ts` the store and its React hooks). Shuffle all and pass the phone go through `playableCategories()` (`src/data/categories.ts`); search, "Vælg for os" (`ChooserTools`) and the runs of cards (`SequenceGame`) ask `isDeckLocked()` themselves; shelves, deep links and the purchase window are in `src/components/app/` (`AppShelves`, `Paywall`, `LockedDeck`, `AppPurchaseRows`) and the texts in `src/locales/<code>/iap.ts`.
- **Setup:** product `snakkespil_alle`, entitlement `alle`, offering `default`, package `$rc_lifetime`. Public SDK keys are build variables `NEXT_PUBLIC_REVENUECAT_IOS_KEY` and `NEXT_PUBLIC_REVENUECAT_ANDROID_KEY` (repo secrets `REVENUECAT_IOS_KEY`, `REVENUECAT_ANDROID_KEY`). Without a key nothing is sold, everything is open and the offer is hidden; `android.yml` and `ios.yml` refuse a signed build without the key.
- **Grandfathering ("behold det du har"):** everyone who had 2.1.x keeps every deck for good. Signals: any `samtale-spil-*` key in `localStorage` when 2.2.0 first starts (read before it writes anything), the result saved once in `localStorage` and `@capacitor/preferences` (never `false` over `true`), and on iOS RevenueCat's `originalApplicationVersion` (an integer <= `LAST_FREE_IOS_BUILD`, 1369). Known holes: someone who never drew a card has no data; Android has no store signal, so a reinstall before opening 2.2.0 loses it. Details in `docs/iap.md`.
- **New Year quiz (J4, 2.3.0):** three tracks in one quiz, free on the websites and in the apps. "The year 2026" for adults (the fact-checked questions from `~/dev/prompts/snakkespil/quiz-2026-fakta.json`, with their sources, in `src/data/nytaarsquiz/aaret-2026.ts`; the Danish list is v26-01..30 and the English list v26-10, 11, 13..40, and the other six app languages play the English list translated), kids (20 questions) and couples (20 guess-your-partner cards, scored by hand). Texts per language in `src/locales/<code>/nytaarsquiz.ts` (`@/locale/nytaarsquiz`), rules and score board in `src/lib/nytaarsquiz.ts`, the game in `src/components/nytaarsquiz/QuizGame.tsx`. Pages: `/nytaarsquiz/` and `/new-years-quiz/` (plus `/print/`, A4 with an answer key; websites only), the app screen is `page.app.tsx` (Danish) and `page.intlapp.tsx` (every other language). Featured next to the New Year deck 26 December to 6 January (`NytaarSpotlight`, dates in `src/lib/nytaar.ts`) and always in the list of other ways to play.
- **New Year and the 36 questions (2.3.0):** two decks in `src/data/questions/saeson.ts`, translated into all eight app languages (`src/locales/<code>/decks/seasonal.ts`). "Nytår" (`nytaar`, 40 cards) is free everywhere; it is featured at the top of the Spil/Play tab and on the front pages 26 December to 6 January (`NytaarSpotlight`), "Dagens spørgsmål" draws only from it 26 December to 1 January, and the reminder on 31 December has a New Year title. All dates are in `src/lib/nytaar.ts`. "36 spørgsmål" (`36-spoergsmaal`, ids `s36-1`..`s36-36`) rewords the 36 questions of Aron et al. (1997) in three sets of rising depth; it is on the paid list in the apps and free on the websites, where `snakkespil.dk/36-spoergsmaal/` and `goodtalkcards.com/36-questions/` explain the study and link to the deck (`StudyLanding`, hreflang in `src/locales/alternates.ts`).
- **Christmas Eve (2.3.0):** two decks in `src/data/questions/jul.ts` (38 cards each), translated into all eight app languages (`src/locales/<code>/decks/jul.ts`), free everywhere (also on the free list in `src/purchases/entitlements.ts`). "Juleaften med børn" (`juleaften-boern`, ids `julboern-1`..`julboern-38`) is for families with children from about five: questions the children answer, questions they put to the grown-ups and small tasks for the waiting. "Juleaften uden børn" (`juleaften-uden-boern`, ids `julvoksne-1`..`julvoksne-38`) is for couples, friends and grown-up families: traditions, memories, the year that went, gratitude and what Christmas means; not 18+. Both are featured at the top of the Spil/Play tab and on the front pages 21 to 25 December (`JulSpotlight`; the New Year deck takes over on 26 December), "Dagens spørgsmål" draws only from them on 24 December (also 25 December on the international sites), and the reminder on 24 December has a Christmas greeting. All dates are in `src/lib/jul.ts`. `snakkespil.dk/juleaften/` and `goodtalkcards.com/christmas/` (`JulLanding`, hreflang in `src/locales/alternates.ts`, 1200x630 share image from `renderJulOgImage`) present both decks.
- **Try three cards (2.3.0):** the first three cards turned in a locked deck are free (`src/purchases/trial.ts`); the fourth opens the purchase screen, which shows example cards, deck names with card counts, "one-time purchase, no subscription", Restore and the store price. Until 6 January 2027 a note says the price goes up afterwards (`offer.ts`, never a "normal" price). The funnel is measured with Umami events (`events.ts`), and the store review sheet is requested at a good moment only (`src/lib/review.ts`, `reviewRules.ts`: checked when a deck is played through: from the 3rd deck or 5th day of use, once per 60 days, never right after the purchase screen). Details: `docs/iap.md`.
- **Testing:** sandbox testers on iOS and licence testers on Android (`docs/iap.md`); the logic is covered by `src/__tests__/purchases/`.
- **Privacy:** RevenueCat receives an anonymous app user id, the purchase, device type/OS and the IP address (data processor). The privacy texts of the apps, `ios/App/App/PrivacyInfo.xcprivacy`, App Privacy and Data safety answers (also for the error reports) are in `docs/iap.md` and `docs/app-butikker.md`. The purchase changes nothing on the website's privacy page.

## Workplace pack (apps only, Danish, switched off)

"Arbejdspladspakken" (#148) is a separate one-time purchase with four decks for team meetings, 30 cards each: "Tryghed i teamet", "Nyt team", "Se tilbage" and "Trivsel i hverdagen". It is not a subscription: the store texts promise that the app has none. It is built but **switched off** with `WORK_PACK_LIVE = false` in `src/purchases/products.ts`. While it is off, no row or sentence about it is shown, its addresses answer like any unknown screen (links to `/spil/` on the website open the app), and the app never asks the store about it.

- **Entitlement:** its own. "Alle bunker" does not open it, it does not open "Alle bunker", and people who are grandfathered into every deck do not get it.
- **Cards:** `src/data/questions/arbejdsplads.ts` (ids `atryg-N`, `astart-N`, `aeval-N`, `atrivsel-N`, never changed or reused). They are not in `categories`, so they stay out of "Bland alle", the question of the day, search, print, statistics and the free website. Only the app's routes may import the file (tested).
- **Purchase:** `src/purchases/workPack.ts` (state machine) and `workPackAccess.ts` (hook), on the same RevenueCat adapter as "Alle bunker". Locked unless the entitlement is active, also in builds without a store key; the last answer is cached, so an owner can play offline. No trial cards: the screen shows one card per deck. Events: `WORK_EVENTS` in `events.ts`.
- **Screens:** `/arbejdsplads/` (the pack, from a row on the Spil and Mere tabs) and `/spil/arbejdsplads/<deck>/`. The row also hides itself if the store answers that the product does not exist.
- **Ids:** only in `src/purchases/products.ts`. The price is set in the stores; the app shows the store's own price.

### Switching it on

Nothing below has been created yet, and the price has not been chosen. The names must match exactly.

| What | Value |
|---|---|
| Product id (App Store Connect and Google Play) | `snakkespil_arbejdsplads` |
| Type | non-consumable (Apple), one-time product (Google) |
| RevenueCat entitlement | `arbejdsplads` |
| RevenueCat offering | `arbejdsplads` (keep `default` as the current offering) |
| RevenueCat package | `$rc_lifetime` (Lifetime) |

1. Choose the price, and create the product in both stores with the id above.
2. In RevenueCat, import the product for both apps, create the entitlement and the offering, and attach the products.
3. Update the texts that say the app has one purchase: the app's privacy text (`PrivatlivIndhold.tsx`), the FAQ on `/app/`, `docs/iap.md`, the review notes in `docs/app-butikker.md` and, if the pack is mentioned there, `store/`. "Intet abonnement" stays true.
4. Add the decks to `scripts/export-cards.ts`, so card reports carry the text, and deploy the Worker. A shared card links to `https://snakkespil.dk/arbejdsplads/` (`sharePath` in `WorkDeck.tsx`), which does not exist on the website: add the page or share another address.
5. Set `WORK_PACK_LIVE` to `true` in the version that goes to review together with the product, and test with a sandbox account (iOS) and a licence tester (Android): locked before the purchase, open after it, and found by "Gendan køb" on another phone.

## Answering apart (switched off)

"Svar hver for sig": two people answer the same question with video, sound or text when each has time. Nobody gets the other's answer before they have answered, and the server decides that, not the screen. The code is in `src/svar/`; websites and apps have no route to it.

```bash
bash scripts/build-in-tree.sh svar out-svar SVAR_BUILD=1
bun scripts/svar/demo-server.ts                              # http://localhost:3222
PLAYWRIGHT=<folder with playwright-core> node scripts/svar/walk.mjs svar-screens
```

This is a test version for made-up people. Answers are in memory; the page says so at the top.

**The lock** (`src/svar/client/`): answers are locked in the browser with [age](https://age-encryption.org/v1) (`age-encryption`, post-quantum hybrid keys), and the server has no key. `age.ts` is the only file that touches the library, and we have no cryptography of our own. Each person has a key in their browser (`keyring.ts`), each answer has a key of its own, and `talk.ts` hands that key on: locked to each of the two, and handed out by the server by the same rule as the answer. Each of these keys is signed by the one who gives it (ECDSA P-256 in the browser's WebCrypto), so knowing somebody's public key is not enough to send an answer in another's name. A link is a token for the server plus a code the server never gets; the code protects the exchange of public keys and the saved keys behind a return link. A return link is used up when the new browser says that it has kept the keys, and not before. The server refuses everything that does not look locked.

**The numbers the two read aloud** (`proof.ts`): whoever could change the link on its way, for example with a taken-over message account, could sit in between with keys of their own. So both screens show the same three numbers, worked out in each browser from both people's public keys, two nonces and the conversation, and nothing is locked to the other person before you have said yes yourself. It is an established pattern, not ours: a commitment first, then the nonces, then a short code. We follow the Numeric Comparison of [Bluetooth Core 5.4, Vol 3, Part H, 2.3.5.6.2](https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/Core-54/out/en/host/security-manager-specification.html); [ZRTP (RFC 6189, 4.4.1.1)](https://www.rfc-editor.org/rfc/rfc6189#section-4.4.1.1) explains why the commitment leaves an attacker one guess, and the form of the code (39 bits as three numbers) is the one in [Matrix's short authentication strings](https://spec.matrix.org/latest/client-server-api/#sas-method-decimal). The browser that made a link shows its nonce to one card only, so another try needs a new link that a person makes and sends, and there are at most 20 in a conversation. The numbers only help when the two **talk**: somebody who has taken over the account can answer in writing.

**Letting somebody in again**: the other person can do it with a new link, new numbers and a wait of 24 hours, or 72 when the old browser was in use within the last week. In the meantime the old browser shows a warning, and a no from there ends the request for good. The server cannot tell a stranger who asks from a stranger who has the stolen phone and says no, so the rules give neither of them anything:

- From the moment somebody asks until it is settled, neither of the two sees the other's answers or sends new ones. After a no it is the one who made the link who settles it, by opening again or by stopping. One of the two can therefore close the answers for both by asking for the other's place, but reads no more than the other while it lasts.
- Everybody keeps their own answers: to see, delete and stop from the browser that gave them, also during a dispute, after a stop, and after somebody else was let in. So a stolen phone still shows its owner's own answers.
- One request at a time in a conversation. While one place is in dispute nobody can ask for the other, so a thief cannot take both.
- After a no nobody can ask for that place before the browser that said no opens for it. A request that was called off can be made again a week after it was made. It does not run out by itself: that would open a stolen phone again.
- Whoever lets somebody in passes on the key to every answer, also to those they have not seen themselves. The key shows nothing without the answer, and the server hands that out by the same rule as always.

Somebody who waits to be let in has no place yet and cannot delete or stop; the other person can stop for them. When the thief with the phone says no, or asks for the other's place first, the owner cannot come back in, and stopping is what is left. A return link that was not used when somebody was let in can still delete its owner's answers and stop the connection, and nothing else. The wait, the closing and the warning are kept by the server. We have no address to warn people at, so somebody who does not open the page within the wait is not warned.

Only the two have the key. When both have lost their browsers and their return links, the answers are lost. Before the other person has said yes, and after a stop, one's own answer is lost when one's own way in is. The page says so before anybody answers.

What it does **not** promise: the page itself comes from us on every visit, the server sees names, times, kinds and sizes (a text is filled up to 4 kB, sound and video are not), it could hand out an older answer than the newest, and an answer only its owner could open is lost with their keys. The lock is a proposal: nobody outside has reviewed how we use age, and the key model has not been approved. Do not call it safe before both have happened.

 What is over is deleted: a round after 90 days, a guest's answer after seven days without a yes, an unfinished upload after an hour. `kill -USR2 <pid of the demo server>` makes it tomorrow. Before real people can use it, it needs an outside review of the lock and of the comparison, a database and storage in the EU, a limit on how often somebody may ask, reporting and blocking, terms, and tests on real phones. Video and sound are only recorded as MP4 with H.264 and AAC, because a locked answer cannot be converted for the other person. Browsers without it (Firefox, Chrome on Linux) are offered text. Not tested on real phones yet.

## Licence

Code and questions © Mahope. Bricolage Grotesque is used under the SIL Open Font License (`assets/fonts/OFL-bricolage.txt`).

The store links are the official badges, unchanged, in `public/badges/` (`StoreBadge`: Apple's SVG and Google's PNG trimmed of its transparent margin only, same visible height, at least 40 px, the badge text as alt text, Danish on snakkespil.dk and English elsewhere); Android sees the Google Play badge plus a small text link to the App Store, iPhone the App Store badge plus a link to Google Play, a computer both. Store promotion uses per-platform `STORES_LIVE` flags in `src/config/stores.ts`; both stores are live on both websites (the same app: App Store id6825365746, Google Play `dk.mahoje.snakkespil`). On iOS only the App Store link appears, on Android only Google Play, on desktop both. Every store link gets a campaign from `src/config/stores.ts` (App Store `ct`, Play `referrer` with UTM values) named after where it sits (`placement`: banner, footer, app-side, efter-10-kort, quiz, 36), and a click is the Umami event `app_butik_klik` with `butik` and `placering`; the banner sends `app_banner_vist` (`placering`) when shown and the box after 10 cards `app_skub_vist`. Apple's provider token (`pt`) is added when `APPLE_PROVIDER_TOKEN` is set. Both websites carry Safari's Smart App Banner (`apple-itunes-app` with `app-argument`); `AppBanner` (closable for 30 days, Android and desktop, fixed so nothing shifts, content pages only), `AppNudge` (one box after 10 cards turned in a session, at most once in 7 days, keys `samtale-spil-app-banner`/`-nudge`/`-nudge-kort`), `InstallTilbud` (the offer to save the website on the home screen, only in browsers on Android that offer installation, on the deck screens, cards three to nine of a session, closed for 30 days, key `samtale-spil-install-dismissed`, rules in `src/lib/installTilbud.ts`) and `AppPromo` (box with a `placement` prop, for the 36 page and the quiz) are websites-only: native builds omit all of them. `/app/` has a QR code drawn as SVG at build time (`src/lib/qr.ts`).

Deep links: `public/.well-known/apple-app-site-association` and `assetlinks.json` (nginx serves them as JSON with no redirect), the Associated Domains entitlement (`ios/App/App/App.entitlements`) and the Android intent filters with `autoVerify` make `snakkespil.dk/spil/…` and `goodtalkcards.com/play/…` open in the installed app; `deepLinkTarget` in `src/lib/appLang.ts` routes them to the right half. The two files carry the Apple Team ID and the SHA-256 of Google's app signing key, and the entitlement is part of signing (docs/app-butikker.md, "Dybe links").
