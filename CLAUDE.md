# Snakkespil

Gratis danske samtalekort: https://snakkespil.dk. Mads' eget produkt uden kunder (egne interne systemer, jf. global CLAUDE.md).

## Hvor ting bor

- **Repo:** Forgejo `git.mahoje.dk/mahope/samtale-spil` (primær). GitHub `mahope/samtale-spil` er push-spejl uden Actions. PR'er og issues med `tea` (login `mahoje`).
- **CI:** `.forgejo/workflows/ci.yml` på Forgejo-runneren: tsc, lint, vitest, build, eksporttjek, `nginx -t`.
- **Deploy:** push til `master` -> Forgejo-webhook -> Dokploy-appen `snakkespil` (worker1) bygger `Dockerfile` (Node 24 -> nginx). Detaljer i wikien (`samtale-spil`).
- **Analytics:** Umami på stats.mahoje.dk (den gamle statistiktjeneste er lukket 20/12-26). Events via `src/utils/track.ts` (danske eventnavne, uændrede, fordi den importerede historik bruger dem). Umami-id'et står i `src/locales/<sprog>/site.ts` (`umamiId`), taggene i `src/app/layout*.tsx` med `data-before-send="umamiBeforeSend"` (scrub i `src/config/headScripts.ts`: kun sti plus utm_* og ref). Websitenes tag har `data-domains`; apperne har ikke (hostnavnet er localhost). Statistiksiden læser Umamis REST API i `worker/src/umami.ts` (Worker-secret `UMAMI_API_KEY`). CSP i `deploy/security-headers.conf`.
- **Gammel adresse:** mahope.github.io/samtale-spil er en redirect-stub til snakkespil.dk.

## Apps (Capacitor)

- `dk.snakkespil.app`, iOS og Android fra samme `out/`, på alle sprogene i `src/locales/appLocales.ts` i ét build (dansk og engelsk fra 2.1.0, svensk fra fase 1, norsk bokmål, tysk, hollandsk, fransk og spansk fra fase 2 af flere sprog (2.1.2); se nedenfor). Native kode kun i `src/lib/platform.ts`, `src/lib/native.ts`, `src/components/NativeBoot.tsx` og `NativeReminders.tsx`; alt andet skal virke uændret på web.
- Begge apps er en app-skal, ikke hjemmesiden: fire faner, navigationsbjælke og liste-komponenter i `src/components/app/` (fælles; fanerne for hver app står i `tabs.ts`). Hvert rutetræ vælges med `pageExtensions` i `next.config.ts`: Snakkespils danske halvdel (`APP_BUILD=1`) bygger `src/app/**/*.app.tsx` (Spil `/`, I dag, Favoritter, Mere), den engelske halvdel, Goodtalk (`APP_BUILD=1 SITE_LOCALE=en`), bygger `*.intlapp.tsx` (Play `/`, Today, Favorites, More) og 18+ (`APP_VARIANT=voksen`) bygger `*.voksen.tsx` (Bunker `/`, I aften, Favoritter, Mere). Websites (uden `APP_BUILD`) bygger stadig `page.tsx` og `*.intl.tsx` og må ikke ændre markup. `<html data-shell="app" data-platform="ios|android|web">` vælger udseende; Tailwind-varianten `android:` giver Material, standarden er iOS. Preview i browser: `?platform=ios|android`. Web-sider og app-skærme deler indholdskomponenter (fx `FavoritterIndhold`, `OmIndhold`, `src/intl/content.tsx`). Skallens egne tekster kommer fra `ui.shell` i `src/locales/<sprog>/ui.ts`; ingen dansk tekst i den engelske halvdel (CI tjekker det). `@/locale/ui` peger på `ui.app.ts` i alle app-builds, så spillenes tilbage-link går til `/`. I den engelske halvdel peger `@/locale/site` desuden på `site.app.ts`, som slår hjertet på kortene til (hjemmesiden har ingen favoritter); et nyt sprog skal også have en `site.app.ts`. Første fane skal være `/`: Androids tilbage-knap forlader appen derfra og går dertil fra de andre faner (`navState.androidBack`, fanerødderne registrerer `AppShell`). CI kører `bun run check:links` på hver halvdel og på 18+: intet internt link må pege på en side, der ikke findes i appen, og i Snakkespil må intet link forlade sin `basePath`.
- Android bygges og signeres i `.forgejo/workflows/android.yml` (upload-nøgle i repo-secrets + Bitwarden). iOS kompileres i `ios.yml` på `mahope-mac`; signering/TestFlight kræver Mads' Apple-certifikater.
- `android/` og `ios/` genereres/synkes på agent-worker (`bun x cap sync`), ikke på PC'en.
- Android-appen i Google Play er `dk.mahoje.snakkespil` (ny app på Mahoje-kontoen, fordi den overførte `dk.snakkespil.app` beholdt kravet om 12 testere i 14 dage). iOS-bundle-id'et er stadig `dk.snakkespil.app`. Se docs/app-butikker.md.
- Dansk og engelsk i én app: Apple afviste den separate Goodtalk-app (`com.goodtalkcards.app`) 10/11-26 efter 4.3, så Goodtalk er nu Snakkespils engelske sprog, og `com.goodtalkcards.app` bygges ikke. `scripts/build-app.sh` bygger én Next-eksport pr. sprog i `src/locales/appLocales.ts` med `basePath` `/<kode>` (`/da`, `/en`, `/sv`, `/nb`, `/de`, `/nl`, `/fr`, `/es`) og skriver `out/index.html` fra `src/lib/appLang.ts`. Den vælger sprog ved start: gemt valg (`samtale-spil-app-sprog`) før enhedssproget efter listens `device` (i dag giver da dansk, sv svensk, nb/nn/no norsk bokmål, de tysk, nl hollandsk, fr fransk, es spansk og alt andet engelsk). Sprogvalget er en liste med alle sprog på Mere/More. Capacitors server svarer `out/index.html` på enhver sti uden filendelse, så skift mellem halvdelene går altid til en fil (`/en/more/index.html`), og app-layoutene fjerner `index.html` fra adressen før routeren starter. Brug `withoutBase()` på `window.location.pathname`; `Link` og `router` tilføjer selv `basePath`, men et almindeligt `<a href="/...">` gør ikke (check-links fanger det). Påmindelser bærer stien med sprog (`/da/spil/...`, `/en/daily-question/`), og den halvdel, der åbnes sidst, planlægger dem på sit sprog. Hjemmeskærmens navn følger telefonens sprog (Goodtalk på engelsk og fransk, Pratspel på svensk, Pratespill på norsk, Plauderspiel på tysk, Praatspel på hollandsk, Charlando på spansk; `ios/App/Sprog` via byggefasen »Localize the name«, `android/app/src/sprog`), kun for hovedappen (iOS `dk.snakkespil.app`, Android `dk.mahoje.snakkespil`), ikke for 18+-appen.
- Flere sprog (Mads 16/11-26: sv, nb, de, nl, fr, es i samme app): `src/locales/appLocales.ts` er den eneste liste over app-sprog, og `build-app.sh`, `appLang.ts` (start, sprogliste på Mere/More, påmindelser), `next.config.ts` og testene læser den. Alle sprog undtagen dansk bygger `*.intlapp.tsx` med tekster fra `src/locales/<kode>/` (`screens.ts`, `content.tsx`, `ui.ts`, bunker, lege); intet hårdkodet sprog i det fælles træ. Sprog med `web: false` (svensk = Pratspel) findes kun i appen: `next.config.ts` nægter at bygge dem uden `APP_BUILD=1`, så de får aldrig domæne eller sitemap. `src/__tests__/appLocales.test.ts` kræver samme bunker, kort-id'er og lege som engelsk, ingen tomme tekster eller engelske/danske rester, og hjemmeskærmsnavn på iOS og Android. Opskrift på et nyt sprog: `docs/app-butikker.md`, »Et nyt sprog i appen«.
- Snakkespil 18+ bygges fra samme `android/`/`ios/` med `APP_VARIANT=voksen`: `capacitor.config.ts` vælger id og navn, og CI giver `APP_ID`/`APP_NAME` til Gradle og `PRODUCT_BUNDLE_IDENTIFIER`/`APP_DISPLAY_NAME` til Xcode (matrix i `android.yml` og `ios.yml`).
- Snakkespil 18+ (`dk.snakkespil.voksen`, #57) bygges med `APP_VARIANT=voksen`: kun ruterne `src/app/**/*.voksen.tsx`, bunkerne i `src/voksen/decks.ts` og en alderskontrol (`AgeGate`), som `layout.voksen.tsx` lægger foran hele skallen. Mørkt blommefarvet tema som standard (`src/voksen/voksen.css`, themeColor #1d1820). Udfordringerne (`src/data/questions/udfordringer.ts`, id `hot-N`) findes kun i den app. Klientkode i 18+ må ikke importere `@/data/categories` (så kommer børne- og familiekort med i bundlen, og guarden i `android.yml` fejler); bunkenavne sendes fra serveren. Indholdsgrænsen står i `docs/app-butikker.md`.
- App-builds kører med `APP_BUILD=1`: `next.config.ts` aliaser `@/data/questions/voksne` til den tomme `voksne.app.ts`, så appen er uden 18+ og kan mærkes 12+ (#54). Workflowene fejler, hvis et voksenkort findes i `out/`. Butikstekster: `docs/app-butikker.md`.

- Hjemmesiderne viser appen på `/app/` (med QR-kode, tegnet som SVG ved build i `src/lib/qr.ts`), i footeren og i `AppPromo`, `AppBanner` og `AppNudge` (kun websites; app-builds har dem ikke). Butiks-URL'erne står i `src/locales/<sprog>/site.ts` (`apps`, ens på alle sprog: App Store id6825365746, Play `dk.mahoje.snakkespil`), og begge butiksflag i `STORES_LIVE` er `true`. "Kommer snart"/"Coming soon" må ikke findes (test og CI). Butikslinks bygges med `storeUrl()` i `src/config/stores.ts` (kampagne efter `placement`), og hvert klik er eventet `app_butik_klik` (`butik`, `placering`); banneret sender `app_banner_vist` (`placering`), når det vises, og boksen efter 10 kort `app_skub_vist` (den låste eventkontrakt). Dybe links: `.well-known/`-filerne i `public/`, entitlement og intent-filtre; Team-ID og Play-fingeraftryk er pladsholdere (docs/app-butikker.md, »Dybe links«). Banneret lukkes i 30 dage og boksen efter 10 kort vises højst hver 7. dag (`src/lib/appPromo.ts`).
- Menuen på hjemmesiderne (`src/components/site/SiteNav.tsx`) deles af den danske header og Goodtalks `src/intl/Chrome.tsx`: menupunkter inline fra `lg`, ellers et fuldskærmsark (modal `<dialog>`). Spilskærmene har deres egen header.

## Butikstekster (2.3.0)

Butikstekster ligger som filer i `store/` (iOS, Android, købet) for alle 8 app-sprog, og `src/__tests__/storeTexts.test.ts` tjekker tegngrænser og regler (ingen pris, ingen AI-leverandør, ingen urimelige påstande, butiksnavn starter med hjemmeskærmsnavnet). Ret teksten i filerne og kør `bun run check:store`. Skærmbilleder genereres af `scripts/store/screenshots.mjs` (ikke i git). Se `docs/app-butikker.md`.

## Engangskøb i appen (2.2.0, prøvekort og måling fra 2.3.0)

Apparne er gratis med 14 bunker og alle spil, og ét engangskøb, »Alle bunker« (`snakkespil_alle`, RevenueCat), åbner de 22 andre. Websitet er gratis og uændret: al gating ligger i `src/purchases/` og bag `APP_BUILD`/`isNative()`. Listen over gratis og betalte bunker står kun i `src/purchases/entitlements.ts`; blandede puljer går gennem `playableCategories()`. Uden RevenueCat-nøgle sælges intet, og alt er åbent; release-workflowene afviser et signeret build uden nøgle. Alle med 2.1.x beholder alle bunker (grandfather, `src/purchases/grandfather.ts`). Alt til butikkerne står i `docs/iap.md`; ingen pris i butikstekster eller kode.

## Nytår og »36 spørgsmål« (2.3.0)

To bunker i `src/data/questions/saeson.ts`, på alle 8 app-sprog (`src/locales/<kode>/decks/seasonal.ts`, kort-id'er `nytaar-N` og `s36-N`). »Nytår« (`nytaar`) er gratis overalt; datoerne står kun i `src/lib/nytaar.ts`: fremhævet øverst i Spil/Play-fanen og på forsiderne 26/12-6/1 (`NytaarSpotlight`, datoen læses i browseren), Dagens spørgsmål og Ugens kort trækker kun fra bunken 26/12-1/1 (`dagensPulje`, aldrig ellers), og påmindelsen 31/12 har en nytårstitel (`reminders.newYearsEve`). »36 spørgsmål« (`36-spoergsmaal`) er omformuleret efter Aron et al. (1997) og står på den betalte liste i apperne, men er gratis på websitene, hvor `/36-spoergsmaal/` og `/36-questions/` (`StudyLanding`, hreflang i `alternates.ts`) forklarer studiet. Siderne har et appbanner-område (`data-app-promo="36"`), som J2's `AppPromo` kan overtage.

## Juleaften (2.3.0)

To gratis bunker i `src/data/questions/jul.ts`, på alle 8 app-sprog (`src/locales/<kode>/decks/jul.ts`, kort-id'er `julboern-N` og `julvoksne-N`): »Juleaften med børn« (`juleaften-boern`, børn fra ca. 5, også spørgsmål børnene stiller de voksne og små opgaver) og »Juleaften uden børn« (`juleaften-uden-boern`, ikke 18+, kan bruges med svigerforældre, forsigtigt om svær jul og aldrig som første kort). Ingen gaver, julemand, penge eller tab som tvungne emner (testen i `src/__tests__/jul.test.ts` vogter det). Begge står på den gratis liste i `src/purchases/entitlements.ts`. Datoerne står kun i `src/lib/jul.ts`: fremhævning 21/12-25/12 (`JulSpotlight`, `JulSpotlightDa`, `src/intl/JulSpotlightIntl.tsx`; nytårsbunken overtager 26/12), Dagens spørgsmål 24/12 (25/12 på intl, parameteren `intl` i `dagensPulje`), påmindelsen 24/12 har en julehilsen (`reminders.christmasEve`). Landingssiderne `/juleaften/` og `/christmas/` er `JulLanding` med OG-billede fra `renderJulOgImage`; hreflang i `julLanguages`.

Fra 2.3.0: de første tre kort, der vendes i en låst bunke, er gratis (`src/purchases/trial.ts`, gemt som `snakkespil-iap-trial`, bevidst uden præfikset `samtale-spil-`); det fjerde åbner købsskærmen (`/laas-op/?kilde=…`, `/unlock/?kilde=…`), som viser eksempelkort, bunker med antal kort, prisen fra butikken og Gendan køb. Til og med 6/1-2027 står nytårsteksten `iap.newYear` (`offer.ts`; aldrig en førpris). Købstragten måles med Umami-events fra `src/purchases/events.ts`, og anmeldelsesarket (`src/lib/review.ts`) kun i appen efter reglerne i `reviewRules.ts`. Detaljer i `docs/iap.md`.

## Arbejdsgang uden aftryk på PC'en

Byg aldrig lokalt. Rediger og commit lokalt; byg og test på agent-worker (Tailscale) eller i CI:
- Preview: tar arbejdstræet til `agent-worker:/home/mads/snakkespil-preview`, kør `bun install --frozen-lockfile` (kun ved ny lockfil), `bun run build` (website) eller `bash scripts/build-app.sh` (appen, åbn `/?platform=ios`), og server `out/` på `http://agent-worker:3100`.
- Lockfil: generér den på Linux (`bun install --lockfile-only` på agent-worker; bun 1.4.4 fastsat i `packageManager`, `bun.lock` er den eneste lockfil), ellers mangler Linux-optionals.
- Ikoner: `node scripts/generate-icons.mjs` på agent-worker, kopiér PNG/ICO tilbage.

## Internationale sites (#30)

- `SITE_LOCALE` (build-argument, standard `da`) vælger site: `da` er snakkespil.dk, `en` er Goodtalk på goodtalkcards.com. Andre værdier fejler buildet.
- Internationale sites bygges kun af rutefilerne `src/app/**/*.intl.tsx` (`pageExtensions`), så den danske site er uændret. Sprogbestemte tekster og kort kommer i `src/locales/<sprog>/` med samme kort-id'er som dansk.
- Goodtalk er lanceret (indekseres). hreflang mellem bunker på begge sprog kommer fra `src/locales/alternates.ts`. CI bygger den engelske variant på hver PR.

## Regler for koden

- Spørgsmåls-id'er må aldrig ændres eller genbruges: favoritter og fremskridt i localStorage peger på dem. Nye spørgsmål får nye id'er.
- localStorage-nøglerne hedder stadig `samtale-spil-*`. Lad dem være.
- Farver pr. kategori kommer kun fra `src/data/decks.ts`. Testen kræver AA-kontrast mellem `bg` og `ink`.
- Spilskærme (`/spil/...`, favoritter, statistik, egne spørgsmål, send rundt) er `noindex` via `appScreenMetadata`. Indhold til søgning hører under `/spoergsmaal/`.
- Canonical sættes pr. side, aldrig i et layout (Next arver `alternates` til alle børn).
- Antal spørgsmål i tekster afledes af data (`src/config/site.ts`), aldrig hardkodet.
- Dansk UI-tekst: ingen anglicismer, ingen pointtal eller emoji-pynt i UI (undtagen gættetilstandens point i /spil/gaet/, som spillerne selv slår til), ingen "→" i knapper.

## Kommandoer

```bash
bun run typecheck && bun run lint && bun run test:run && bun run build
```
