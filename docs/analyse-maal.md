# Analysemål (events)

Alle events, der sendes til Umami (stats.mahoje.dk) med `track(...)` fra `src/utils/track.ts`. Alle får desuden propen `platform` (`ios`, `android` eller `web`). Umami viser et event, så snart det er sendt, så intet skal oprettes på forhånd.

Navne og props må ikke ændres: den importerede historik og eventkontrakten bruger dem. Testen `src/__tests__/analyseMaal.test.ts` fejler, hvis et event i koden ikke står her, så tilføj en linje, når der kommer et nyt.

## Spil og kort

| Event | Hvornår | Props |
|-------|---------|-------|
| `Spil startet` | Et spil begynder, i alle spilformer | `kategori`, `tilstand`, `spillere` (varierer pr. spilform) |
| `Spil gennemført` | En bunke eller spilform er spillet færdig | `kategori`, `dybde`, `tilstand` (varierer) |
| `Kort vendt` | Et kort vendes | `kort`, `kategori` |
| `Kort trukket` | Et nyt kort trækkes på forsiden | `kilde` |
| `Spørg videre` | Et opfølgende spørgsmål vises | `kategori` |
| `Peg nedtælling` | Nedtællingen på et pegekort startes | `kort` |
| `Favorit gemt` | Et kort gemmes som favorit under spil | `kategori`, `dybde` |
| `Generator` | Generatoren trækker spørgsmål | `gruppe`, `dybde`, `familie` |
| `Nytårsquiz startet` | Et spor i nytårsquizzen begynder | `spor` |
| `Nytårsquiz gennemført` | Quizzen er spillet færdig | `spor`, `spillere` |
| `Nytårsquiz print åbnet` | Printknappen på quizzens printside | ingen |

## Deling, rapporter og indstillinger

| Event | Hvornår | Props |
|-------|---------|-------|
| `Del` | Et kort deles som tekst og link | `måde` |
| `Del-billede` | Et kort deles eller hentes som billede (kun hjemmesiderne) | `bunke` |
| `Kort rapporteret` | En rapport er sendt | `aarsag` |
| `Påmindelse slået til` | Påmindelsen slås til i appen | `time`, `rytme` |
| `Sprog skiftet` | Sproget skiftes i appen | `sprog` |
| `404-set` | 404-siden vises på snakkespil.dk | `sti` (uden søgestreng) |

## Fra hjemmesiden til appen

| Event | Hvornår | Props |
|-------|---------|-------|
| `app_banner_vist` | Appbanneret vises | `placering` |
| `app_skub_vist` | Boksen efter 10 kort vises | ingen |
| `app_installation_vist` | Tilbuddet om at gemme hjemmesiden på hjemmeskærmen (efter 3 kort) kommer til syne på skærmen (kun Android) | ingen |
| `app_installation_klik` | Knappen Gem trykkes | ingen |
| `app_installation_afvist` | Tilbuddet lukkes, eller browserens egen dialog afvises | `kilde` (`kort`, `browser`) |
| `app_butik_klik` | Klik på et butikslink | `butik`, `placering` |

## Køb i appen

Navnene står i `src/purchases/events.ts`. De må aldrig indeholde pris eller omsætning. Detaljer i `docs/iap.md`.

| Event | Hvornår |
|-------|---------|
| `laast_bunke_aabnet` | En låst bunke åbnes |
| `proevekort_vendt` | Et af de tre prøvekort vendes |
| `koebsskaerm_vist` | Købsskærmen vises |
| `koeb_klik` | Købsknappen trykkes |
| `koeb_gennemfoert` | Butikken bekræfter købet |
| `koeb_afbrudt` | Købet blev ikke til noget |
| `koeb_gendan` | Gendan køb er afsluttet |
| `anmeldelse_spurgt` | Anmeldelsesarket er bedt om |

Arbejdspladspakken er slukket (`WORK_PACK_LIVE` i `src/purchases/products.ts`), så disse events sendes ikke endnu:

| Event | Hvornår |
|-------|---------|
| `arbejdsplads_vist` | Skærmen med pakken vises til en, der kan købe den |
| `arbejdsplads_koeb_klik` | Købsknappen trykkes |
| `arbejdsplads_koeb_gennemfoert` | Butikken bekræfter købet |
| `arbejdsplads_koeb_afbrudt` | Købet blev ikke til noget |
| `arbejdsplads_koeb_gendan` | Gendan køb er afsluttet |

`src/config/headScripts.ts` sender desuden `Outbound Link: Click`, `File Download` og `Form: Submission` på snakkespil.dk og i de danske apps. De to første har kun adressens domæne, sti, `utm_*` og `ref` med (og for links til butikkerne `id`, `referrer` og `ct`, så placeringerne kan skelnes), aldrig resten af det efter `?` og intet efter `#`. Koder fra invitationslinks (`sv_…`) fjernes i alle felter.
