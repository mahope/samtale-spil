# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

Version 2.3.2 in `package.json`, `build.gradle` and `project.pbxproj`; not uploaded to the stores yet.

### Added
- Switched off: "Svar hver for sig", where two people answer the same question with video, sound or text when each has time, and see each other's answer when both have answered. Only `SVAR_BUILD=1` builds it, for an address of its own; websites and apps have no route to it. Test version: made-up people, answers in memory and not locked (README, "Answering apart")
- Apps (Danish), switched off: "Arbejdspladspakken", a separate one-time purchase with four new decks for team meetings (120 cards), with its own RevenueCat entitlement `arbejdsplads` (#148). Nothing is shown or sold until `WORK_PACK_LIVE` is set; the steps are in the README
- Websites: "Del som billede"/"Share as image" (#103). The share button on a card opens a dialog with the card drawn as a 1080x1350 PNG, shared as a file or downloaded where the browser cannot share files. Umami event `Del-billede` with `bunke` (the deck id, never the question)
- snakkespil.dk: pages for anniversaries, long distance and life stories under /spoergsmaal/, with 136 new questions that are not in any deck (#97)
- snakkespil.dk/til-arbejdspladsen/: a 30-minute conversation exercise for teams with twelve cards from the colleague deck (#99)
- snakkespil.dk: the 404 page has search and six deck shortcuts, and four guessed addresses redirect to the right deck (#102)
- snakkespil.dk: CollectionPage and ItemList JSON-LD on the pages under /spoergsmaal/ and /lege/ (#101)
- `docs/analyse-maal.md` lists every analytics event, and a test keeps it current (#104)
- CI scans tracked files for secrets (`scripts/secret-scan.py`) and checks the four season game pages (#42)
- Apps: errors and crashes are reported to our own server (fejlspor.mahoje.dk) without anything about the user. Privacy texts in all eight languages, the privacy manifest and the store answers say so. Off with an empty `NEXT_PUBLIC_FEJL_DSN`
- Websites and apps: game pages for bachelor and bachelorette parties, car trips and confirmations, with 30 cards each in all eight languages (#98)
- Websites: after three cards in a session, the game screen offers to save the site on the home screen (#96). Only in browsers on Android that offer installation, such as Chrome, and through their own dialog; on iPhone and iPad, Safari's own banner points to the app instead. Closed for 30 days once dismissed, gone from the tenth card, where the app box takes over, and never in app builds, the 18+ app or a site already opened from the home screen. goodtalkcards.com gets a web app manifest (`public/goodtalk-manifest.json`), which Chrome needs for this. Umami events `app_installation_vist`, `app_installation_klik` and `app_installation_afvist`

### Changed
- CI: the apps are signed and uploaded to Google Play and App Store Connect only by a tag `app-v<version>` on master, or a manual run with the `upload` field on. Pull requests and master build them without keys (`scripts/store/release-check.sh`)
- CI: every external step in the workflows is pinned to a commit, and a test keeps it so. `actions/setup-java` v6.3.0 and `android-actions/setup-android` v4.0.4
- Apps: the setup screens of Trappen, Send telefonen rundt and Gæt svaret have the app's navigation bar and tab bar (#108), and so do the frame before Svære samtaler and the empty screen of your own cards (#165)
- snakkespil.dk and the Danish app: a game page only gets the cards of its own deck, not all 2,700 (#166). The decks now come with the page's data, and search on /spil/ is fetched when the page is idle. CI checks it (`check:decks`)
- Websites: less JavaScript on every page (#100). The native bridge, the app shell and the apps' start-up code are no longer part of the websites' build (`siteStubAlias` in `next.config.ts`), and nginx compresses at level 6 instead of 1. The front page of snakkespil.dk sends 204 kB of gzipped JavaScript, down from 283 kB; browsers from the last years skip 40 kB of that
- Card reports answer in the app's language for every error (#116). The Worker must be deployed separately
- snakkespil.dk: the front page loads the card animation when the page is idle, not with the first load (#100)
- Websites: sharing a card as text and link takes one more tap, because the choice is in the same dialog. The apps share text and link at once, as before

### Fixed
- goodtalkcards.com: a shared card is saved under the deck's English name (`goodtalk-funny.png`), not the Danish id (`goodtalk-sjove.png`)
- Card reports: a card the Worker does not know yet is mailed with a note instead of being refused, so reports on new cards are not lost when the sites or apps are newer than the Worker. Ids must be lowercase letters, digits and single dashes, at most 40 characters. The Worker must be deployed separately
- The timer on a card waits while a dialog is open. Before, time could run out and deal the next card, which closed the report dialog in the middle of writing

### Security
- Statistics and error reports cut links before they are sent: clicks on links and files keep only the address, `utm_*` and `ref`, short addresses in error texts lose what stands after `#` and `?`, and codes in invitation links (`sv_...`) are removed from every field. No such links exist yet; this comes before they do
- Updated vulnerable transitive dependencies in `bun.lock`: `@babel/generator` 7.29.21 (with `parser`, `types` and two helpers), `cross-spawn` 7.1.2, `js-yaml` 4.3.3, `undici` 8.14.1 and `ws` 7.5.16. All are build or development tooling; none ships in the websites or apps
- Capacitor 8.7.1 (`android`, `ios`, `core`, `cli`; `capacitor-swift-pm` in `Package.swift`) fixes GHSA-jjx3-p5hf-mvvc in the native bridge. This one ships in the apps, so it reaches users with the next store build
- Next.js 16.5.3 (with `eslint-config-next` and `@next/bundle-analyzer`), `tar` 8.1.10 (through `@capacitor/cli`) and `flatted` 3.6.1 (through ESLint). The websites are static exports, so the Next.js server advisories did not apply to them

## [2.3.1] - 2026-12-22

### Added
- Apps: "Bedøm appen" and "Del appen" on the More tab open and share the store page for the phone's platform (#126)
- Goodtalk SEO (#130): JSON-LD on the home page, the tool pages and the two hubs, hreflang between /questions/ and /spoergsmaal/, links to the five biggest question sets, and /games/fun-challenges/ split into four sections with 100 ideas

### Fixed
- snakkespil.dk: every page in the sitemap has an og:image again; the game pages and overviews have their own (#131)
- A website link to a page the app does not have (`/spil/`, `/play/`, the 18+ deck, a newer deck) opens the app's first tab instead of a missing page
- A deck is played through only when every card of the chosen depth has been played; before, cards of other depths counted, so the celebration came too early and the pile started over
- A joker on the table is taken away by the timer and the keyboard too; before, it stayed there while unseen cards under it were marked as played
- "Bland forfra"/reshuffle in a locked deck opens the purchase screen once the three trial cards are used, instead of dealing free cards
- Restore purchase on a reinstalled iPhone recognises someone who had 2.1.x and opens every deck at once; before, it said there was nothing to restore
- Deep links can now verify: the real Apple Team ID and Play app signing fingerprint in `apple-app-site-association` and `assetlinks.json`, Associated Domains on the App ID, and the iOS entitlement back in signing

### Changed
- Search titles, headings and internal links on /spoergsmaal/graenseoverskridende/, /spoergsmaal/laer-hinanden-at-kende/, /print/ and towards /lege/sjove-udfordringer/ (#131)
- The websites use the official App Store and Google Play badges (Danish on snakkespil.dk, English elsewhere) instead of home-made buttons, and the bottom app banner is one compact row: icon, name, one line of text, the badge and a close button

## [2.3.0] - 2026-12-23

More people should be able to try and buy "Alle bunker", and Android gets the purchase for the first time (2.2.0 was never uploaded to Play). The websites are unchanged: free, no purchase screen, no lock.

### Added
- The New Year quiz (J4, 2.3.0) with three tracks: "Året 2026" (30 fact-checked questions per site, each with its sources), kids (20 questions about New Year, winter and fireworks safety) and couples (20 "guess your partner" cards, points given by hand). Players or teams, scoreboard, one card at a time with the answer and an explanation, a "Godt nytår" end screen with a share button, progress in `samtale-spil-nytaarsquiz`. Free on both websites and in the apps, on all eight app languages
- `snakkespil.dk/nytaarsquiz/` and `goodtalkcards.com/new-years-quiz/` (indexable, canonical, sitemap, hreflang, FAQPage JSON-LD, source links, `AppPromo` placement `quiz`) and print pages `/nytaarsquiz/print/` and `/new-years-quiz/print/` (CSS print to A4, all tracks and an answer key at the back, "Save as PDF" in the browser). Umami events `Nytårsquiz startet`, `Nytårsquiz gennemført` and `Nytårsquiz print åbnet`
- Try three cards of every locked deck in the apps: the first three cards turned face up are free, the fourth opens the purchase screen. The three cards are remembered per deck. Everyone who had 2.1.x still has every deck
- A better purchase screen: example cards from the locked decks, every deck with its card count (from the data), "one-time purchase, no subscription", Restore purchase, and the price from the store
- A note on the purchase screen through 6 January 2027 (all eight languages): the New Year price ends and the price goes up afterwards. It disappears by itself from 7 January and never shows a "normal" price
- Purchase funnel events in Umami, named after the locked event contract: `laast_bunke_aabnet`, `proevekort_vendt`, `koebsskaerm_vist` (with where from: fourth card, locked deck or More), `koeb_klik`, `koeb_gennemfoert` (no revenue), `koeb_afbrudt`, `koeb_gendan` and `anmeldelse_spurgt`. No personal data
- The store review sheet (`@capacitor-community/in-app-review` 8.0.0), at a good moment only: asked when a deck is played through, once that is the third deck or the fifth day of use has passed, at most once every 60 days and never right after the purchase screen or a purchase. Apps only
- Purchase texts for the new parts in all eight app languages, checked by tests
- Android: the BILLING permission is stated in the manifest, and Android users of 2.1.x are grandfathered the same way as on iOS (tested)
- Two Christmas Eve decks, "Juleaften med børn" and "Juleaften uden børn" (38 cards each), in all eight app languages and on both websites, free everywhere (also in the apps); featured on the front pages and the Spil/Play tab 21 to 25 December, with "Dagens spørgsmål" and a Christmas reminder greeting on 24 December
- Landing pages `snakkespil.dk/juleaften/` and `goodtalkcards.com/christmas/` with a share image, canonical, sitemap and hreflang
- Two decks in all eight app languages and on both websites: "Nytår" (40 cards, free everywhere) and "36 spørgsmål" (36 cards after Aron et al. 1997, in three sets; paid in the apps, free on the websites)
- New Year week: "Nytår" is featured on the front pages and the Spil/Play tab 26 December to 6 January, "Dagens spørgsmål" draws from it 26 December to 1 January, and the reminder on 31 December has a New Year title
- Landing pages `snakkespil.dk/36-spoergsmaal/` and `goodtalkcards.com/36-questions/` about the study, with the questions, canonical, sitemap and hreflang
- The websites now lead to the app (J2): both stores are live (`STORES_LIVE`), the store URLs in `src/locales/*/site.ts` point at App Store id6825365746 and Google Play `dk.mahoje.snakkespil` on every language, and "Kommer snart"/"Coming soon" is gone (a test and CI fail if it returns)
- Store links carry campaigns (`src/config/stores.ts`): App Store `ct=<placement>`, Play `referrer=utm_source…&utm_campaign=<placement>`; each click is the Umami event `app_butik_klik` with `butik` and `placering` (banner, footer, app-side, efter-10-kort, quiz, 36); the banner sends `app_banner_vist` and the box after 10 cards `app_skub_vist` (the locked event contract)
- `AppPromo` (`placement` prop) for the 36 page and the quiz, `AppBanner` (closable, Android and desktop, fixed so there is no layout shift, content pages only) and `AppNudge` (one box after 10 cards turned in a session, at most once every 7 days). None of them exist in app builds
- `<meta name="apple-itunes-app">` with `app-argument` on both websites
- `/app/` landing pages (da, en): three benefits, store buttons, a QR code drawn as SVG at build time (`src/lib/qr.ts`, no package and no external service) and an FAQ with "Er appen gratis?"
- Deep links: `public/.well-known/apple-app-site-association` and `assetlinks.json` (placeholders for Team ID and Play signing fingerprint, see docs/app-butikker.md), the iOS Associated Domains entitlement file (not wired into signing until the capability is on for the App ID), the Android intent filters with `autoVerify`, nginx serving both files as JSON, and the app opening `snakkespil.dk/spil/…` and `goodtalkcards.com/play/…` in the right half (`deepLinkTarget`)
- Store texts for 2.3.0 in all eight app languages as files under `store/` (App Store and Google Play fields, the purchase "Alle bunker"), a limits check (`bun run check:store`, tested) and a screenshot script (`scripts/store/screenshots.mjs`). No app code changed

### Changed
- Locked decks on the shelves now open the deck (with the trial) instead of going straight to the purchase screen
- The Google Play upload in `android.yml` is no longer paused: every master build uploads to the closed test track again (`PLAY_UPLOAD_PAUSE` is gone)
- Plausible is removed everywhere: the websites and apps only report to the self-hosted Umami (stats.mahoje.dk). Every pageview goes through `data-before-send`, which keeps only the path plus utm_* and ref, and the websites set `data-domains`
- The public stats page (`GET /api/stats` in the Worker) reads the Umami REST API instead of the Plausible Stats API. The Worker needs the secret `UMAMI_API_KEY`
- Outbound links, file downloads and form submissions are still counted on snakkespil.dk and in the Danish apps, now as Umami events with the same names (`Outbound Link: Click`, `File Download`, `Form: Submission`)
- Privacy texts in all languages mention only Umami

## [2.2.0] - 2026-12-05

The apps get a free core and one one-time purchase, "Alle bunker" (RevenueCat, `snakkespil_alle`). The websites stay free and unchanged.

### Added
- The apps: 13 decks (about 1,160 cards), every game mode, favourites, streak, reminders, sharing, "Dagens spørgsmål" and all eight languages stay free. The other 21 decks (about 1,530 cards) open with a one-time purchase; there is no subscription
- Purchase window, "Gendan køb" and "Lås op" on the More tab, a lock mark on paid decks, and a short explanation when a paid deck is opened by a link or reminder
- Everyone who had 2.1.x installed keeps every deck for good (grandfathering, see README)
- Privacy texts and store answers for the purchase (RevenueCat as data processor)

The decks, game modes and pages below shipped with the 2.1.x apps and the website before the purchase.

### Added (earlier)
- Ten audience decks (new parents, parents again, student life, upper secondary, boarding school, three school levels, scouts, Gilwell) and Følelseskort for children; 30 more first-date cards
- Decks grouped by audience on the chooser, the home page and /spoergsmaal/
- Card types (task, point-at with a 3-2-1 countdown, never-have-I-ever, joker) and a "family friendly" filter
- Game modes: Gæt svaret (secret answers and points for Kend din partner), Året der gik (four rounds), a joker about every tenth card and a closing card
- /dagens-spoergsmaal/ (same card as the app reminder), /generator/, four guides under /guide/, crush, date night and Valentine's pages, five alcohol-free party games and wedding games under /lege/
- Free A4 print PDFs for every deck under /print/
- snakkespil.com redirects to snakkespil.dk

### Changed
- The native apps no longer contain the 18+ deck (rated for a younger audience); CI fails if an adult card leaks into the app build
- Tests guard: no alcohol on any card outside 18+, curated page counts, print font coverage

## [2.1.0] - 2026-10-20

### Added
- Six research-based decks (Tak, Kend din partner, Gode nyheder, Nyt og ukendt, Svære samtaler with a fixed frame, Familiehistorier), 70 cards each
- More cards in every deck and a frank, consent-aware 18+ deck (125 cards); "I må altid sige pas" on the adult screen
- Game modes: Trappen, Aftensmad, "Spørg videre" follow-ups, weekly reminder ("Ugens kort")
- `/lege/` with Christmas, office party, New Year and dinner party games, each with a playable 30-card deck
- `/saadan-spiller-i/` with guidance and verified Danish help lines; `docs/forskning.md` with 46 sources
- "Rapportér" button on cards and `/statistik/samlet/` with public totals, via a Cloudflare Worker
- Native iOS and Android apps (Capacitor) with haptics, share sheet and local reminders; signed Android builds in CI

### Changed
- Content-Security-Policy is enforced; `npm audit` in CI; Renovate replaces Dependabot
- `useLocalStorage` uses `useSyncExternalStore` (no hydration errors) and keeps working when storage is unavailable

## [2.0.0] - 2026-10-20

### Changed
- New name and look: Snakkespil, "spillebordet" design with a deck colour and pattern per category
- Question pages under `/spoergsmaal/<deck>/` with every question in the HTML; play screens are `noindex`
- Pass-the-phone mode replaces the BroadcastChannel "multiplayer", which only worked between tabs in one browser
- Points, streak and badge pop-ups removed from the play screen; statistics are still recorded
- Next.js 16.4, React 19.3, Motion 14, TypeScript 6, Vitest 5, Node 24
- Repo moved to Forgejo; CI on Forgejo, deploy to Dokploy on push

### Added
- 6 decks (Venner, Første date, Børn, Kollegaer og team, Højtider, Selvindsigt): 1,035 questions in total
- PNG favicon, PWA and store icons; PNG share images per page
- Privacy and about pages
- Plausible events for game start, completion, favourites and card draws
- Security headers (HSTS, nosniff, referrer and permissions policy, CSP report-only)

### Fixed
- Direct links to subpages returned 403 or redirected to port 3000
- Canonical URLs, sitemap and robots pointed to the old GitHub Pages address
- 82 questions with anglicisms, awkward phrasing or wrong depth

## [1.0.0] - 2026-02-01

First version: 10 decks with 500 questions, card flip, favourites, progress, statistics and PWA support.
