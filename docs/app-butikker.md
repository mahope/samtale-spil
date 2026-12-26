# Snakkespil i App Store og Google Play

Tekster og svar til butikkerne. Kopiér felterne direkte. Tegnloft står ved hvert felt.

Appen bygges uden voksen-bunken (`APP_BUILD=1`, issue #54), så den kan få en lav aldersmærkning (forventet 13+ hos Apple) og bruges af skoler og spejdergrupper. Voksen-bunken findes på snakkespil.dk og i den særskilte app Snakkespil 18+ (se nederst).

## App-skallen

Appene er ikke hjemmesiden i en ramme. Begge har en bundmenu med fire faner, navigationsbjælker med tilbage-knap og indstillinger som lister. Udseendet følger platformen (iOS: store titler, gennemsigtig fanebjælke, swipe fra venstre kant; Android: Material 3 med pille om den aktive fane, ripple og systemets tilbage-knap). Privatlivspolitikken ligger under Mere/More, som Apple kræver. Hjemmesidens forside, FAQ, sidefod og SEO-sider findes ikke i appene.

- **Snakkespil** (`dk.snakkespil.app`) taler alle sprogene i `src/locales/appLocales.ts` i ét build: dansk og engelsk fra 2.1.0, svensk (Pratspel) fra fase 1 og norsk bokmål (Pratespill), tysk (Plauderspiel), hollandsk (Praatspel), fransk (Goodtalk) og spansk (Charlando) fra fase 2 af *Flere sprog* nedenfor (2.1.2). `scripts/build-app.sh` bygger én Next-eksport pr. sprog med hver sin `basePath` og lægger dem i `out/da/`, `out/en/`, `out/sv/`, `out/nb/`, `out/de/`, `out/nl/`, `out/fr/` og `out/es/`. `out/index.html` vælger sprog ved start (`src/lib/appLang.ts`): et gemt valg kommer først, ellers enhedssproget (dansk giver dansk, svensk svensk, norsk (nb, nn, no) norsk bokmål, tysk tysk, hollandsk hollandsk, fransk fransk, spansk spansk, alt andet engelsk). Under Mere/More vælges sprog i en liste. Alle sprog har samme origin, så favoritter, historik og indstillinger følger med, og kortene har samme id på alle sprog. Påmindelsen planlægges på det sprog, appen sidst blev åbnet på. Hjemmeskærmens navn følger telefonens sprog: Goodtalk på engelsk og fransk, Pratspel på svensk, Pratespill på norsk, Plauderspiel på tysk, Praatspel på hollandsk, Charlando på spansk og ellers Snakkespil (iOS: `ios/App/Sprog`, Android: `android/app/src/sprog`).
  - Dansk (`src/app/**/*.app.tsx`): Spil, I dag, Favoritter og Mere (indstillinger med påmindelse, sprog, dine egne spørgsmål, statistik, sådan spiller I, lege, ikke-terapi, om, privatliv, del).
  - Engelsk, det tidligere Goodtalk, og de øvrige sprog (`*.intlapp.tsx`, tekster fra `src/locales/<kode>/screens.ts`): Play, Today, Favorites og More (language, settings med påmindelse, jokere og udseende, how to play, party games, about, privacy, share). Al tekst er på sproget. Der er ingen egne spørgsmål og ingen statistik på disse sprog.
- **Snakkespil 18+** (`APP_VARIANT=voksen`, `*.voksen.tsx`): alderskontrollen ligger foran alt, også fanerne. Bunker, I aften (et tilfældigt kort eller en udfordring), Favoritter og Mere (indstillinger med udseende og »spørg om alder igen«, når det bliver svært, om, privatliv, del). Mørkt tema som standard.

Butiks-screenshots i `assets/store/screenshots/` viser den gamle app og skal tages om fra app-skallen. iPad-billederne i App Store Connect er fra 22/10 og viser fejlene, som PR #93 rettede (klemt titel, usynlig del-knap, tastaturgenveje på touch), så de skal skiftes ud før næste indsendelse (Apple 2.3.3).

## Butikstekster som filer (2.3.0, 21/12-2026)

Teksterne til 2.3.0 ligger som filer i `store/`, ét felt pr. fil, UTF-8, med ét afsluttende linjeskift (trim det ved upload). De afløser felterne ovenfor og i sprogafsnittene nedenfor, når en ny version sendes. Har de og de gamle felter forskellig tekst, er filerne gældende.

```
store/locales.json                 sprogkode -> App Store-locale og Play-locale (da, en-US, sv, no, de-DE, nl-NL, fr-FR, es-ES / da-DK, en-US, sv-SE, no-NO, ...)
store/ios/<kode>/                  name, subtitle, keywords, promotional_text, description, release_notes
store/android/<kode>/              title, short_description, full_description, release_notes
store/iap/<kode>.json              productId snakkespil_alle, name, descriptionAppStore, descriptionPlay
store/screenshots/headlines.json   seks overskrifter pr. sprog til skærmbillederne
```

`<kode>` er appens sprogkode (`da en sv nb de nl fr es`). Grænser: App Store navn 30, undertitel 30, søgeord 100 (kommasepareret uden mellemrum, ingen ord fra navn eller undertitel), reklametekst 170, beskrivelse 4.000, nyheder 4.000. Play titel 30, kort beskrivelse 80, lang beskrivelse 4.000, udgivelsesnoter 500. Købet: App Store navn 30 og beskrivelse 45, Play titel 55 og beskrivelse 80. Tegn tælles som kodepunkter.

`bun run check:store` og testen `src/__tests__/storeTexts.test.ts` tjekker grænserne for alle sprog og reglerne: butiksnavnet starter med hjemmeskærmsnavnet (Snakkespil, Goodtalk, Pratspel, Pratespill, Plauderspiel, Praatspel, Goodtalk, Charlando), ingen pris, ingen AI-leverandør, ingen påstand som »mest populære«, ingen tankestreger, pile eller emoji, versionsnoterne nævner 2.3.0 og 36 spørgsmål, App Store og Play har samme beskrivelse, og købets navn er det samme som i appens `iap.ts`. Testen beviser selv, at checkeren finder fejlene (kopi med ødelagte tekster).

Nyt i 2.3.0 i teksterne: nytårsbunken, nytårsquizzen, 36 spørgsmål, prøv tre kort i låste bunker og købet på alle otte sprog. Søgeordene er valgt pr. sprog (fx nytårsspil/nytårsquiz/parspil/familiespil på dansk, Silvesterspiel/Paarspiel/Familienspiel på tysk, oud en nieuw/koppelspel/gezinsspel på hollandsk). Butiksnavnene er ændret til »<hjemmeskærmsnavn>: <søgeord>« på dansk (»Snakkespil: samtalekort«); de øvrige sprog beholder navnene fra afsnittene nedenfor. Appens undertitler er nye (fx »Spørgsmål til par og familie«) og siger par og familie i stedet for ordet samtalekort, som allerede står i navnet.

**Før upload skal Mads eller hovedsessionen vide:**
- Uploadet 21/12-2026, efter at nytårsquizzen kom i buildet: App Store Connect via API'et (navn og undertitel på den nye appInfo, resten på version 2.3.0, købets navn og beskrivelse på alle otte sprog; det danske navn »Snakkespil: samtalekort« blev accepteret, så det var ledigt) og Google Play i samme edit som produktionsudgivelsen (es-419 får de spanske tekster). Skærmbillederne er ikke skiftet.
- »Prøv tre kort« og købet på alle otte sprog kommer fra `app/koeb-2-3-0`.
- Teksterne nævner ingen pris. Det nye dansk-navn kræver, at navnet er ledigt i App Store Connect.

### Skærmbilleder

`scripts/store/screenshots.mjs` (på agent-worker, aldrig på PC'en) kører mod app-eksporten (`bash scripts/build-app.sh`, så `out/`) i Playwright med `?platform=ios|android` og laver seks billeder pr. sprog og enhed med en kort overskrift på sproget:

1. Nytårsbunken med et vendt kort. 2. »36 spørgsmål« med et vendt kort. 3. Alle bunkerne. 4. I dag. 5. Lege. 6. Mere med sprogvalget.

Størrelser: iPhone 6,9" 1320×2868 (`iphone`), iPad 13" 2064×2752 (`ipad`, appen understøtter iPad), Play-telefon 1080×1920 (`android`). Billederne er PNG uden alfakanal, under 1 MB (ImageMagick `convert`, falder om nødvendigt til færre farver). Kortene i en bunke trækkes tilfældigt, så et genkørt billede kan vise et andet kort.

```
bash scripts/build-app.sh
PW_DIR=$HOME/dev/pwtools node scripts/store/screenshots.mjs [--out out] [--dest store/screenshots] [--langs da,en] [--devices iphone,ipad,android]
```

`PW_DIR` er en mappe med `node_modules/playwright` (repoet afhænger ikke af Playwright). Billederne ligger i `store/screenshots/<kode>/<enhed>/<n>-<skærm>.png`, men committes ikke (`store/screenshots/.gitignore`; 144 PNG'er ville fylde omkring 100 MB i historikken, og repoet bruger ikke git-lfs). Udgaven fra 21/12-2026 ligger på agent-worker i `~/dev/artefakter/snakkespil-2-3-0-skaermbilleder/`. Skal billederne tages om, så ret `headlines.json` eller `SHOTS` i scriptet og kør igen.

## Builds til butikkerne

Upload sker kun med vilje. En fletning til `master` bygger og tester apperne uden nøgler og uden upload. Sådan sendes en version:

1. Hæv versionen i `package.json`, `android/app/build.gradle` (`versionName`) og `ios/App/App.xcodeproj/project.pbxproj` (`MARKETING_VERSION`), og flet til `master`.
2. Sæt tagget `app-v<version>` på den commit, for eksempel `git tag app-v2.3.2 && git push origin app-v2.3.2`. Det starter både Android og iOS. Skal kun den ene sendes, startes workflowet i hånden fra `master` med feltet `upload` slået til (det er slået fra som standard).
3. Se, at både Android- og iOS-kørslen er startet. Står der `[skip ci]` i beskeden på den taggede commit, springer Forgejo tagget over uden at melde fejl. Tag i stedet en senere commit på `master` med samme version, eller start i hånden med `upload`.

CI skal være grøn på committen, før den tagges. Udgivelseskørslen tjekker det ikke selv.

**Genkør aldrig en gammel kørsel.** En kørsel af `android.yml` eller `ios.yml` på `master` fra før 26/12-2026 bruger den workflowfil, den blev startet med. Trykker nogen »kør igen« på den, kan den stadig signere og uploade, uden tag og uden felt. Start en ny kørsel i stedet.

`scripts/store/release-check.sh` afgør, om kørslen er en udgivelse. Den stopper, hvis tagget ikke passer med versionen, hvis de tre filer er uenige, eller hvis upload startes fra en anden gren. Committen skal også være på `master`. Reglerne er testet i `src/__tests__/releaseCheck.test.ts`.

- **Android:** `android.yml` bygger Snakkespil. Goodtalk (`com.goodtalkcards.app`, se *Engelsk i Snakkespil* nedenfor) og Snakkespil 18+ (afløst af Natsnak) bygges ikke længere. Udgivelser uploades til det lukkede testspor (`alpha`) med `scripts/store/play-upload.py` og service-kontoen `play-publisher@mahoje.iam.gserviceaccount.com` (repo-secret `PLAY_SERVICE_ACCOUNT_JSON_B64`, Bitwarden "Google Play: service-konto play-publisher"). Apps, der ikke findes i Play Console endnu, springes over. Så længe en app er kladde i Play, oprettes udgivelsen som kladde.
- **iOS:** `ios.yml` kører på `mahope-mac`. Udgivelser signeres med Apple Distribution-certifikatet (team P7698GU4AV, Bitwarden "Apple Distribution-certifikat Mads Holst Jensen") og uploades til App Store Connect med `scripts/store/ios-release.sh` (secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8_B64`, `IOS_DIST_P12_B64`, `IOS_DIST_P12_PASSWORD`). Build-nummer er 1000 + kørselsnummer (over den håndlavede build 300). Apps uden app-post i App Store Connect springes over.
- Selve app-posterne oprettes én gang i hånden. Indsendelse til review sker stadig med vilje (Apple: `asc review submit`, Play: Udgivelsesoversigt).

## Google Play: ny app dk.mahoje.snakkespil (2/12-2026)

Den gamle Play-app `dk.snakkespil.app` (Play-id 4972270857359594126) blev overført fra den personlige Mahope-konto til Mahoje-organisationskontoen, men beholdt kravet om en lukket test med mindst 12 testere i 14 dage, før produktion kan søges. Konsollen viser "Apply for access to production" (0 testere tilmeldt), og Play-API'et svarer 400 FAILED_PRECONDITION på `tracks.update` for production og beta (alpha virker). Apps, der er oprettet direkte på Mahoje (Natsnak, Sussli), har ikke kravet.

Derfor er Android-appen en ny Play-app: pakkenavn `dk.mahoje.snakkespil` (Play-id 4976425745649696286), titel Snakkespil, standardsprog da-DK, kategori Spil. `android.yml` bygger det pakkenavn; iOS bevarer bundle-id'et `dk.snakkespil.app`. Den gamle app står urørt i lukket alpha og bruges ikke mere. Pakkenavnet kan ikke ændres, når appen først findes.

Butiksflagene (`STORES_LIVE`) og linkene til butikssiderne står i `src/config/stores.ts` (App Store-id `6825365746`, Play-pakke `dk.mahoje.snakkespil`); websitets URL'er står i `src/locales/<sprog>/site.ts`. Peg aldrig på en butiksside, der ikke er live, for det giver 404.

## »Bedøm appen« og »Del appen« i appen (#126)

Begge rækker står nederst på Mere/More i hovedappen, på alle sprog (`AppRateRow` og `AppShareRow` i `src/components/app/AppShareRow.tsx`).

- **Bedøm appen** vises kun i appen og kun på en platform, hvis butiksside er live. Den åbner App Storens »skriv en anmeldelse« (`apps.apple.com/app/id6825365746?action=write-review`) eller Play-siden. Capacitor sender en navigation til en anden vært videre til systemet, så App Store- eller Play Butik-appen åbner. Det er en række, spilleren selv trykker på, aldrig en pop-up.
- **Del appen** deler butikssiden for den platform, man sidder på. Dansk deler `apps.apple.com/dk/app/id6825365746`, de andre sprog deler linket uden land, så Apple viser modtagerens egen butik. I browseren deles websitet som før.
- 18+-appen (`dk.snakkespil.voksen`) har ingen butiksside her. Den deler stadig websitet og har ingen »Bedøm appen«.
- Butikkens egen anmeldelsesdialog efter en positiv handling ligger i `src/lib/review.ts` (2.3.0).

## Fælles

- **Navn:** Snakkespil
- **Bundle-/pakke-id:** dk.snakkespil.app
- **Kategori:** Livsstil (iOS: Lifestyle, sekundær: Games > Card) / Google Play: Spil > Kort
- **Privatlivspolitik:** https://snakkespil.dk/privatliv/
- **Support-URL:** https://snakkespil.dk/om/
- **Marketing-URL:** https://snakkespil.dk/
- **Kontakt:** mads@mahoje.dk
- **Copyright:** 2026 Mahoje (Mads' brandbeslutning 2/11-2026: Mahoje udadtil, ikke Mahope)
- **Pris:** gratis at hente. Fra 2.2.0 **indeholder appen køb**: ét engangskøb, »Alle bunker« (`snakkespil_alle`), prisen sættes i butikkerne (ikke i koden, ikke i butikstekster). Ingen reklamer. Alt om købet står i `docs/iap.md`.

## App Store

**Undertitel** (max 30): `Samtalekort til de gode snakke`

**Reklametekst** (max 170):
`Træk et kort, læs spørgsmålet højt, og lad snakken gå. Over 2.600 spørgsmål til kæresten, familien, klassen og vennerne. Nu også på engelsk. Over 1.100 er gratis.`

**Søgeord** (max 100, kommasepareret, uden mellemrum efter komma):
`samtalekort,samtalespil,spørgsmål,par,kæreste,familie,venner,date,dybe spørgsmål,hvad vil du helst`

**Nyheder i denne version:** se *Nyheder i 2.1.0* under *Engelsk i Snakkespil*. (2.0.0: `Første version af Snakkespil som app: alle bunker til par, familie, venner, skole og spejder, spil uden internet og påmindelse om dagens spørgsmål.`)

## Google Play

**Kort beskrivelse** (max 80):
`Samtalekort til par, familie, venner og kolleger. Gratis at spille.`

## Beskrivelse (begge butikker, max 4.000)

Tallene er talt i app-buildets data uden 18+ (10/11-2026): 2.694 spørgsmål i 34 bunker (skrives »over 2.600«, rundet ned), 120 dilemmaer i Hvad vil du helst og 12 kort i Trappen. Den engelske halvdel har 2.624 kort i 33 bunker (alle undtagen Efterskolen). Tæl igen, før teksten ændres.

```
Snakkespil er samtalekort på telefonen. Træk et kort, læs spørgsmålet højt, og lad snakken gå.

Der er over 2.600 spørgsmål fordelt på bunker til dem, I er sammen med:
• Parforhold, intimitet og første date
• Familie, børn, nye forældre og familiehistorier
• Skolen fra indskoling til udskoling, efterskolen, gymnasiet og studielivet
• Spejder og Gilwell
• Venner, kolleger og højtider
• Dybe og filosofiske spørgsmål, drømme, fortid og fremtid
• Bunkerne Tak, Gode nyheder og Nyt og ukendt
• Følelseskort til børn derhjemme og i klassen
• Hvad vil du helst, med 120 dilemmaer
• Svære samtaler, med en fast ramme for de vigtige snakke

Hvert kort er mærket let, medium eller dyb, så I selv vælger, hvor langt ind I vil.

Spilformer:
• Trappen: tolv kort fra let til dyb, bygget på Arthur Arons forskning i nærhed
• Send telefonen rundt: I skiftes, og telefonen holder styr på, hvis tur det er
• Aftensmad: tre lette kort til familiebordet
• Gæt svaret: én svarer i hemmelighed, og den næste gætter
• Året der gik: fire runder til nytår og fødselsdage
• Spørg videre: få et opfølgende spørgsmål, når snakken skal et lag dybere
• Lege til festen med færdige kort

Og så:
• Dagens spørgsmål som påmindelse, hver dag eller én gang om ugen
• Gem dine favoritter, og skriv dine egne kort
• Findes også på engelsk. Vælg sprog under Mere
• Virker uden internet
• Ingen konto, ingen reklamer, ingen cookies. Det, du gemmer, bliver på telefonen
• Gratis kerne med 13 bunker og alle spil. Ét engangskøb åbner de øvrige bunker, intet abonnement

Snakkespil er et samtalespil til hygge og nærvær. Det er ikke terapi.
Lavet i Danmark af Mahoje.
```

## Alle bunker, engangskøbet (2.2.0, 5/12-2026)

Fra 2.2.0 er appen gratis med en brugbar kerne og ét billigt engangskøb, »Alle bunker« (ikke abonnement). Websitet snakkespil.dk er uændret og gratis. Produkt-id'er, visningsnavne på alle 8 sprog, reviewnoter, App Privacy-/Data safety-svar og klik-listen til butikkerne og RevenueCat står i **`docs/iap.md`**. Kort:

- **Gratis:** 16 bunker (ca. 1.270 kort, inkl. Nytår og de to Juleaften-bunker fra 2.3.0), nytårsquizzen (fra 2.3.0), alle spiltilstande, favoritter, streak, påmindelser, deling, Rapportér, alle 8 sprog, »Når det bliver svært« og Dagens spørgsmål/Ugens kort (kun fra gratis bunker uden køb).
- **Betalt:** de andre 22 bunker (ca. 1.570 kort, inkl. »36 spørgsmål« fra 2.3.0).
- **Behold det du har:** alle med 2.1.x installeret får alle bunker for evigt.
- Butikstekster nævner **ingen pris**; prisen sættes i App Store Connect og Play Console.

## Aldersmærkning

Appen indeholder ingen voksenkort. Et par kort i de almindelige bunker nævner dog alkohol (fx »det dummeste du har gjort fuld?«) og sex i forbifarten, og det skal svares ærligt.

**App Store** (skalaen 4+/9+/13+/16+/18+; Apple beregner mærkningen ud fra svarene):
- Vold, rædsel, våben, gambling, konkurrencer, ubegrænset web, brugergenereret indhold delt med andre: **Ingen/Nej**
- Alkohol, tobak eller stoffer (omtale): **Sjælden/mild**
- Moden eller antydende tematik: **Sjælden/mild**
- Seksuelt indhold eller nøgenhed: **Ingen** (kun ord som »sex« i forbifarten; ingen beskrivelser)
- Forventet resultat: **13+**

**Google Play (IARC):** vold nej, seksuelt indhold nej (ingen beskrivelser), groft sprog nej, omtale af alkohol **ja** (tekst, ingen opfordring), gambling nej, brugerinteraktion nej (en anonym rapport om et kort er ikke kommunikation mellem brugere). Forventet resultat: **PEGI 12 / USK 12**.

**Køb og aldersmærkning (2.2.0):** appen indeholder nu et køb. I App Store Connect skal »In-App Purchases« være tilføjet, og aldersmærkningen ændres ikke af det. I Play: »Indeholder køb i appen« = ja.

**Målgruppe i Play Console:** 13 år og opefter. Bunkerne til børn og skoleklasser er skrevet til, at en voksen læser højt, og appen er ikke lavet primært til børn. Bliver det udfordret af Google, er planen at fjerne alkoholkortene fra app-buildet og vælge Familiepolitikken.

## Datasikkerhed (Google Play) og privatlivsoplysninger (App Store)

- **Websitets privatlivssider nævner appens engangskøb og RevenueCat** (rettet 5/12-26): `src/app/privatliv/PrivatlivIndhold.tsx` (dansk, afsnittet »Køb i appen«) og `PrivacyText` i `src/locales/en/content.tsx` (»The purchase in the app«). Kun dansk og engelsk har en hjemmeside; de øvrige app-sprog har kun appens egen privatlivsskærm. Afsnittet vises kun på websitet (`!app`); appens egen version af teksten kommer med `iap/snakkespil-alle-bunker`. Testen `src/__tests__/privatlivKoeb.test.tsx` kræver afsnittet og RevenueCat på alle hjemmesidesprog. Appens danske og engelske privatlivsskærm sender `app` og viser ikke afsnittet (testet). Når `iap/snakkespil-alle-bunker` merges, giver `PrivatlivIndhold.tsx` og `src/locales/en/content.tsx` konflikt: behold ét afsnit pr. fil, så websitets (`!app`) og IAP-grenens (`app`) står som to varianter af samme tekst, og ret punkt 6 og linjen om, at websitets privatlivsside er uændret, i `docs/iap.md`. Siden er live ved merge, så merge sammen med at 2.2.0 sendes til butikkerne.

- **Indsamlede data:** App-aktivitet: anonym brugsstatistik (hvilke bunker der spilles, antal kort) via selvhostet Umami (stats.mahoje.dk), uden cookies. Ikke koblet til brugeren, ikke brugt til sporing, ikke delt med tredjeparter til reklame.
- **Rapportér-knappen:** sender kortets id, en årsag og en valgfri kommentar til egen server (`/api`, Worker), beskyttet af Cloudflare Turnstile. Ingen navne, mails eller enheds-id'er. Findes i alle tre apps.
- **Købet (fra 2.2.0):** RevenueCat er databehandler. Appen sender ved opstart et anonymt app-bruger-id, købet (købshistorik) og enhedstype/OS til RevenueCat, som også ser IP-adressen. Ikke koblet til en person (ingen konto), ikke brugt til sporing, formål App-funktionalitet. Fuldt svar til begge butikker: `docs/iap.md`.
- **Fejlrapporter (fra 2.3.2):** ved fejl og nedbrud sender appen fejltype, stak, appversion, telefonmodel og styresystem til vores egen server (fejlspor.mahoje.dk, Hetzner i Finland, gennem Cloudflare). Ingen bruger, ingen IP-adresse i rapporten (serveren og Cloudflare modtager den teknisk, og det står i privatlivsteksten), ingen installationssti, ingen spillernavne eller korttekster; slettes efter 90 dage. Kode: `src/lib/fejl.ts` og `src/lib/fejlRens.ts`; native nedbrud renses i `patches/@sentry%2Fcapacitor@4.6.0.patch`.
  - **App Store, App Privacy:** Diagnostics > **Crash Data** og **Other Diagnostic Data**. Koblet til brugeren: **nej**. Sporing: **nej**. Formål: **App Functionality**. `PrivacyInfo.xcprivacy` siger det samme.
  - **Google Play, Datasikkerhed:** App info and performance (Appoplysninger og ydeevne) > **Crash logs** og **Diagnostics**: indsamles **ja**, deles **nej**, krypteret under overførsel **ja**, formål **App-funktionalitet**, ikke valgfrit.
  - Svarene skal være rettet i begge butikker, før den første version med fejlrapporter sendes til gennemgang.
- **Ikke indsamlet:** navn, mail, telefon, lokation, kontakter, fotos, reklame-id. (Fra 2.2.0 er enheds-id'et, der er RevenueCats anonyme app-bruger-id, indsamlet til købet.)
- **Kryptering under overførsel:** ja (HTTPS).
- **Sletning:** ingen konto og ingen data hos os at slette; lokale data slettes ved at afinstallere appen.
- App Store "Data Not Linked to You": Usage Data (Product Interaction, formål Analytics), User Content (Other User Content, formål App Functionality, for rapportkommentaren) og fra 2.2.0 **Purchases (Purchase History)** og **Identifiers (Device ID)**, begge formål App Functionality. Ikke "Tracking", så ingen ATT-prompt. Det er IKKE længere »Data Not Collected«. Appen har `ios/App/App/PrivacyInfo.xcprivacy` med de to typer og de to diagnosetyper fra fejlrapporterne.
- Google Play Datasikkerhed: App-aktivitet (Interaktioner med appen, Analyse), App-aktivitet (Andet brugergenereret indhold, App-funktionalitet, valgfrit) og fra 2.2.0 Økonomiske oplysninger (Købshistorik) og Enheds- eller andre id'er, begge App-funktionalitet, ikke delt (RevenueCat er databehandler), krypteret under overførsel. Se `docs/iap.md`.

## Dybe links (web til app, J2, 21/12-2026)

`snakkespil.dk/spil/…` og `goodtalkcards.com/play/…` åbner appen, når den er installeret. Appen tager imod linket i `NativeBoot` (`appUrlOpen`, `deepLinkTarget` i `src/lib/appLang.ts`) og åbner spillet i den rigtige halvdel (`/da/spil/…`, `/en/play/…`). Findes skærmen ikke i appen (`/spil/` og `/play/` selv, 18+-bunken eller en bunke, der er nyere end den installerede app), åbner appen den første fane (`existingTarget`). Andre sider på hjemmesiderne åbner stadig i browseren.

Delene, som skal sige det samme:

- `public/.well-known/apple-app-site-association` (iOS, `appIDs`: `<Team-ID>.dk.snakkespil.app`) og `public/.well-known/assetlinks.json` (Android, `dk.mahoje.snakkespil`). nginx serverer begge som `application/json` fra den præcise sti uden redirect (`deploy/nginx.conf`); begge hjemmesider får filerne, for de ligger i `public/`.
- iOS: `ios/App/App/App.entitlements` (`applinks:snakkespil.dk`, `applinks:goodtalkcards.com`), sat som `CODE_SIGN_ENTITLEMENTS` i begge App-konfigurationer (Debug og Release) i `project.pbxproj`.
- Android: to intent-filtre med `android:autoVerify="true"` i `AndroidManifest.xml` (`/spil/` på snakkespil.dk, `/play/` på goodtalkcards.com).

**Sat 21/12-2026:**

1. Team ID `P7698GU4AV` (individuel konto) i `apple-app-site-association`.
2. SHA-256 for Googles app-signeringsnøgle (Play App Signing, ikke upload-nøglen) i `assetlinks.json`. Den er hentet fra Android Publisher API'et (`generatedApks/<versionCode>`, feltet `certificateSha256Hash`) og er den samme, som Play Console viser under App-integritet. Kommer der en intern-test-nøgle, så tilføj dens fingeraftryk ved siden af.
3. Associated Domains er slået til på App ID'et `dk.snakkespil.app` via App Store Connect API'et (`bundleIdCapabilities`). Profilen »Snakkespil App Store 2UUXQDN955« blev dermed ugyldig og er genskabt med samme navn via API'et (Apple tillader ikke to profiler med samme navn, så den ugyldige blev slettet i samme skridt). `ios-release.sh` finder den på navnet som før.

Slås en ny capability til senere, sker det samme: profilen bliver ugyldig, og `ios-release.sh` laver selv en ny, når der ikke findes en aktiv med navnet.

Efter ændring: tjek `https://snakkespil.dk/.well-known/apple-app-site-association` og `https://goodtalkcards.com/.well-known/assetlinks.json` med `curl -i` (status 200, `content-type: application/json`, ingen redirect), og for Android `adb shell pm get-app-links dk.mahoje.snakkespil` (alle fire domæner `verified`).

## Web til app: butikslinks og måling (J2)

Butiks-URL'erne står kun i `src/locales/<sprog>/site.ts` (`apps`); `storeUrl()` i `src/config/stores.ts` lægger kampagnen på: App Store `ct=<placement>` (og `pt=<provider token>`, når `APPLE_PROVIDER_TOKEN` er sat, den findes ikke i repoet), Play `referrer=utm_source%3D<domæne>%26utm_medium%3Dweb%26utm_campaign%3D<placement>`. Placeringer: `banner`, `footer`, `app-side`, `efter-10-kort`, `quiz`, `36`. Klik er Umami-eventet `app_butik_klik` (`butik`, `placering`). Banneret sender `app_banner_vist` (`placering: banner`), når det vises, og boksen efter 10 kort sender `app_skub_vist`. Banneret på computer går til `/app/?ref=banner`, så det klik ses som sidevisning med `ref`; lukning måles ikke.

## Screenshots

Ligger i `assets/store/screenshots/` (iPhone 6,9" 1290×2796 og Android 1080×2340). Rækkefølge: forside, valg af spil, et vendt kort, Spørg videre, Trappen.

## Engelsk i Snakkespil (tidligere Goodtalk-appen, issue #74)

Apple afviste Goodtalk (`com.goodtalkcards.app`, app 6826397017) 10/11-2026 efter 4.3 Spam og 4.2.6 og spurgte, om appen kunne leveres som indhold i en anden app på kontoen. Mads' beslutning samme dag: Goodtalk bliver det engelske sprog i Snakkespil på iOS og Android. Der er ét bundle-id (`dk.snakkespil.app`) og ét build. Goodtalks butikstekster herunder genbruges som en-US-lokalisering af Snakkespil. `com.goodtalkcards.app` bygges og udgives ikke længere.

- **Navn i en-US:** Goodtalk: Conversation Cards (optaget af den afviste app 6826397017, se tjeklisten)
- **Bundle-/pakke-id:** dk.snakkespil.app
- **Privatlivspolitik (en-US):** https://goodtalkcards.com/privacy/
- **Support-URL (en-US):** https://goodtalkcards.com/about/
- **Marketing-URL (en-US):** https://goodtalkcards.com/
- **Sprog:** English (U.S.) og English (U.K.) ved siden af dansk
- **Copyright:** 2026 Mahoje

**Undertitel** (App Store, max 30): `Cards for better conversations`

**Reklametekst** (max 170):
`Draw a card, read the question out loud, and let the conversation flow. Over 2,600 questions for couples, families, friends and classrooms. Free to play, no ads.`

**Søgeord** (max 100):
`conversation cards,questions,couples,date night,family,deep questions,would you rather,icebreakers`

**Kort beskrivelse** (Google Play, max 80):
`Conversation cards, free to play, for couples, families, friends and coworkers.`

**Beskrivelse** (max 4.000):

```
Goodtalk is conversation cards on your phone. Draw a card, read the question out loud, and let the conversation flow.

Over 2,600 questions in decks for whoever you're with:
• Couples, intimacy and first dates
• Family, kids, new parents and family stories
• School, college and student life
• Scouts and Wood Badge
• Friends, coworkers and holidays
• Deep and philosophical questions, dreams, the past and the future
• Gratitude, Good News and Something New
• Would you rather, with 120 dilemmas
• Hard talks, for the conversations that matter

Every card is marked light, medium or deep, so you choose how far in you want to go.

Ways to play:
• Guess the answer: one person answers in secret, the next one guesses, with points if you like
• Year in review: four rounds for New Year's Eve and birthdays
• Party games with ready-made cards
• A daily question, the same for everyone that day

And:
• Joker cards now and then, such as "ask a question of your own"
• Also in Danish as Snakkespil. Switch language under More
• Works offline
• No account, no ads, no cookies. What you save stays on your phone
• A free core with 13 decks and every game. One one-time purchase opens the rest, no subscription

Goodtalk is a conversation game for fun and closeness. It is not therapy.
Made in Denmark by Mahoje.
```

**Nyheder i 2.1.0** (da / en-US). Sprogvalget ligger på fanen Mere/More, ikke under Indstillinger:
`Snakkespil findes nu også på engelsk. Vælg sprog under Mere, og dine favoritter og indstillinger følger med. Desuden er en række tekster rettet.`
`Snakkespil now speaks English too: this is Goodtalk, the English edition. Switch language under More, and your favorites and settings come along. Plus a number of text fixes.`

### Tjekliste: engelsk i Snakkespil 2.1.0

Kun i hånden eller med Mads' go. Opdatér listen med, hvad der faktisk er gjort, når 2.1.0 er indsendt.

**App Store Connect (Snakkespil, app 6825365746):**
1. Frigør navnet: omdøb den afviste Goodtalk-app (6826397017) under App Information, fx til »Goodtalk (old)«, eller fjern den (App Information > Remove App). Navnet »Goodtalk: Conversation Cards« kan ikke bruges på Snakkespil, før det er sket.
2. Opret version 2.1.0 på Snakkespil og tilføj lokaliseringen English (U.S.) (og evt. English (U.K.)).
3. Udfyld en-US med Goodtalks metadata fra afsnittet ovenfor: navn, undertitel, reklametekst, søgeord, beskrivelse, privatlivs-, support- og marketing-URL. Teksterne ligger også i Goodtalk-appens felter i App Store Connect og kan kopieres derfra.
4. Skærmbilleder til en-US: genbrug Goodtalks (iPhone 6,9" og iPad 13"), eller tag dem fra den engelske halvdel af 2.1.0.
5. »What's New« på dansk og engelsk (ovenfor).
6. Review-note til 2.1.0 (*Notes for review* nederst) under App Review Information.
7. Vælg buildet fra udgivelsens tag (over 1261, se *Builds til butikkerne*) og send til review.
8. Goodtalk-appen (6826397017) indsendes ikke igen.

**Google Play (dk.snakkespil.app):**
1. Tilføj oversættelsen English (United States), en-US, til hovedbutiksopslaget med Goodtalks titel, korte og fulde beskrivelse og skærmbilleder.
2. Skriv udgivelsesnoter for en-US på 2.1.0-udgivelsen (CI uploader kun dansk: »Nye kort og forbedringer.«).
3. `com.goodtalkcards.app` udgives ikke. Lad den ligge som kladde/lukket test uden nye builds, eller afpublicér den.

## Flere sprog i Snakkespil (16/11-2026: fase 1 svensk, fase 2 norsk bokmål, tysk, hollandsk, fransk og spansk)

Mads 16/11-2026: seks sprog mere i samme app (svensk, norsk bokmål, tysk, hollandsk, fransk og spansk). Det skal være én app, fordi Apple afviste næsten ens apps efter 4.3. Fase 1 gjorde sprogmotoren generisk og tilføjede svensk. Fase 2 tilføjede resten, hvert sprog på sin egen branch, og kom med i 2.1.2.

### Sådan virker det

- `src/locales/appLocales.ts` er den eneste liste over app-sprog: kode, navn i sprogvalget, hjemmeskærmens navn, de enhedssprog der åbner sproget, og om sproget har et website. `scripts/build-app.sh` bygger én Next-eksport pr. sprog under `out/<kode>/`, `out/index.html` vælger sprog ud fra listen (gemt valg, ellers enhedssproget, ellers engelsk), og sprogvalget på Mere/More er en liste med alle sprog.
- Dansk bygger `*.app.tsx` fra `src/data`. Alle andre sprog bygger det fælles `*.intlapp.tsx`-træ fra `src/locales/<kode>/`. Skærmenes tekster ligger i `screens.ts` og `content.tsx` (Om, Privatliv, Sådan spiller I) pr. sprog; der er ingen hårdkodet engelsk tekst i det fælles træ.
- Sprog med `web: false` findes kun i appen. `next.config.ts` nægter at bygge dem uden `APP_BUILD=1` (`assertBuildLocale`), så de får aldrig domæne, sitemap eller hreflang. `src/__tests__/appLocales.test.ts` beviser det ved at indlæse `next.config.ts` med `SITE_LOCALE=sv`, og CI prøver selv at bygge websitet på svensk og forventer, at det fejler.
- Kortbunkerne i et app-sprog har kun det, appen viser (`AppLocaleDeck`: navn, kort beskrivelse, bagsidebogstaver og kort) og engelske slugs, så ruterne (`/sv/play/questions-for-couples/`) og delte links (goodtalkcards.com) er Goodtalks. Lege har `AppLocaleGamePage` (titel, intro, lege og kort).
- Delte links og rapporter om kort fra et app-sprog går til goodtalkcards.com, og besøg tælles med Goodtalks Umami-id under `/sv/` (`src/locales/sv/site.ts`). Rapporten sender sproget med (`sprog`), så worker'en svarer på sproget, og mailen viser kortets tekst på sproget over den engelske og den danske (`l.<kode>` i `worker/src/cards.json` fra `scripts/export-cards.ts`).
- Testene kræver for hvert app-sprog: samme bunker, kort-id'er, lege, trin pr. leg og skærmnøgler som engelsk; ingen tomme tekster, tankestreger eller emoji; ingen engelske eller danske ord tilbage (simpel ordliste); ingen alkohol nogen steder og intet voksent uden for parbunkerne (ordlister pr. sprog i `CONTENT_RULES`); entydige bagsidebogstaver; hjemmeskærmsnavn på iOS og Android.

### Navne pr. sprog

Tjekket med iTunes Search API (SE, DK, NO, US) og Google Plays søgning (SE) 16/11-2026, hollandsk mod NL og BE, fransk i FR, BE, CH og CA.

| Sprog | Hjemmeskærm og navn i butikken | Begrundelse |
|---|---|---|
| Dansk | Snakkespil | Originalen |
| Engelsk | Goodtalk | Lanceret navn med goodtalkcards.com. Bemærk: »GoodTalk: Personal Development« (com.goodtalk) findes allerede i App Store |
| Svensk | **Pratspel** (butik: »Pratspel: samtalskort«) | Samme idé som Snakkespil (prata = snakke, spel = spil), lyder svensk og naturligt. Ingen app hedder Pratspel i App Store (SE, DK, NO, US) eller Google Play (SE). Goodtalk blev fravalgt, fordi et engelsk navn på en svensk telefon virker fremmed, og fordi navnet allerede kolliderer med en anden app |
| Norsk bokmål | **Pratespill** (butik: »Pratespill: samtalekort«) | Norsk for snakkespil (prate = snakke, spill = spil) og samme familie som Pratspel. Tjekket 16/11-2026: ingen app hedder Pratespill i App Store (iTunes Search API, NO) eller Google Play (søgning med gl=NO, hl=no); nærmeste træffere er generiske kortspil. Goodtalk og Snakkespil blev fravalgt af samme grund som på svensk, og »Samtalespill« er for generisk (flere samtaleapps dukker op på ordet) |
| Tysk | **Plauderspiel** (butik: »Plauderspiel: Gesprächskarten«) | Samme idé som Snakkespil (plaudern = snakke, sludre; Spiel = spil), varmt og forstået i Tyskland, Østrig og Schweiz. Tjekket 16/11-2026 med iTunes Search API (DE, AT, CH) og Google Plays søgning (DE): ingen app hedder Plauderspiel. Goodtalk blev fravalgt, fordi tre apps i de tysktalende App Stores allerede hedder næsten det samme (»Good Talk, better conversation«, »GoodTalk: Personal Development«, »GoodTalk: AI Couples Therapy«), og fordi et engelsk navn virker fremmed ved siden af tyske kort. »Redespiel« og »Schnackspiel« var også ledige, men »Redespiel« lyder som taletræning, og »Schnack« er nordtysk og forstås dårligt i Sydtyskland, Østrig og Schweiz. »Gesprächsspiel« er generisk og indgår i navnene på tre andre apps |
| Hollandsk | **Praatspel** (butik: »Praatspel: gesprekskaarten«) | Hollandsk for snakkespil (praten = snakke, spel = spil) og samme familie som Pratspel. Tjekket 16/11-2026 med iTunes Search API (NL, BE) og Google Plays søgning (NL): ingen app hedder Praatspel. Ordet står kun inde i én fremmed apps hollandske titel (»Lesbian Praatspel & Dating«, com.xystudio.LesbianGame), som ikke er et navn, men et søgeord. Goodtalk blev fravalgt af samme grund som på svensk |
| Fransk | **Goodtalk** (butik: »Goodtalk : jeu de conversation«) | Se »Fransk (fr)« nedenfor: samme navn som på engelsk, fordi de franske navne er taget af lignende apps |
| Spansk | **Charlando** (butik: »Charlando: cartas para hablar«) | »Charlando« betyder »mens man snakker«: varmt og hverdagsagtigt, forstås i Spanien og hele Latinamerika. Tjekket 16/11-2026 med iTunes Search API (ES, MX, AR, CO, CL, US) og Google Plays søgning (ES, MX): ingen app hedder Charlando. Goodtalk blev fravalgt, fordi »GoodTalk: AI Couples Therapy« og »GoodTalk: Personal Development« ligger i de spanske og latinamerikanske App Stores og »GoodTalk« i Google Play, og et engelsk navn virker fremmed. Også fravalgt, fordi de er taget: Charla (App Store), Charlemos (»Charlemos: Juego de Cartas« i Google Play), Charlamos (App Store ES), Sobremesa (»Sobremesa: Dinner Questions«), Hablemos, Cuéntame og Conversa |

### Svensk (sv)

Pratspel har samme 2.624 kort i 33 bunker som Goodtalk (alle undtagen Efterskolen), de samme 9 sider med lege og 540 legekort, Året som gått (40 kort) og 20 opfølgningsspørgsmål. Oversat fra engelsk og tilpasset Sverige: jul med tomten og Kalle Anka, Lucia, påsk, midsommar, kräftskiva uden alkohol, lågstadiet/mellanstadiet/högstadiet/gymnasiet, studenten, Scouterna, kronor og kilometer. Ordet »sex« er undgået overalt, fordi det også er tallet seks (skrevet som 6). Nødnumre i Sådan spelar du: 112 og Minds Självmordslinjen 90101.

- **Navn i sv** (App Store, max 30): `Pratspel: samtalskort` (21)
- **Sprog i butikkerne:** Swedish (sv-SE) ved siden af dansk og engelsk
- **Privatlivspolitik, support og marketing (sv):** som engelsk (goodtalkcards.com), indtil der evt. kommer svenske sider. Pratspel har ingen hjemmeside.

**Undertitel** (App Store, max 30): `Kort för bättre samtal` (22)

**Reklametekst** (max 170):
`Dra ett kort, läs frågan högt och låt samtalet flyta. Över 2 600 frågor för par, familjen, klassen och vännerna. Gratis att spela, utan reklam.` (143)

**Søgeord** (max 100):
`samtalskort,frågor,par,dejt,familj,vänner,djupa frågor,skulle du hellre,isbrytare,samtalsspel` (93)

**Kort beskrivelse** (Google Play, max 80):
`Samtalskort för par, familj, vänner och kollegor. Gratis att spela.` (67)

**Beskrivelse** (max 4.000):

```
Pratspel är samtalskort i telefonen. Dra ett kort, läs frågan högt och låt samtalet flyta.

Över 2 600 frågor i kortlekar för dem du är med:
• Par, närhet och första dejten
• Familj, barn, nyblivna föräldrar och släkthistorier
• Skolan: lågstadiet, mellanstadiet, högstadiet, gymnasiet och studentlivet
• Scouter och Gilwell
• Vänner, kollegor och högtider
• Djupa och filosofiska frågor, drömmar, minnen och framtiden
• Tacksamhet, goda nyheter och något nytt
• Skulle du hellre, med 120 dilemman
• Svåra samtal, för de samtal som betyder något

Varje kort är märkt lätt, mellan eller djup, så du väljer själv hur djupt ni går.

Sätt att spela:
• Gissa svaret: en svarar i hemlighet, nästa gissar, med poäng om ni vill
• Året som gått: fyra rundor till nyår och födelsedagar
• Sällskapslekar med färdiga kort, till julen, nyår, middagen och bröllopet
• Dagens fråga, samma för alla den dagen

Och:
• Jokerkort då och då, till exempel ”ställ en egen fråga”
• Finns också på danska, engelska, norska, tyska, nederländska, franska och spanska. Byt språk under Mer
• Fungerar utan internet
• Inget konto, ingen reklam, inga kakor. Det du sparar stannar i telefonen
• Gratis kärna med 13 kortlekar och alla spel. Ett engångsköp öppnar resten, ingen prenumeration

Pratspel är ett samtalsspel för skoj och närhet. Det är inte terapi.
Gjort i Danmark av Mahoje.
```

**Nyheder** (sv, til versionen der indeholder svensk):
`Snakkespil finns nu på svenska som Pratspel. Välj språk under Mer, så följer dina favoriter och inställningar med.` (114)

Tjekliste til udgivelsen (kun i hånden eller med Mads' go): tilføj Swedish i App Store Connect (navn, undertitel, reklametekst, søgeord, beskrivelse, What's New, skærmbilleder fra `/sv/` i appen) og sv-SE i Google Play (titel »Pratspel: samtalskort«, kort og fuld beskrivelse, skærmbilleder, udgivelsesnoter).

### Norsk bokmål (nb)

Pratespill har samme 2.624 kort i 33 bunker som Goodtalk og Pratspel (alle undtagen Efterskolen), de samme 9 sider med lege og 540 legekort, Året som gikk (40 kort) og 20 opfølgningsspørgsmål. Oversat fra engelsk og tilpasset Norge: 17. mai, jul med nissen, risgrøt med mandel og pinnekjøtt, julebord uden alkohol, påske på fjellet, hytteliv og matpakke, barneskole (småtrinnet, mellomtrinnet), ungdomsskole og videregående, russetid og fadderuke uden alkohol, speidere og Gilwell, kroner. Nødnumre i Slik spiller du: 113 (ambulance) og 112 (politi), og Mental Helses hjelpetelefon 116 123. Telefoner på bokmål, nynorsk og »no« åbner norsk; nynorsk har ingen egen oversættelse.

Norsk skriver mange af de ord, testen bruger til at finde danske rester (hvordan, hvem, ikke, jeg, og, også, være), og bruger æ og ø. `DANISH_EXCEPTIONS` i `src/__tests__/appLocales.test.ts` tjekker derfor norsk mod de danske stavemåder, bokmål ikke har (hvad, noget, nogen, spørgsmål, efter, meget, mig/dig/sig, af, nu, sjov, bedste, hvornår ...), og mod svensk ä/ö.

- **Navn i nb** (App Store, max 30): `Pratespill: samtalekort` (23)
- **Sprog i butikkerne:** Norwegian Bokmål (App Store: Norwegian, Google Play: no-NO) ved siden af appens øvrige sprog
- **Privatlivspolitik, support og marketing (nb):** som engelsk (goodtalkcards.com). Pratespill har ingen hjemmeside.

**Undertitel** (App Store, max 30): `Kort for bedre samtaler` (23)

**Reklametekst** (max 170):
`Trekk et kort, les spørsmålet høyt og la praten gå. Over 2 600 spørsmål for par, familien, klassen og vennene. Gratis å spille, uten reklame.` (141)

**Søgeord** (max 100):
`samtalekort,spørsmål,par,date,familie,venner,dype spørsmål,vil du heller,isbryter,samtalespill` (94)

**Kort beskrivelse** (Google Play, max 80):
`Samtalekort for par, familie, venner og kolleger. Gratis å spille.` (66)

**Beskrivelse** (max 4.000, 1308 tegn):

```
Pratespill er samtalekort på telefonen. Trekk et kort, les spørsmålet høyt og la praten gå.

Over 2 600 spørsmål i kortstokker for dem du er sammen med:
• Par, nærhet og første date
• Familie, barn, nybakte foreldre og familiehistorier
• Skolen: småtrinnet, mellomtrinnet, ungdomsskolen, videregående og studentlivet
• Speidere og Gilwell
• Venner, kolleger og høytider
• Dype og filosofiske spørsmål, drømmer, minner og framtiden
• Takknemlighet, gode nyheter og noe nytt
• Vil du heller, med 120 dilemmaer
• Vanskelige samtaler, for samtalene som betyr noe

Hvert kort er merket lett, middels eller dypt, så du velger selv hvor dypt dere går.

Måter å spille på:
• Gjett svaret: én svarer i hemmelighet, nestemann gjetter, med poeng om dere vil
• Året som gikk: fire runder til nyttår og bursdager
• Selskapsleker med ferdige kort, til jul, julebord, nyttår, middagen og bryllupet
• Dagens spørsmål, det samme for alle den dagen

Og:
• Jokerkort innimellom, for eksempel «still et eget spørsmål»
• Finnes også på dansk, engelsk, svensk, tysk, nederlandsk, fransk og spansk. Bytt språk under Mer
• Virker uten internett
• Ingen konto, ingen reklame, ingen informasjonskapsler. Det du lagrer, blir på telefonen
• Gratis kjerne med 13 kortstokker og alle spill. Ett engangskjøp åpner resten, ikke noe abonnement

Pratespill er et samtalespill for moro og nærhet. Det er ikke terapi.
Laget i Danmark av Mahoje.
```

**Nyheder** (nb, til versionen der indeholder norsk):
`Snakkespil finnes nå på norsk som Pratespill. Velg språk under Mer, så blir favorittene og innstillingene dine med.` (115)

Tjekliste til udgivelsen (kun i hånden eller med Mads' go): tilføj Norwegian i App Store Connect (navn, undertitel, reklametekst, søgeord, beskrivelse, What's New, skærmbilleder fra `/nb/` i appen) og no-NO i Google Play (titel »Pratespill: samtalekort«, kort og fuld beskrivelse, skærmbilleder, udgivelsesnoter). Den svenske beskrivelse har fået norsk med, ligesom de andre sprogs beskrivelser nævner alle appens sprog. Worker'en skal deployes, før rapporter fra Pratespill viser den norske tekst (indtil da får de engelske svar og mailen uden norsk tekst).

### Tysk (de)

Plauderspiel har samme 2.624 kort i 33 bunker som Goodtalk og Pratspel, de samme 9 sider med lege og 540 legekort, Jahresrückblick (40 kort) og 20 opfølgningsspørgsmål. Oversat fra engelsk med du-form og tilpasset Tyskland: Advent med Adventskalender og Nikolaus, Heiligabend med Bescherung, Wichteln, Weihnachtsfeier uden alkohol, Silvester med Wachsgießen og »Dinner for One«, Einschulung med Schultüte, Grundschule/Unterstufe/Mittelstufe/Oberstufe, Abitur og Abiball, Erstiwoche og WG, Pfadfinder (Stamm, Gruppenstunde, Zeltlager) og Woodbadge, euro og kilometer. Kønsneutralt, hvor det kan lade sig gøre uden stjerner (»Lehrkraft«, »die andere Person«), ellers begge former (»Freund oder Freundin«). Nødnumre i So spielt ihr: 112 og TelefonSeelsorge 0800 111 0 111 / 0800 111 0 222 (telefonseelsorge.de). Enhedssproget `de` dækker også Østrig og Schweiz.

- **Navn i de** (App Store, max 30): `Plauderspiel: Gesprächskarten` (29)
- **Sprog i butikkerne:** German (de-DE) ved siden af appens øvrige sprog
- **Privatlivspolitik, support og marketing (de):** som engelsk (goodtalkcards.com), indtil der evt. kommer tyske sider. Plauderspiel har ingen hjemmeside.

**Undertitel** (App Store, max 30): `Karten für bessere Gespräche` (28)

**Reklametekst** (max 170):
`Zieh eine Karte, lies die Frage laut vor und lass das Gespräch fließen. Über 2.600 Fragen für Paare, Familie, Klasse und Freunde. Kostenlos spielbar, ohne Werbung.` (163)

**Søgeord** (max 100; »Gesprächskarten« står allerede i navnet, som App Store også søger i):
`fragen,paare,date,familie,freunde,tiefe fragen,würdest du lieber,eisbrecher,kennenlernen` (88)

**Kort beskrivelse** (Google Play, max 80):
`Gesprächskarten für Paare, Familie, Freunde und Kollegen. Kostenlos spielbar.` (77)

**Beskrivelse** (max 4.000; 1.517 tegn):

```
Plauderspiel bringt Gesprächskarten aufs Handy. Zieh eine Karte, lies die Frage laut vor und lass das Gespräch fließen.

Über 2.600 Fragen in Kartenstapeln für die Menschen, mit denen du zusammen bist:
• Paare, Nähe und das erste Date
• Familie, Kinder, frischgebackene Eltern und Familiengeschichten
• Schule: Grundschule, Unterstufe, Mittelstufe, Oberstufe und Studium
• Pfadfinder und Woodbadge
• Freunde, Kollegen und Feiertage
• Tiefe und philosophische Fragen, Träume, Erinnerungen und die Zukunft
• Dankbarkeit, gute Nachrichten und etwas Neues
• Würdest du lieber, mit 120 Dilemmas
• Schwierige Gespräche, für die Gespräche, auf die es ankommt

Jede Karte ist als leicht, mittel oder tief markiert, so entscheidest du selbst, wie tief ihr geht.

So könnt ihr spielen:
• Rate die Antwort: eine Person antwortet heimlich, die nächste rät, mit Punkten, wenn ihr wollt
• Jahresrückblick: vier Runden für Silvester und Geburtstage
• Partyspiele mit fertigen Karten, für Weihnachten, Silvester, den Esstisch und die Hochzeit
• Die Frage des Tages, für alle am selben Tag gleich

Außerdem:
• Ab und zu eine Jokerkarte, zum Beispiel „Stell eine eigene Frage“
• Auch auf Dänisch, Englisch, Schwedisch, Norwegisch, Niederländisch, Französisch und Spanisch. Die Sprache wechselst du unter Mehr
• Funktioniert ohne Internet
• Kein Konto, keine Werbung, keine Cookies. Was du speicherst, bleibt auf deinem Handy
• Kostenloser Kern mit 13 Kartenstapeln und allen Spielen. Ein Einmalkauf öffnet den Rest, kein Abo

Plauderspiel ist ein Gesprächsspiel für Spaß und Nähe. Es ist keine Therapie.
Gemacht in Dänemark von Mahoje.
```

**Nyheder** (de, til versionen der indeholder tysk):
`Snakkespil gibt es jetzt auf Deutsch als Plauderspiel. Wähle die Sprache unter Mehr, deine Favoriten und Einstellungen kommen mit.` (130)

Tjekliste til udgivelsen (kun i hånden eller med Mads' go): tilføj German i App Store Connect (navn, undertitel, reklametekst, søgeord, beskrivelse, What's New, skærmbilleder fra `/de/` i appen) og de-DE i Google Play (titel »Plauderspiel: Gesprächskarten«, kort og fuld beskrivelse, skærmbilleder, udgivelsesnoter). Kortrapporter på tysk kræver, at worker'en deployes med `de` i `APP_LANGS` (trin 6 nedenfor).

### Hollandsk (nl)

Praatspel har samme 2.624 kort i 33 bunker som Goodtalk (alle undtagen Efterskolen), de samme 9 sider med lege og 540 legekort, Het jaar dat was (40 kort) og 20 opfølgningsspørgsmål. Oversat fra engelsk med je-form og tilpasset Holland (og læseligt i Flandern): Sinterklaas med pakjesavond, surprises og gedichten, kerst, oud en nieuw med oliebollen, Koningsdag med vrijmarkt, basisskolens groep 3-8, onderbouw og bovenbouw på middelbare school, studentenleven, Scouting Nederland (opkomst, patrouille, insigne), Expeditie Robinson, euro og kilometer. Ingen alkohol, heller ikke ved kerstfeest og bryllup (»borrel« er undgået). Nødnumre i Zo speel je: 112, 113 Zelfmoordpreventie (113 eller 0800-0113, chat på 113.nl) og Zelfmoordlijn 1813 i Belgien. Telefoner på `nl` (også `nl-BE`) åbner hollandsk.

- **Navn i nl** (App Store, max 30): `Praatspel: gesprekskaarten` (26)
- **Sprog i butikkerne:** Dutch (nl-NL) ved siden af appens øvrige sprog
- **Privatlivspolitik, support og marketing (nl):** som engelsk (goodtalkcards.com). Praatspel har ingen hjemmeside.

**Undertitel** (App Store, max 30): `Kaarten voor betere gesprekken` (30)

**Reklametekst** (max 170):
`Trek een kaart, lees de vraag hardop voor en laat het gesprek vanzelf gaan. Ruim 2.600 vragen voor stellen, het gezin, de klas en vrienden. Gratis te spelen.` (157)

**Søgeord** (max 100):
`gesprekskaarten,vragen,stel,date,gezin,vrienden,diepe vragen,wat zou je liever,ijsbreker,praatspel` (98)

**Kort beskrivelse** (Google Play, max 80):
`Gesprekskaarten voor stellen, gezinnen, vrienden, collega's. Gratis te spelen.` (78)

**Beskrivelse** (max 4.000, her 1.435):

```
Praatspel is gesprekskaarten op je telefoon. Trek een kaart, lees de vraag hardop voor en laat het gesprek vanzelf gaan.

Ruim 2.600 vragen in stapels voor de mensen met wie je bent:
• Stellen, intimiteit en de eerste date
• Familie, kinderen, net ouders en familieverhalen
• School: groep 3 tot 8, onderbouw, bovenbouw en het studentenleven
• Scouting en Gilwell
• Vrienden, collega's en feestdagen, van Sinterklaas tot Koningsdag
• Diepe en filosofische vragen, dromen, herinneringen en de toekomst
• Dankbaarheid, goed nieuws en iets nieuws
• Wat zou je liever, met 120 dilemma's
• Moeilijke gesprekken, voor de gesprekken die ertoe doen

Elke kaart is licht, midden of diep, zodat je zelf kiest hoe diep jullie gaan.

Manieren om te spelen:
• Raad het antwoord: één antwoordt in het geheim, de volgende raadt, met punten als je wilt
• Het jaar dat was: vier rondes voor oud en nieuw en verjaardagen
• Gezelschapsspellen met kant-en-klare kaarten, voor kerst, oud en nieuw, aan tafel en op de bruiloft
• Vraag van de dag, voor iedereen dezelfde

En verder:
• Af en toe een jokerkaart, zoals “stel een eigen vraag”
• Ook in het Deens, Engels, Zweeds, Noors, Duits, Frans en Spaans. Wissel van taal onder Meer
• Werkt zonder internet
• Geen account, geen reclame, geen cookies. Wat je bewaart, blijft op je telefoon
• Gratis kern met 13 stapels en alle spellen. Eén eenmalige aankoop opent de rest, geen abonnement

Praatspel is een gespreksspel voor plezier en verbondenheid. Het is geen therapie.
Gemaakt in Denemarken door Mahoje.
```

**Nyheder** (nl, til versionen der indeholder hollandsk):
`Snakkespil is er nu in het Nederlands als Praatspel. Kies je taal onder Meer, je favorieten en instellingen gaan mee.` (117)

Tjekliste til udgivelsen (kun i hånden eller med Mads' go): tilføj Dutch i App Store Connect (navn, undertitel, reklametekst, søgeord, beskrivelse, What's New, skærmbilleder fra `/nl/` i appen) og nl-NL i Google Play (titel »Praatspel: gesprekskaarten«, kort og fuld beskrivelse, skærmbilleder, udgivelsesnoter). Kortrapporter på hollandsk kræver, at worker'en deployes med den nye `worker/src/index.ts` og en frisk `cards.json`.

### Fransk (fr)

Fransk har samme 2.624 kort i 33 bunker som Goodtalk, de samme 9 sider med lege (71 lege, 540 legekort), L'année écoulée (40 kort) og 20 opfølgningsspørgsmål. Oversat fra engelsk med tu-form og tilpasset Frankrig: Noël med réveillon, bûche og Père Noël, galette des rois med fève og krone, la Chandeleur, le 14 juillet, la Toussaint, la rentrée og les grandes vacances, skoletrinene CP-CE2, CM1-6e, collège (brevet) og lycée (bac), fac og partiels, Scouts et Guides de France med patrouille og veillée, Badge de bois for Gilwell, euro og kilometer. Ingen alkohol, heller ikke ved mariage og fête de fin d'année (ordet »vin« undgås, så »vin d'honneur« hedder »la réception«). Fransk typografi: hårdt mellemrum (U+00A0) før ? ! : ; og inden for « ». Nødnumre i Comment jouer: 112, 15 (SAMU) og 3114 (numéro national de prévention du suicide). Spillenes titler deles ved kolon, så de internationale app-skærme trimmer titlen (`split(":")[0].trim()`).

**Navnetjek** (iTunes Search API i FR, BE, CH og CA og Google Plays søgning i FR, 16/11-2026):

- **Goodtalk** er valgt. Det er allerede appens navn på engelsk, og i FR, BE, CH og CA viser App Store i dag dk.snakkespil.app som »Goodtalk: Conversation Cards« (BE, CA) eller »Snakkespil« (FR, CH). Et fransk sprog med samme navn giver ét brand i hele den fransktalende verden, også i Belgien, Schweiz og Québec, hvor folk skifter mellem fransk og engelsk. De andre Goodtalk-apps er fra andre kategorier: »GoodTalk: Personal Development« (com.goodtalk), »GoodTalk: AI Couples Therapy«, »Good Talk, better conversation« og i Google Play »Good Talk« (com.chummasoft.goodtalk) og »GoodTalk« (com.coach.goodtalk). Den kollision fandtes allerede for engelsk.
- **Causette** blev fravalgt: »Causette : Cartes Questions« er en app med spørgekort på fransk, altså en direkte konkurrent.
- **Papote** blev fravalgt: »Papote: Learn French by Video« findes i alle fire lande.
- »Parlons-en« gav ingen app i App Store, men er en almindelig vending (svær at finde og at eje), og Google Play har »Parlons Jeu« (com.parlons.jeu).

- **Navn i fr** (App Store, max 30, og Google Play-titel, max 30): `Goodtalk : jeu de conversation` (30)
- **Sprog i butikkerne:** French (fr-FR) ved siden af appens øvrige sprog. Fransk-canadisk (fr-CA) kan få samme tekster.
- **Privatlivspolitik, support og marketing (fr):** som engelsk (goodtalkcards.com). Fransk har ingen hjemmeside.

**Undertitel** (App Store, max 30): `Cartes pour mieux se parler` (27)

**Reklametekst** (max 170):
`Tire une carte, lis la question tout haut et laisse venir la conversation. Plus de 2 600 questions pour le couple, la famille, la classe et les amis. Gratuit, sans pub.` (168)

**Søgeord** (max 100; »Goodtalk« og »conversation« står i navnet og gentages ikke):
`cartes questions,couple,rendez-vous,famille,amis,tu préfères,brise-glace,discussion,jeu de société` (98)

**Kort beskrivelse** (Google Play, max 80):
`Cartes de conversation pour couples, familles, amis. Gratuit pour jouer.` (72)

**Beskrivelse** (max 4.000, 1619 tegn):

```
Goodtalk, ce sont des cartes de conversation dans ton téléphone. Tire une carte, lis la question à voix haute et laisse la conversation venir.

Plus de 2 600 questions, en jeux de cartes pour chaque moment :
• Le couple, l'intimité et le premier rendez-vous
• La famille, les enfants, les jeunes parents et les histoires de famille
• L'école : du CP au CE2, du CM1 à la 6e, le collège, le lycée et la vie étudiante
• Les scouts et le Badge de bois
• Les amis, les collègues et les fêtes
• Des questions profondes et philosophiques, les rêves, les souvenirs et l'avenir
• La gratitude, les bonnes nouvelles et les nouveautés à deux
• Tu préfères, avec 120 dilemmes
• Les sujets difficiles, pour les conversations qui comptent

Chaque carte est marquée légère, moyenne ou profonde : à vous de choisir jusqu'où aller.

Des façons de jouer :
• Devine la réponse : l'un répond en secret, le suivant devine, avec des points si vous voulez
• L'année écoulée : quatre manches pour le Nouvel An et les anniversaires
• Des jeux de groupe avec leurs cartes, pour Noël, le réveillon, le repas en famille et le mariage
• La question du jour, la même pour tout le monde ce jour-là

Et aussi :
• Des cartes joker de temps en temps, comme « pose ta propre question »
• Existe aussi en danois, anglais, suédois, norvégien, allemand, néerlandais et espagnol. Change de langue dans Plus
• Fonctionne sans internet
• Pas de compte, pas de pub, pas de cookies. Ce que tu enregistres reste dans ton téléphone
• Un noyau gratuit avec 13 jeux et toutes les parties. Un achat unique ouvre le reste, sans abonnement

Goodtalk est un jeu de conversation, pour le plaisir et pour se rapprocher. Ce n'est pas une thérapie.
Créé au Danemark par Mahoje.
```

**Nyheder** (fr, til versionen der indeholder fransk):
`Snakkespil parle maintenant français, sous le nom de Goodtalk. Choisis la langue dans Plus : tes favoris et tes réglages te suivent.` (132)

Tjekliste til udgivelsen (kun i hånden eller med Mads' go): tilføj French i App Store Connect (navn, undertitel, reklametekst, søgeord, beskrivelse, What's New, skærmbilleder fra `/fr/` i appen) og fr-FR i Google Play (titel, kort og fuld beskrivelse, skærmbilleder, udgivelsesnoter). Kør `bun x tsx scripts/export-cards.ts` og deploy worker'en, så rapporter fra fransk viser den franske tekst.

### Spansk (es)

Charlando har samme 2.624 kort i 33 bunker som Goodtalk, de samme 9 sider med lege (71 lege) og 540 legekort, El año que pasó (40 kort) og 20 opfølgningsspørgsmål. Oversat fra engelsk og tilpasset Spanien, men på neutral spansk med tú og uden vosotros, så det også virker i Latinamerika: Nochebuena, Reyes Magos med roscón og carta a los Reyes, amigo invisible, villancicos, Nochevieja med campanadas og de tolv druer, Semana Santa, noche de San Juan, Primaria/ESO/Bachillerato og selectividad, grupo scout og Insignia de Madera, euro og kilometer. Ingen alkohol (heller ikke »vino« som datid af venir eller »copa« som pokal, fordi testen fanger ordene). Nødnumre i Cómo se juega: 112 og 024 (Línea de atención a la conducta suicida), ellers findahelpline.com.

- **Navn i es** (App Store, max 30): `Charlando: cartas para hablar` (29)
- **Sprog i butikkerne:** Spanish (Spain) (es-ES) i App Store og es-ES i Google Play. Mexico og resten af Latinamerika (es-MX, es-419) kan få samme tekster senere
- **Privatlivspolitik, support og marketing (es):** som engelsk (goodtalkcards.com). Charlando har ingen hjemmeside.

**Undertitel** (App Store, max 30): `Preguntas para conversar mejor` (30)

**Reklametekst** (max 170):
`Saca una carta, lee la pregunta en voz alta y deja que la charla fluya. Más de 2600 preguntas para parejas, familia, clase y amigos. Gratis para jugar, sin anuncios.` (165)

**Søgeord** (max 100):
`preguntas,pareja,cita,familia,amigos,preguntas profundas,qué prefieres,rompehielos,conversación` (95)

**Kort beskrivelse** (Google Play, max 80):
`Cartas de conversación para parejas, familia, amigos. Gratis para jugar.` (72)

**Beskrivelse** (max 4.000, her 1397):

```
Charlando son cartas de conversación en el teléfono. Saca una carta, lee la pregunta en voz alta y deja que la charla fluya.

Más de 2600 preguntas en barajas para cada momento:
• Pareja, intimidad y primera cita
• Familia, niños, padres primerizos e historias de familia
• El cole: Primaria, Secundaria, Bachillerato y vida universitaria
• Scouts e Insignia de Madera
• Amigos, colegas y fiestas
• Preguntas profundas y filosóficas, sueños, recuerdos y futuro
• Gratitud, buenas noticias y algo nuevo
• ¿Qué prefieres?, con 120 dilemas
• Temas difíciles, para las conversaciones que importan

Cada carta está marcada como ligera, media o profunda, así eliges hasta dónde llegar.

Formas de jugar:
• Adivina la respuesta: uno responde en secreto y el siguiente adivina, con puntos si apetece
• El año que pasó: cuatro rondas para Nochevieja y cumpleaños
• Juegos de grupo con cartas listas, para Navidad, Nochevieja, la sobremesa y las bodas
• La pregunta del día, la misma para todos ese día

Y además:
• Comodines de vez en cuando, por ejemplo «haz tu propia pregunta»
• También en danés, inglés, sueco, noruego, alemán, neerlandés y francés. Cambia de idioma en Más
• Funciona sin internet
• Sin cuenta, sin anuncios, sin cookies. Lo que guardas se queda en el teléfono
• Un núcleo gratis con 13 barajas y todos los juegos. Una compra única abre el resto, sin suscripción

Charlando es un juego de conversación para pasarlo bien y sentirse cerca. No es una terapia.
Hecho en Dinamarca por Mahoje.
```

**Nyheder** (es, til versionen der indeholder spansk):
`Snakkespil ya está en español con el nombre Charlando. Elige el idioma en Más, y tus favoritos y ajustes te acompañan.` (118)

Tjekliste til udgivelsen (kun i hånden eller med Mads' go): tilføj Spanish (Spain) i App Store Connect (navn, undertitel, reklametekst, søgeord, beskrivelse, What's New, skærmbilleder fra `/es/` i appen) og es-ES i Google Play (titel »Charlando: cartas para hablar«, kort og fuld beskrivelse, skærmbilleder, udgivelsesnoter). Deploy worker'en, så rapporter fra `/es/` viser den spanske tekst.

### Et nyt sprog i appen

For hvert sprog, i sin egen PR:

1. Tilføj sproget i `src/locales/appLocales.ts` (`web: false`, `more: "/more/"`, navn og enhedssprog). Norsk bokmål (`nb`, `nn` og `no`) er tilføjet.
2. Opret `src/locales/<kode>/` som en kopi af `src/locales/sv/` og oversæt fra engelsk: `ui.ts`, `ui.app.ts`, `site.ts`, `site.app.ts`, `screens.ts`, `content.tsx` (nødnumre og hjælpelinjer for landet), `aaret.ts`, `followUps.ts`, `decks/*.ts`, `games/*.ts`, `games.ts`, `marks.ts` (entydige bagsidebogstaver). Tilpas kulturelt (helligdage, mad, skoletrin, spejderkorps, navne, valuta).
3. Tilføj sprogets ord i `CONTENT_RULES` i `src/__tests__/appLocales.test.ts` (alkohol og voksenord på sproget). Sprog, der deler danske ord og bogstaver, får en undtagelse i `DANISH_EXCEPTIONS` (som norsk).
4. Hjemmeskærmens navn: `ios/App/Sprog/<kode>.lproj/InfoPlist.strings` og `android/app/src/sprog/res/values-<kode>/strings.xml` (`nb` hedder `values-nb` og `nb.lproj`).
5. Butikstekster på sproget i denne fil, med tegnantal, og et navnetjek mod App Store og Google Play.
6. Kortrapporter: tilføj sproget i `APP_ONLY` i `scripts/export-cards.ts` (scriptet fejler ellers) og i `APP_LANGS` og `TEXT` i `worker/src/index.ts`, kør `bun x tsx scripts/export-cards.ts` og deploy worker'en.
7. `bun run test:run` og `bash scripts/build-app.sh`; CI-trinnet »The app's other languages« tjekker den nye mappe af sig selv.

## Snakkespil 18+ (voksenapp, issue #57)

Særskilt app med kun voksen- og parbunker, bygget fra samme native projekt med `APP_VARIANT=voksen` (ruterne `src/app/**/*.voksen.tsx`, bunkerne i `src/voksen/decks.ts`). CI-artefakt: `snakkespil-voksen-android-<nr>`. Appen spørger om alder ved første start (`src/voksen/AgeGate.tsx`).

**Indholdsgrænse (fra butikkernes regler, læst 21/10-2026):**
- Apple 1.1.4 afviser "overtly sexual or pornographic material", dvs. eksplicitte beskrivelser af kønsdele eller seksuelle handlinger, der skal vække erotiske følelser.
- Google Play afviser indhold "intended to be sexually gratifying", sexguides og eksplicit tekst, også i butiksteksten.
- Derfor: kortene må være flirtende, frække og nære (kys, berøring, lyst, fantasier som emne), men aldrig beskrive sex, kroppe eller give instruktioner. Testen `voksen.test.ts` afviser eksplicitte ord i udfordringerne. Ingen frække ord i butiksteksten.

- **Navn:** Snakkespil 18+
- **Bundle-/pakke-id:** dk.snakkespil.voksen
- **Kategori:** Lifestyle / Google Play: Livsstil
- **Privatlivspolitik:** https://snakkespil.dk/privatliv/

**Undertitel** (max 30): `Samtalekort for par`

**Reklametekst** (max 170):
`Kort til jer to: modige spørgsmål, nærhed og små udfordringer. Skiftes til at trække, og lær hinanden at kende på ny. Gratis og uden reklamer.`

**Søgeord** (max 100): `par,kæreste,parforhold,samtalekort,date night,intimitet,spørgsmål til par,udfordringer`

**Kort beskrivelse** (Google Play, max 80): `Samtalekort og små udfordringer for par. Kun for voksne.`

**Beskrivelse:**

```
Snakkespil 18+ er samtalekort for par. Træk et kort, og lad det tage jer et sted hen, I ikke kommer hver dag.

Bunker:
• Udfordringer: kys, berøring og små opgaver, kun i appen
• Kun for voksne: modige spørgsmål om lyst, fantasier og jer to
• Intimitet og Parforhold
• Kend din partner
• Første date

Hvert kort er mærket let, medium eller dyb. Ingen konto, ingen reklamer, ingen cookies. Det, du gemmer, bliver på telefonen.

Kun for voksne over 18. Snakkespil 18+ er et samtalespil til par. Det er ikke terapi.
Lavet i Danmark af Mahoje.
```

**Aldersmærkning:**
- App Store: Moden eller antydende tematik **hyppig/intens**, seksuelt indhold eller nøgenhed **sjælden/mild** (antydende tekst, ingen beskrivelser). Forventet **18+** på Apples aldersskala. Ingen brugerindhold.
- Google Play (IARC): seksuelt indhold **ja, antydende tekst uden nøgenhed eller beskrivelser**, groft sprog nej, vold nej. Forventet **PEGI 16/18**. Målgruppe: **18 år og opefter**.
- Datasikkerhed: som Snakkespil ovenfor.

## Indsendelse til review (status 6/11-2026)

**Status:**
- 10/11: Snakkespil 2.0.0 (build 1261) er godkendt og live. Goodtalk blev afvist efter 4.3/4.2.6 og bliver det engelske sprog i Snakkespil 2.1.0 (se *Engelsk i Snakkespil*). Punkterne om Goodtalk herunder er forældede.
- App Store: Snakkespil 2.0.0 blev afvist 22/10 efter 2.1 (Information Needed). Apple vil have en skærmoptagelse fra en fysisk iPhone og svar på syv punkter. Goodtalk og Snakkespil 18+ har app-poster med version 2.0.0, men mangler metadata, aldersmærkning, App Privacy og screenshots. Builds i App Store Connect: 1245 (Snakkespil, Goodtalk) og 1234 (18+, kørsel 245 døde under 18+-buildet).
- Google Play: alle tre apps har 2.0.0 (243) på lukket test (alpha). Produktion er tom. En personlig udviklerkonto skal have 12 testere i 14 dage, før produktion kan søges.

**Lært af Ovardos afvisning 27/10 (2.1(a) Sign in with Apple på iPad, 5.1.1(v) kontosletning):** ingen af de tre apps har login eller konto, så kontosletning og Sign in with Apple gælder ikke. iPad testes alligevel på en rigtig iPad eller en iPad-simulator før indsendelse, og iPad-screenshots skal vise den nuværende app.

**Version og build:** ingen af apperne er udgivet nogen steder, så versionen bliver 2.0.0. iOS bruger nyeste CI-build fra master (over 1245), Android nyeste versionCode (over 243). (Dengang uploadede hvert master-build. Nu kræver det et tag, se *Builds til butikkerne*.)

**Klik for Mads, App Store Connect (Snakkespil, app 6825365746):**
1. Installér nyeste build fra TestFlight på en iPhone med nyeste iOS.
2. Optag skærmen fra appen åbnes: vælg en bunke, vend to-tre kort, del et kort, gem en favorit, åbn I dag, slå påmindelsen til i Mere, åbn Rapportér på et kort (vis at formularen indlæses), og send en rapport med Rapportér (flag-ikonet) på et kort og tjek, at mailen kommer frem, og vis Privatliv under Mere. Kommer rapporten ikke frem, skal Rapportér-sætningen ud af review-noten, før der indsendes.
3. Under App Review: svar på beskeden i Resolution Center med optagelsen og teksten fra *Notes for review* nedenfor. Lav samme upload som vedhæftning under App Review Information.
4. Tjek App Privacy: Usage Data (Product Interaction), User Content (Other User Content), Purchases (Purchase History), Identifiers (Device ID) og Diagnostics (Crash Data, Other Diagnostic Data), alle "Not linked", ingen tracking.
5. Skift iPad-screenshots ud (13", 2064×2752).
6. Vælg den nye build og send til review (eller giv go, så kører agenten `asc review submit`).

**Klik for Mads, Goodtalk (6826397017) og Snakkespil 18+ (6826397377):**
1. Aldersmærkning i App Store Connect (spørgeskemaet under App Information): Goodtalk som Snakkespil ovenfor; 18+ som beskrevet under Snakkespil 18+.
2. App Privacy som Snakkespil. Det kan ikke sættes via API.
3. Resten (beskrivelse, søgeord, kategori, pris, tilgængelighed, review-noter, screenshots) sættes med `new_app_asc.py` på Mac'en. Agenten kan køre den.
4. Goodtalk skal indsendes med en build bygget efter PR #109 (hjertet på kortene); build 1245 har en Favorites-fane uden måde at gemme på.
5. Indsend først, når Snakkespil er godkendt, så Apple ikke behandler tre nye apps fra en ny konto på én gang.

**Klik for Mads, Google Play Console:**
1. Erklær trader-status under Konto > Kontooplysninger > Om dig (frist 1/2-2027). Som trader vises adresse og telefon offentligt i Play.
2. Kontoen er en personlig udviklerkonto, så kravet om 12 testere i 14 dage gælder. Tjek under Test > Lukket test, om det er opfyldt. Søg derefter om produktionsadgang (spørgeskemaet om testen).
3. Opdatér Datasikkerhed, hvis rapportkommentaren ikke allerede står der (se ovenfor).

## Notes for review (App Store Connect, engelsk)

Teksterne ligger i App Store Connect under App Review Information (sat 6/11-2026). De dækker Apples syv punkter fra 2.1-afvisningen.

**Snakkespil 2.1.0 (læg foran noten til Snakkespil nedenfor):**

```
What's new in 2.1.0: English. On 10 November 2026 App Review rejected our separate English app Goodtalk (Apple ID 6826397017, submission 2798f19f-962b-4dc2-8c3b-8f54f21505fa) under 4.3 and 4.2.6 and suggested delivering it as a content addition within another app on our account. We have done exactly that: Goodtalk's English cards are now the English language of Snakkespil, and Goodtalk will not be submitted again.

How it works: on a Danish, Norwegian or Swedish device the app opens in Danish, elsewhere in English. Users can switch at any time on the Mere / More tab ("Dansk / English"); favourites, settings and the reminder carry over. On an English device the home screen name is "Goodtalk", the English edition's name. The English edition has the same four tabs, 33 of the 34 decks, Guess the answer, Year in review and the games. Some parts are Danish only: the Efterskolen deck, Trappen, Aftensmad, pass the phone, shuffle all, statistics and your own questions. The English store listing is "Goodtalk: Conversation Cards". Neither language contains adult content.

Everything below applies to both languages.
```

**Snakkespil:**

```
Snakkespil is a Danish conversation card game that is free to play, with one optional one-time in-app purchase to unlock more decks for couples, families, friends, school classes and scout groups who want better conversations than small talk. The app contains thousands of question cards in more than 30 themed decks (couples, family dinner, friends, school, scouts, deep talks) that people take turns answering, plus game modes such as Trappen (questions that get deeper step by step), Aftensmad (dinner), Gæt svaret (guess the answer) and Året der gik (the year that was). Target audience: Danish-speaking families, couples and teachers; content is suitable for ages 13+. The 18+ deck from the website is NOT included in this app.

How to use: Spil tab: pick a deck, tap the card to flip it, tap "Næste kort" for the next card. Heart icon saves a favourite on the device (Favoritter tab). I dag tab: question of the day. Mere tab: settings, how to play, privacy policy, about, and an optional daily reminder (local notification, asked only when the user turns it on). The share button opens the native share sheet.

Offline: all cards and game modes are bundled in the app and work without a network connection.

iPad: the app supports iPad in all orientations with the same features as on iPhone.

External services:
- Cookieless, anonymous usage statistics (which decks are played, number of cards) via self-hosted Umami (stats.mahoje.dk). No personal data, no advertising IDs and no tracking across apps or websites; Umami derives a short-lived anonymous visit ID that cannot be traced to a person.
- The optional report button on a card (flag icon, labelled "Rapportér") sends the card id, a reason and an optional comment to the developer's own server (snakkespil.dk/api), protected against spam by Cloudflare Turnstile. No names, emails or device identifiers are sent.
- Purchases: the one-time purchase is handled by Apple's / Google's store and RevenueCat (RevenueCat, Inc., data processor), which receives an anonymous app user ID, the purchase, device type/OS and IP address. No names, emails or advertising IDs.
- Error reports: if the app fails, it sends the error type, stack trace, app version, phone model and OS version to the developer's own server (fejlspor.mahoje.dk). No user identifiers, names or content; deleted after 90 days.
No login provider, advertising SDK or AI service is used.

Accounts: none. There is no account creation, so account deletion does not apply. All data (favourites, settings, progress) is stored locally on the device and removed when the app is deleted.
User-generated content: users can write their own questions, but they are stored only on their own device and are never uploaded or shown to other users (they only leave the device if the user shares one via the share sheet).
Regional differences: none, the app works the same everywhere; content is in Danish and English.
Regulated industry / third-party material: not applicable, all questions are written by the developer. Help lines shown in "Sådan spiller I" are public Danish crisis lines.
In-App Purchase: one optional non-consumable product, "Alle bunker" (snakkespil_alle), which unlocks 21 more decks. The app is free to use: 13 decks, all game modes, reminders and all languages need no purchase. No subscription, no ads, no account. To test: tap a deck with a lock icon (e.g. "Intimitet") or More > "Lås alle bunker op"; "Gendan køb" restores. Existing users keep all decks. Full note: docs/iap.md.

A screen recording from a physical iPhone running the latest iOS is attached to this submission.
```

**Goodtalk (app 6826397017, afvist 10/11-2026, sendes ikke igen; teksten genbruges til den engelske del):**

```
Goodtalk is a conversation card game in English that is free to play, with one optional one-time in-app purchase to unlock more decks for couples, families and friends who want better conversations than small talk. It is the English edition of the Danish app Snakkespil (same developer). The app contains more than 2,600 question cards in 33 themed decks (couples, family dinner, friends, deep talks) that people take turns answering, plus the game modes Guess the answer and Year in review. Target audience: English-speaking families, couples and friends; content is suitable for ages 13+. There is no adult content in this app.

How to use: no account, no login, no setup. Play tab: pick a deck, tap the card to flip it, tap "Next card" for the next one. The heart icon saves a favourite on the device (Favorites tab). Today tab: question of the day. More tab: settings, how to play, party games, about and privacy policy. The share button opens the native share sheet. Haptic feedback on card flips.

Offline: all cards and game modes are bundled in the app and work without a network connection.

iPad: the app supports iPad in all orientations with the same features as on iPhone.

External services:
- Cookieless, anonymous usage statistics (which decks are played, number of cards) via self-hosted Umami (stats.mahoje.dk). No personal data, no advertising IDs and no tracking across apps or websites; Umami derives a short-lived anonymous visit ID that cannot be traced to a person.
- The optional report button on a card (flag icon, labelled "Report") sends the card id, a reason and an optional comment to the developer's own server (goodtalkcards.com/api), protected against spam by Cloudflare Turnstile. No names, emails or device identifiers are sent.
- Purchases: the one-time purchase is handled by Apple's / Google's store and RevenueCat (RevenueCat, Inc., data processor), which receives an anonymous app user ID, the purchase, device type/OS and IP address. No names, emails or advertising IDs.
- Error reports: if the app fails, it sends the error type, stack trace, app version, phone model and OS version to the developer's own server (fejlspor.mahoje.dk). No user identifiers, names or content; deleted after 90 days.
No login provider, advertising SDK or AI service is used.

Accounts: none. There is no account creation, so account deletion does not apply. Favourites and settings are stored locally on the device and removed when the app is deleted.
User-generated content: none.
Regional differences: none, the app works the same everywhere; content is in English.
Regulated industry / third-party material: not applicable, all questions are written by the developer.
In-App Purchase: one optional non-consumable product, "Alle bunker" (snakkespil_alle), which unlocks 21 more decks. The app is free to use: 13 decks, all game modes, reminders and all languages need no purchase. No subscription, no ads, no account. To test: tap a deck with a lock icon (e.g. "Intimitet") or More > "Lås alle bunker op"; "Gendan køb" restores. Existing users keep all decks. Full note: docs/iap.md.
```

**Snakkespil 18+:**

```
Snakkespil 18+ is a free Danish conversation card game for adult couples (18+). It is the adult companion to the Danish app Snakkespil (same developer), which is intended for ages 13+ and has no adult content. Couples take turns drawing cards: daring questions about attraction, intimacy and their relationship, plus small playful couple tasks such as a kiss or a compliment. Decks: Udfordringer (couple tasks), Kun for voksne, Intimitet, Parforhold, Kend din partner and Første date. Target audience: Danish-speaking adult couples. The content is flirtatious and personal but never explicit: no descriptions of sexual acts or bodies, no nudity, no instructions (guideline 1.1.4). The age rating questionnaire is answered accordingly (frequent/intense mature or suggestive themes, infrequent/mild sexual content).

Age gate: on first launch the app asks the user to confirm they are 18 or older before any card is shown.

How to use: no account, no login, no setup. Pick a deck, tap the card to flip it, tap "Næste kort" for the next. The heart icon saves a favourite on the device. Mere tab: settings, about and privacy policy. The share button opens the native share sheet. Haptic feedback on card flips.

Offline: all cards are bundled in the app and work without a network connection.

iPad: the app supports iPad in all orientations with the same features as on iPhone.

External services: cookieless, anonymous usage statistics (which decks are played) via self-hosted Umami (stats.mahoje.dk). No personal data, no advertising IDs, no tracking; Umami derives a short-lived anonymous visit ID that cannot be traced to a person. The optional report button on a card (flag icon, labelled "Rapportér") sends the card id, a reason and an optional comment to the developer's own server (snakkespil.dk/api), protected against spam by Cloudflare Turnstile; no names, emails or device identifiers are sent. No login provider, payment processor, advertising SDK or AI service is used.

Accounts: none. There is no account creation, so account deletion does not apply. Favourites and settings are stored locally on the device and removed when the app is deleted.
User-generated content: none.
Regional differences: none; content is in Danish.
Regulated industry / third-party material: not applicable, all cards are written by the developer.
In-App Purchase: none. No subscriptions, no ads, no paid content.
```
