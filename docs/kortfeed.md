# Kortfeed til Snakkespil

En app med feedet indbygget kan hente nye bunker fra snakkespil.dk uden en ny butiksversion. Hjemmesiderne er stadig gratis. Ældre apps uden feedkode beholder deres indbyggede kort.

## Sådan udgiver du nye kort

1. Start på en opdateret gren fra `master`. Ret de danske kort i `src/data/` og oversættelserne i `src/locales/<sprog>/decks/`. Bevar alle eksisterende kort-id'er og deres bunke. Giv hvert nyt kort et helt nyt id, ens på alle sprog. Brug aldrig et gammelt id til et andet spørgsmål. Favoritter og fremskridt følger id'et.
2. Registrér en ny bunke i `categories.ts`, en eksisterende gruppe i `deckGroups.ts` og præcis én af listerne i `src/purchases/entitlements.ts`. Vælg `gratis` eller `alle` (engangskøbet). Tilføj bunken til hvert sprogs indeks og mærker samt websitets sædvanlige sider og links. Brug en eksisterende farve i `src/data/decks.ts` og angiv dens nøgle i `feedColors`, fx `skovtur: "familie"`. Appen på telefonen skal allerede kende nøglen. Undgå de reserverede ruter `ny` og `new`. Efterskolen er den historiske danske undtagelse. Nye bunker skal findes på alle app-sprog.
3. Kør `bun run feed` i roden. Det skriver `public/content/v1/manifest.json`, `decks/<sprog>/<id>.<sha256>.json` under samme mappe og appens `src/feed/release.json`. Nye bunker får dagens UTC-dato og et lokaliseret »Ny« i 14 dage. Første grundpakke har ingen mærker. Ændringer hæver `contentVersion` og fjerner den gamle `manifest.json.sig`. En gentagelse uden ændringer bevarer version og signatur. Medtag også slettede filer i dit commit.
4. Kør `bun run feed check`, `bun run typecheck`, `bun run lint` og `bun run test:run`. Gennemgå især tekst, id'er, adgang, oversættelser og den genererede diff. Push grenen og opret en PR. CI afviser et usigneret feed.
5. Gennemgå først grenens workflow og signeringskode. Vælg **Actions**, **content-feed-sign**, **Run workflow** i Forgejo på den betroede gren. Jobbet kontrollerer kilderne, signerer de præcise manifestbytes, verificerer med appens offentlige nøgle og pusher kun signaturen til samme gren. Hent det nye commit. Kør `bun run feed signed` og `bun run feed newer-than origin/master` efter `git fetch origin master`. Start CI igen på den signerede revision, hvis robottens push ikke udløste en kørsel.
6. Kontrollér lige før merge, at master stadig er den testede base. Hvis en anden udgivelse kom først, opdatér grenen, tag masters genererede filer ved konflikter, kør generatoren igen og signér igen. CI afviser et fald i version, ændret indhold uden højere version og bortfald af tidligere id'er. Udgiv kun én indholdsændring ad gangen, indtil grenbeskyttelsen kræver en ajourført gren og grøn CI.
7. Efter review og grøn CI kan hovedsessionen flette til master og følge webudrulningen. Kontrollér `https://snakkespil.dk/content/v1/manifest.json`, søsterfilen `manifest.json.sig` og en fil fra hvert ændret sprog mod de signerede filer i Git. Prøv en app fra før indholdsændringen ved næste start efter kontrolintervallet. Bekræft både gratis adgang, købsadgang og offlinebrug.

En rettelse af allerede udgivet indhold er en ny udgivelse med højere version. En tilbagerulning til et ældre manifest bliver ignoreret.

## Afgrænsning og drift

Kun korttekster, nye kort og bunker med de eksisterende korttyper, navne, beskrivelser, farver fra den indbyggede palet, adgang og nyhedsdato kan udgives ad denne vej. Nye skærme, spiltyper og farver kræver en app-version. Feedet indeholder ingen programkode, HTML eller vilkårlige downloadadresser. 18+ er udenfor.

Kun `APP_BUILD=1` med `isNative()` starter hentningen. Appen kontrollerer højst hver sjette time pr. sprog, også efter fejl. Ed25519 kontrolleres med `@noble/ed25519`, SHA-256 bruges til indhold og filer. Manifestets `contentHash` dækker JSON for `locales`. Appen sammenligner med sine indbyggede hashværdier og sidste verificerede udgivelse. Den henter kun ændrede filer på det valgte sprog. Den gemmer det signerede manifest og ændrede filer samlet i localStorage og kontrollerer dem igen ved indlæsning. Ved fejl fortsætter den med den seneste gyldige lokale pakke eller de indbyggede kort. Ingen fejlmeddelelse vises.

Feedkort følger bunkens regel. For de bunker, appen har med, afgør `src/purchases/entitlements.ts` alene, om de er gratis: feedet kan hverken åbne en betalt bunke eller låse en gratis. Feedets `access` gælder kun bunker, som feedet tilføjer. En låst feedbunke har de samme tre prøvekort og den samme købsskærm som resten, og 2.1.x-brugere har alt.

Appens klientruter er `/spil/ny/?id=…` og `/play/new/?id=…` under sprogets basePath. De bruger de samme spillere som de statiske sider. Køb og tidligere brugeres adgang afgøres i `src/purchases/`. Nginx tillader læsning fra Capacitor og sender manifest og signatur med 60 sekunders cache.

Spillet venter på den lokale kontrol af adgang, mens netopdateringen kan fortsætte under spillet. Nyhedsdatoen følger manifestet, også når bunkefilen er uændret. Alle sprog husker besvarede kort, indtil du nulstiller bunken eller starter en ny runde. Dagens spørgsmål og påmindelser bruger de opdaterede lette og mellemste kort fra de udvalgte bunker. Kun den danske webeksport indeholder `content/v1`.

## Signeringsnøgle

Ed25519-nøglen blev oprettet 21/12-2026. Den private PKCS#8 PEM findes kun i Forgejo-secret `SNAKKESPIL_FEED_SIGNING_KEY` og Bitwarden-posten »snakkespil: kortfeed-signeringsnøgle«. Den må aldrig komme i repoet, lokale filer, kommandolinjer eller logs. Appens offentlige nøgle i `src/feed/schema.ts` er `NPK2Rm1v8j/A57tbYXLtyGPrb3uwKdfknad7Ugo3klw=` (32 rå byte i base64).

Ved planlagt rotation opretter nøgleansvarlig et nyt par og gemmer først den nye private nøgle i Bitwarden. Udgiv en app, der accepterer begge offentlige nøgler, før Forgejo-secret skiftes. Signér derpå en højere indholdsversion med den nye nøgle og bekræft den i appen. Fjern den gamle offentlige nøgle i en efterfølgende app-version. Apps med kun den gamle nøgle får ikke flere opdateringer. Ved mistanke om kompromittering skal signering standses, og en app med den gamle nøgle fjernet skal udgives hurtigst muligt.
