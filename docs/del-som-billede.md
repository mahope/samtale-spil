# Test af »Del som billede« på telefoner (#103)

Kravet i #103 er, at delingen virker i Chrome på Android og Safari på iPhone. Delearket hører til telefonen, så det kan ikke dækkes af enhedstestene.

| Browser | Status | Hvordan |
|---|---|---|
| Chrome på Android | Bestået 22/12-2026 | Emulator med Android 16 og Chrome 133, 393 px bred, commit `ef0ea27` |
| Safari på iPhone | **Ikke prøvet** | Kræver en iPhone eller simulatoren på en Mac |

#103 må først lukkes, når rækken for Safari er udfyldt.

## Hvad der blev prøvet på Android

Websitets build blev serveret lokalt, og siden `/spil/venner/?question=ven-4` blev åbnet i emulatoren med rigtige tryk på skærmen.

- »Del som billede« åbner Androids deleark med kortet som billede (`snakkespil-venner.png`, `image/png`).
- Tilbage-knappen lukker delearket, og dialogen bliver stående, så man kan prøve igen.
- Vælges Beskeder, åbner den på valg af modtager, `navigator.share` melder fuldført, og dialogen lukker. Der blev ikke sendt en besked.
- Over almindelig http, hvor browseren ikke kan dele, hedder knappen »Hent som billede«, og filen lander i Overførsler som PNG på 1080x1350.

En fysisk Android-telefon er ikke prøvet, og det er eventet `Del-billede` heller ikke på Android, kun i enhedstesten.

## Sådan prøves Safari på iPhone

Siden skal åbnes over https. Over http findes `navigator.share` ikke, og så ser man kun download. Brug derfor en preview med https, eller `localhost` i simulatoren på den Mac, der serverer buildet.

1. Åbn `/spil/venner/?question=ven-4`, og tryk på del-knappen på kortet. Dialogen viser kortet med den rigtige skrift og hele teksten.
2. Tryk »Del som billede«. iPhones deleark åbner med et billede, ikke et link.
3. Luk delearket. Dialogen står der stadig, og der er ikke hentet en fil.
4. Tryk igen, og vælg »Arkivér billede« eller Beskeder. Billedet kommer med, og dialogen lukker.
5. Åbn samme side over http, og tryk »Hent som billede«. Safari henter PNG-filen.

Skriv iOS-version, dato og resultat i tabellen.
