# Test af »Del som billede« på telefoner (#103)

Kravet i #103 er, at delingen virker i Chrome på Android og Safari på iPhone. Delearket hører til telefonen, så det kan ikke dækkes af enhedstestene.

| Browser | Status | Hvordan |
|---|---|---|
| Chrome på Android | Bestået 22/12-2026 | Emulator med Android 16 og Chrome 133, 393 px bred, commit `ef0ea27` |
| Safari på iPhone | Bestået 22/12-2026 | Simulator med iPhone 17 og iOS 27.2, commit `e6977bb`, kørt af `.forgejo/workflows/safari.yml` |

## Hvad der blev prøvet på Android

Websitets build blev serveret lokalt, og siden `/spil/venner/?question=ven-4` blev åbnet i emulatoren med rigtige tryk på skærmen.

- »Del som billede« åbner Androids deleark med kortet som billede (`snakkespil-venner.png`, `image/png`).
- Tilbage-knappen lukker delearket, og dialogen bliver stående, så man kan prøve igen.
- Vælges Beskeder, åbner den på valg af modtager, `navigator.share` melder fuldført, og dialogen lukker. Der blev ikke sendt en besked.
- Over almindelig http, hvor browseren ikke kan dele, hedder knappen »Hent som billede«, og filen lander i Overførsler som PNG på 1080x1350.

En fysisk Android-telefon er ikke prøvet, og det er eventet `Del-billede` heller ikke på Android, kun i enhedstesten.

## Hvad der blev prøvet i Safari

Testen `scripts/safari/ShareTests.swift` trykker på skærmen i den rigtige Safari og i iPhones rigtige deleark. `scripts/safari/run.sh` serverer websitets build, opretter en simulator til formålet, kontrollerer de gemte filer og sletter simulatoren igen.

- »Del som billede« åbner delearket med `snakkespil-venner` som PNG-billede.
- Lukkes delearket, bliver dialogen stående, og man kan prøve igen.
- »Gem billede« lægger kortet i Fotos i 1080x1350, og dialogen lukker.
- Over almindelig http hedder knappen »Hent som billede«. Safari spørger først, og filen lander i Overførsler i 1080x1350.

En fysisk iPhone er ikke prøvet, og det er eventet `Del-billede` heller ikke i Safari, kun i enhedstesten.

## Kør Safari-testen igen

Workflowet kører på Mac-runneren, når en PR ændrer delingen eller testen, og kan startes manuelt. På en Mac med Xcode:

```bash
bun run build && bash scripts/safari/run.sh /tmp/safari
```

Skærmbillederne lægges i mappen. Safaris egne tekster følger Mac'ens sprog, og testen kender dansk og engelsk.
