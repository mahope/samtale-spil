# Alle bunker: engangskøbet i appen (2.2.0)

Beslutning (Mads, 5/12-2026): appen har en gratis, brugbar kerne og **ét** billigt engangskøb (non-consumable, ca. 19 kr., prisen sættes i butikkerne og står aldrig i koden eller i butikstekster). Ingen abonnement. **Websitet snakkespil.dk er gratis og uændret**; al gating ligger i app-træerne (`*.app.tsx`, `*.intlapp.tsx`) og i `src/purchases/`, som er død kode i weblaget (`APP_BUILD` er tom dér).

Leveren er RevenueCat (`@revenuecat/purchases-capacitor` 15.0.0, se »Pakken« nederst). Mønstret er Sussli's (`whitenoise-app`), tilpasset Capacitor.

## Produkt og ids

| Hvad | Værdi |
|---|---|
| Visningsnavn | Alle bunker (lokaliseres, se nedenfor) |
| App Store: produkt-id | `snakkespil_alle`, type **Non-Consumable**, i appen `dk.snakkespil.app` |
| Google Play: produkt-id | `snakkespil_alle`, **Engangsprodukt** (one-time product, køb), i appen `dk.mahoje.snakkespil` |
| RevenueCat: entitlement | `alle` |
| RevenueCat: offering | `default` med pakken `$rc_lifetime` (Lifetime) |
| Offentlige SDK-nøgler | iOS `appl_…` og Android `goog_…`, som build-miljøvariabler `NEXT_PUBLIC_REVENUECAT_IOS_KEY` og `NEXT_PUBLIC_REVENUECAT_ANDROID_KEY` |
| Repo-secrets (Forgejo) | `REVENUECAT_IOS_KEY` og `REVENUECAT_ANDROID_KEY` (workflowene sender dem videre som `NEXT_PUBLIC_…`) |

Produkt-id, entitlement og offering står kun i `src/purchases/products.ts`. Hvad der er gratis og betalt står kun i `src/purchases/entitlements.ts`.

Uden nøgle (udvikling, tests, PR-builds, websitet) sælges intet: alt er åbent, og købstilbuddet er skjult. Release-workflowene afviser et signeret build uden nøglen (`.forgejo/workflows/android.yml` og `ios.yml`, trinnet »Require the RevenueCat key«), og Gradle (`checkStoreKey` i `android/app/build.gradle`) og Xcode (`ios/App/check-store-key.sh`) stopper et udgivelsesbyg uden nøglen i webindholdet, også lokalt og tjekker bagefter, at nøglen faktisk står i `out/`.

## Gratis og betalt

**Gratis kerne** (16 bunker, ca. 1.270 kort): parforhold, foerste-date, kend-din-partner, familie, boern, barndom, venner, sjove, dilemmaer, dybe, filosofiske, droemme, fremtid, nytaar (Nytår, fra 2.3.0), juleaften-boern og juleaften-uden-boern (Juleaften med og uden børn, fra 2.3.0). Dertil nytårsquizzen (tre spor, fra 2.3.0) og alle spiltilstande (Trappen, Aftensmad, Året der gik, Bland alle, Send telefonen rundt, Gæt svaret, Vælg for os, Kun familievenlige, Spørg videre, egne spørgsmål, søgning), favoritter, streak, påmindelser, deling, Rapportér, alle 8 sprog, »Når det bliver svært« og hjælpelinjerne. **Dagens spørgsmål og Ugens kort er gratis**: uden køb trækkes de kun fra gratis bunker.

**Betalt, »Alle bunker«** (22 bunker, ca. 1.570 kort): intimitet, fortid, selvindsigt, tak, gode-nyheder, nyt-og-ukendt, svaere-samtaler, familiehistorier, kollegaer, hoejtider, foelelseskort, nye-foraeldre, foraeldre-igen, studieliv, gymnasiet, efterskolen (kun dansk), indskolingen, mellemtrinnet, udskolingen, spejder, gilwell, 36-spoergsmaal (36 spørgsmål, fra 2.3.0; gratis på websitet). På de andre sprog er det 21 bunker (efterskolen findes kun på dansk).

Alle kortene ligger i appens bundle, så låsen er kun UI. Det er bevidst: det er et 19-kroners køb, ikke kopibeskyttelse. Låste bunker vises med et låsemærke på hylden og åbner købsvinduet (`/laas-op/` på dansk, `/unlock/` på de andre sprog). Åbnes en betalt bunke via et dybt link, en påmindelse eller en favorit, vises en kort forklaring med vej til købsvinduet (`LockedDeck`), aldrig en tom skærm.

## Behold det du har (grandfather)

Alle der havde 2.1.x installeret får **alle bunker åbne for evigt** (`legacy`). 2.1.x skrev intet installations- eller versionsmærke, så tre signaler kombineres (`src/purchases/grandfather.ts`):

1. **Data:** findes mindst én `samtale-spil-*`-nøgle i `localStorage`, når 2.2.0 starter første gang, er brugeren legacy. Aflæsningen sker, når modulet indlæses, før noget i 2.2.0 har skrevet. Nøglerne er dem 2.1.2 (`f045c75`) skrev.
2. **Markør:** resultatet gemmes én gang i `localStorage` og i `@capacitor/preferences` (`snakkespil-iap-legacy`), så en oprydning af WebView'en ikke fjerner det. `false` skrives aldrig over `true`. Efter første gemning ignoreres datasignalet, fordi 2.2.0 selv skriver `samtale-spil-*`-nøgler.
3. **iOS:** RevenueCats `originalApplicationVersion` (StoreKits »original app version«). Et heltal ≤ `LAST_FREE_IOS_BUILD` (1369, højeste udgivne iOS-build = 2.1.2) er legacy. Sandbox svarer `1.0` og tæller ikke.

Fejl ved læsning: et tvivlsomt resultat gemmes ikke (næste opstart prøver igen), og brugeren behandles imens som legacy. Vi vil hellere låse en gammel bruger op for tidligt end ude.

**Kendte huller:**
- En bruger der aldrig trak et kort, har ingen nøgler og regnes som ny. De har intet mistet, men skal købe, hvis de senere vil have de betalte bunker.
- Android har intet StoreKit-signal. En Android-bruger, der geninstallerer (data og Preferences væk) uden at have åbnet appen i 2.2.0 først, bliver regnet som ny.
- Android-brugere, der opdaterer uden at åbne appen før 2.2.0 har kørt én gang, er stadig dækket (data ligger i WebView'en indtil første kørsel).
- iOS-brugeren, der har slettet appen og installerer 2.2.0 frisk, er dækket af StoreKit-signalet (build ≤ 1369). RevenueCat kender først den oprindelige version efter et køb eller »Gendan køb«, så brugeren skal trykke »Gendan køb« én gang (med forbindelse); alle bunker åbnes så med det samme.
- `LAST_FREE_IOS_BUILD` skal være **højeste udgivne iOS-build** (se »Før udgivelse«). Er tallet for lavt, mister de nyeste 2.1.x-brugere deres gratis bunker på geninstallation; for højt giver nye brugere gratis adgang.
- En helt ny bruger, der lukker appen i de første millisekunder efter at 2.2.0 har skrevet sin første `samtale-spil-*`-nøgle, men før flaget er gemt, regnes som legacy ved næste start. Det falder til brugerens fordel.
- iOS-projektet er fælles, så `PrivacyInfo.xcprivacy` (Purchase History, Device ID, Crash Data, Other Diagnostic Data) følger også med Snakkespil 18+, som ikke sælger noget og ikke sender fejlrapporter. Appens App Privacy-svar skal derfor stå som for 18+ i butikken; en separat manifestfil pr. variant kan laves senere.
- Skifter vi `ios.scheme` eller Androids hostname i `capacitor.config.ts`, nulstilles localStorage. Det må aldrig ske.

## Prøv tre kort (2.3.0)

Hver låst bunke kan prøves: de **første tre kort, der vendes**, er gratis (`src/purchases/trial.ts`, `TRIAL_CARDS = 3`). Ved det fjerde kort (næste tryk på »Næste kort«, eller når et fjerde kort forsøges vendt, fx efter »Bland forfra«) åbner købsskærmen. Bunker fra kortfeedet følger samme regel: indbyggede bunker efter `entitlements.ts`, nye feedbunker efter feedets `access` (`docs/kortfeed.md`). Låste bunker på hylderne åbner altså selve bunken og viser kun låsemærket; under kortet står, hvor mange prøvekort der er tilbage.

- Kortene huskes pr. bunke efter kort-id i `localStorage` (`snakkespil-iap-trial`, uden præfikset `samtale-spil-`, så de ikke forveksles med grandfather-signalet). Samme kort tæller kun én gang, og de tre kommer ikke tilbage ved at forlade bunken.
- Er de tre kort brugt, når bunken åbnes igen (link, påmindelse), vises `LockedDeck` med vej til købsskærmen. Ejere, legacy-brugere, gratis bunker og websitet berøres ikke (låsen sidder bag `APP_BUILD` og `isDeckLocked`).
- Grandfathering (`grandfather.ts`) er uændret: alle med 2.1.x har stadig alt. På Android er der intet StoreKit-signal, så der gælder datasignalet og den gemte markør. Android-brugere opgraderer direkte fra 2.1.2 til 2.3.0 (2.2.0 kom aldrig i Play), så 2.3.0's første start er den, der skal se de gamle data. Det er testet i `src/__tests__/purchases/grandfatherAndroid.test.ts`.

## Købsvinduet og indstillinger

- Købsvinduet (`Paywall.tsx`) viser: hvad købet åbner (hver låst bunke med antal kort, begge afledt af data), tre eksempelkort fra låste bunker (`samples.ts`, samme kort hver gang), »Et engangskøb. Intet abonnement.«, butikkens pris (`priceString`, aldrig hårdkodet), Køb, **Gendan køb** og Luk, med tilstande for afbrudt, afventer, fejl og gendannet. Ingen nedtælling, ingen mørke mønstre.
- **Nytårstilbud (datostyret, `src/purchases/offer.ts`):** til og med 6/1-2027 (hele dagen, enhedens tidszone) står der under prisen »Nytårspris til og med 6. januar. Derefter stiger prisen.« på alle 8 sprog (`iap.newYear`). Fra 7/1 forsvinder linjen af sig selv; ingen ny udgivelse. Teksten nævner aldrig en pris, og aldrig »normalt« eller »før«: prisen har altid været den samme, så en førpris ville være vildledende (en test fejler på den slags ord). Prisen hæves af sig selv: i App Store Connect er prisplanen sat (19 kr. til og med 6/1, 29 kr. fra 2027-01-07, Danmark som basisland og Apples automatiske priser i de andre lande). Google Play kan ikke planlægge en prisændring, så et engangsjob på netcup (`snakkespil-play-pris.timer`, 2027-01-07 kl. 06:00 dansk tid, script i `/opt/snakkespil-pris/`) sætter Danmark til 29 kr. og de andre regioner til Googles omregning via Play Developer API'et, læser produktet igen og skriver i Discord via notify-relæet ved succes og ved fejl. Det nægter at skrive før datoen. Kør det i hånden med `systemctl start snakkespil-play-pris.service`, og tørkør med `python3 /opt/snakkespil-pris/snakkespil-play-pris.py --dry`.
- Mere-fanen: »Lås alle bunker op« (skjult for ejere og legacy) og »Gendan køb« (altid, mens appen sælger).
- Hylder: låsemærke; en låst bunke åbner bunken med prøvekort.

## Måling af købstragten (Umami, `src/utils/track.ts`)

Eventnavnene står i `src/purchases/events.ts` og følger den låste eventkontrakt (snake_case uden æøå). Props er faste ord og id'er: ingen priser, omsætning, konto-id'er eller tekst.

| Event | Props | Hvornår |
|---|---|---|
| `laast_bunke_aabnet` | `bunke` (bunke-id) | en låst bunke åbnes (prøvekort eller låseskærm) |
| `proevekort_vendt` | `bunke` (bunke-id), `nr` (1 til 3) | et prøvekort vendes |
| `koebsskaerm_vist` | `kilde` = `fjerde-kort`, `laast-bunke` eller `mere` | købsskærmen vises (kun når den tilbyder købet) |
| `koeb_klik` | | Køb-knappen |
| `koeb_gennemfoert` | | butikken bekræfter (ingen omsætning) |
| `koeb_afbrudt` | `aarsag` = `afbrudt`, `afventer`, `fejlet`, `utilgængelig` | køb uden gennemførelse |
| `koeb_gendan` | `resultat` = `gendannet`, `intet fundet`, `fejlet` | Gendan køb er færdig |
| `anmeldelse_spurgt` | | anmeldelsesarket er bedt om (`src/lib/review.ts`) |

`kilde` kommer fra adressen (`/laas-op/?kilde=…`, `/unlock/?kilde=…`); uden den regnes Mere-fanen.

## Bed om anmeldelse (kun appen)

`src/lib/review.ts` bruger `@capacitor-community/in-app-review` 8.0.0 (Capacitor-community; installeret med `--ignore-scripts`, ingen afhængigheder, peer `@capacitor/core >=8`; 9.0.0 kræver Capacitor 9 og var under 3 døgn gammel). Reglerne står i `src/purchases/reviewRules.ts`:

- Kun i appens build (`APP_BUILD=1`) og på en native platform; websitet når aldrig pluginet (importen står bag `APP_BUILD`-tjekket, og en test fejler, hvis det forsvinder).
- Et godt øjeblik: efter den **3. gennemspillede bunke** eller på **5. dags brug** (checkes, når en bunke er spillet igennem).
- **Højst én gang pr. 60 dage.**
- **Aldrig lige efter købsskærmen eller et køb:** 48 timers ro efter begge.
- Operativsystemet bestemmer selv, om arket vises (Apple og Google begrænser antallet).

## Familiedeling (iOS)

Ingen kode. Familiedeling er en indstilling på selve In-App Purchase-produktet i **App Store Connect** (produktet `snakkespil_alle` > Family Sharing > Turn On). RevenueCat læser familiemedlemmernes adgang som almindelig entitlement, så appen er uændret. **Slået til 21/12-2026** (Mads' beslutning) via App Store Connect API'et (`PATCH /v2/inAppPurchases/<id>`, `familySharable: true`); det kan ikke slås fra igen. Appens tekster nævner ikke deling, så intet er ændret i appen. Google Play har sin egen familiebibliotek-indstilling for engangsprodukter, som styres i Play Console.

## Tekster til App Store Connect (In-App Purchase)

Apple: visningsnavn maks. 30 tegn, beskrivelse maks. 45 tegn. Ingen priser i teksterne.

| Sprog | Navn | Beskrivelse |
|---|---|---|
| da | Alle bunker | Åbn alle bunker med ét køb |
| en | All decks | Unlock every deck, one purchase |
| sv | Alla kortlekar | Öppna alla kortlekar med ett köp |
| nb | Alle kortstokker | Åpne alle kortstokkene med ett kjøp |
| de | Alle Kartenstapel | Alle Kartenstapel mit einem Kauf öffnen |
| nl | Alle stapels | Open alle stapels met één aankoop |
| fr | Tous les jeux | Ouvre tous les jeux, achat unique |
| es | Todas las barajas | Abre todas las barajas, compra única |

Google Play (titel maks. 55, beskrivelse maks. 80 tegn): samme navne som titel, og som beskrivelse:

| Sprog | Beskrivelse |
|---|---|
| da | Åbn alle bunker i appen med ét engangskøb. Intet abonnement. |
| en | Unlock every deck in the app with one purchase. No subscription. |
| sv | Öppna alla kortlekar i appen med ett engångsköp. Ingen prenumeration. |
| nb | Åpne alle kortstokkene i appen med ett engangskjøp. Ikke abonnement. |
| de | Alle Kartenstapel in der App mit einem Einmalkauf öffnen. Kein Abo. |
| nl | Open alle stapels in de app met één aankoop. Geen abonnement. |
| fr | Ouvre tous les jeux de l'app en un achat unique. Sans abonnement. |
| es | Abre todas las barajas de la app con una compra única. Sin suscripción. |

**Felterne »Pris« og »Indeholder køb«:**
- App Store Connect, Pricing and Availability: appen forbliver **Gratis** (pris 0). Prisen på købet sættes på selve In-App Purchase-produktet (ca. 19 kr., prisniveau efter Mads' valg). I appens listing vises »In-App Purchases« automatisk, når produktet er knyttet til versionen.
- Google Play Console, Appindhold og Monetér: appen er **gratis**, »Indeholder køb i appen« = **Ja**, »Indeholder annoncer« = Nej. Produktet oprettes under Monetér > Produkter > Engangsprodukter, status Aktiv, pris sat i kroner.
- Butikstekster nævner **ingen pris**. Beskrivelserne siger »gratis kerne« og »ét engangskøb«.

## Reviewnoter

### Apple (App Review Information, læg til nederst)

> Snakkespil 2.2.0 adds one optional, non-consumable in-app purchase, "Alle bunker" (product id `snakkespil_alle`). The app stays free to use: 13 decks (about 1,160 cards), every game mode, favorites, reminders, sharing and all eight languages need no purchase. The purchase unlocks the 21 additional decks (about 1,530 cards). There is no subscription and no account.
>
> To see it: open the Play tab (the first tab). Decks with a lock icon (for example "Intimitet" or "Spejder") open the purchase window; the same window opens from More > "Lås alle bunker op". Use a sandbox Apple ID to buy. "Gendan køb" (Restore purchase) is in the window and in More.
>
> People who installed an earlier version keep every deck for free; they never see the offer. The app uses RevenueCat (data processor) only to verify the purchase, with an anonymous app user ID.

### Google Play (Release notes for the reviewer / App access)

> Snakkespil 2.2.0 adds one optional one-time in-app product, "Alle bunker" (`snakkespil_alle`). The app is free to use: 13 decks, all game modes, reminders and eight languages need no purchase; the product unlocks 21 more decks. No subscription, no account, no ads. To test: open the first tab, tap a deck with a lock icon (e.g. "Intimitet") or More > "Lås alle bunker op". Use a licence-tester account to buy; "Gendan køb" restores. Existing users keep all decks. RevenueCat acts as data processor and receives an anonymous app user ID.

## App Privacy (Apple) og Data safety (Google)

RevenueCat kaldes ved opstart og modtager et anonymt app-bruger-id, købet, enhedstype/OS og IP-adressen. Det er **ikke** »Data Not Collected« længere.

**App Store, App Privacy** (alle koblet: **Nej**, bruges til sporing: **Nej**):
- Purchases > **Purchase History**: formål **App Functionality**.
- Identifiers > **Device ID**: formål **App Functionality** (RevenueCats anonyme app-bruger-id).
- Diagnostics > **Crash Data** og **Other Diagnostic Data**: formål **App Functionality** (fejlrapporterne, se `docs/app-butikker.md`).
- Uændret fra før: Usage Data > Product Interaction (Analytics), User Content > Other User Content (App Functionality, rapportkommentaren).
- Tracking: Nej, så ingen ATT-prompt. App-filen `ios/App/App/PrivacyInfo.xcprivacy` siger det samme.

**Google Play, Datasikkerhed:**
- Økonomiske oplysninger > **Købshistorik**: indsamles ja, deles **nej** (RevenueCat er databehandler), formål **App-funktionalitet**, ikke valgfrit.
- Enheds- eller andre id'er > **Enheds- eller andre id'er**: indsamles ja, deles nej, formål **App-funktionalitet** (RevenueCats app-bruger-id).
- Appoplysninger og ydeevne > **Crash logs** og **Diagnostics**: indsamles ja, deles nej, formål **App-funktionalitet** (fejlrapporterne).
- Uændret: App-aktivitet (Interaktioner med appen, Analyse), App-aktivitet (Andet brugergenereret indhold, valgfrit).
- Data krypteres under overførsel: ja. Sletning: ingen konto; lokale data slettes ved at afinstallere appen, og RevenueCat-id'et kan ikke kobles til en person.

Appens egen privatlivsskærm (`/privatliv/`, `/privacy/` på de andre sprog, kun i appens build) har et afsnit om købet og RevenueCat på alle 8 sprog. **Websitets privatlivsside er uændret** (den deployes fra master, så teksten om købet er bevidst kun i app-træerne og går først i drift, når appen udgives).

## Test uden at betale

- **iOS:** App Store Connect > Users and Access > Sandbox > Testers. Log ind med sandbox-kontoen under Indstillinger > App Store > Sandbox-konto på enheden, installér TestFlight-builden, køb. Sandbox kvitterer med original app-version `1.0`, så testeren ses som ny bruger (legacy-signalet kan ikke testes i sandbox).
- **Android:** Play Console > Indstillinger > Licenstestning: tilføj testerens Gmail. Installér builden fra lukket test/intern test (ikke sideloadet APK), køb er gratis for testeren og kan refunderes i Play.
- **Alle** der bygger lokalt uden nøgle, ser en app, hvor alt er åbent og ingen tilbud vises.
- **Legacy-test:** installér 2.1.2 (TestFlight/intern test), brug appen, opdatér til 2.2.0: alle bunker skal være åbne. Ny installation af 2.2.0: de 21 bunker er låst.

## Før udgivelse (hovedsessionen / Mads)

1. **RevenueCat:** opret projektet, tilføj App Store-appen (`dk.snakkespil.app`, med In-App Purchase-nøgle `.p8`) og Play-appen (`dk.mahoje.snakkespil`, med servicekonto-JSON). Importér produkterne, lav entitlementet `alle`, offeringen `default` med pakken `$rc_lifetime`. Kopiér de to offentlige SDK-nøgler.
2. **Forgejo-secrets** i `mahope/samtale-spil`: `REVENUECAT_IOS_KEY` (`appl_…`) og `REVENUECAT_ANDROID_KEY` (`goog_…`). Gem dem også i Bitwarden. Uden dem afviser release-workflowene bygget.
3. **App Store Connect:** opret In-App Purchase `snakkespil_alle` (Non-Consumable), lokaliser navn og beskrivelse (tabellen ovenfor), sæt pris, tilføj et skærmbillede af købsvinduet til review, knyt produktet til version 2.2.0. Opdatér App Privacy og reviewnoten.
4. **Google Play Console:** engangsproduktet `snakkespil_alle` er oprettet og aktiveret 21/12-2026 via API'et (`PATCH …/onetimeproducts/snakkespil_alle` med `allowMissing`, købsmulighed `alle`, `legacyCompatible`, så RevenueCat finder det på produkt-id'et). Prisen er 19 kr. i Danmark og Googles omregning andre steder; Googles `convertRegionPrices` regner input som pris uden moms, så 15,20 DKK giver 19 kr. Navn og beskrivelse kommer fra `store/iap/`. Datasikkerhed skal stadig opdateres i Play Console. **Uploadpausen er fjernet i 2.3.0:** `PLAY_UPLOAD_PAUSE` findes ikke længere i `android.yml`, så hvert master-build uploader til den lukkede testspor. Variablen i Forgejos repo-indstillinger har ingen virkning mere og kan slettes. Android bygges med `REVENUECAT_ANDROID_KEY` (`goog_…`), som workflowet allerede kræver og tjekker; mangler secreten, afviser workflowet buildet.
5. **Tjek `LAST_FREE_IOS_BUILD`** (1369) mod App Store Connect: højeste udgivne build for 2.1.x. Ret konstanten i `src/purchases/grandfather.ts`, hvis den afviger.
6. **Websitets privatlivsside:** butikkernes privatlivs-URL er snakkespil.dk/privatliv/ og goodtalkcards.com/privacy/, og de nævner endnu ikke købet eller RevenueCat. Lav en ændring, der viser afsnittet (det findes i `PrivatlivIndhold.tsx` og `PrivacyText`), og læg den live samtidig med, at appen udgives. Play kræver, at den linkede politik dækker indsamlingen.
7. Opret PR (titel i rapporten), læg ikke merge-tid før butikkerne er klar; websitet berøres ikke af PR'en, men merge udløser iOS/Android-builds, som kræver nøglerne.

## Pakken `@revenuecat/purchases-capacitor`

Vedligeholdes af RevenueCat (npm-ejere hos RevenueCat, repo `RevenueCat/purchases-capacitor`). Version **15.0.0** (26/11-2026) er valgt frem for 15.1.0 (3/12-2026), fordi 15.1.0 var under 3 døgn gammel ved installation. Ingen install-scripts, én afhængighed (`@revenuecat/purchases-typescript-internal-esm` 21.0.0, ingen egne afhængigheder). Peer: `@capacitor/core >=8`. Virker med SwiftPM (pakken har `Package.swift` og trækkes ind i `ios/App/CapApp-SPM/Package.swift`) og Android (`android/capacitor.settings.gradle`, `capacitor.build.gradle`; `BILLING`-tilladelsen kommer med i manifestet via biblioteket). `cap sync` regenererer disse filer på agent-worker; de er også opdateret i hånden her. Opgradér til 15.1.x, når den har ligget i mere end tre døgn.

**Android og R8:** `android/app/proguard-rules.pro` holder `com.revenuecat.purchases.capacitor.**` og `com.revenuecat.purchases.hybridcommon.**` hele, fordi Capacitor finder plugins med refleksion og release-builden kører R8. Det er ikke bygget her (ingen Android-SDK på agent-worker): første signerede build skal åbne købsvinduet på en rigtig enhed, før det sendes videre.
