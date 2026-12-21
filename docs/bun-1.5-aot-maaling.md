# Bun 1.5 og AOT: måling og beslutning

Dato: 2026-12-21. Bun 1.5.0 udkom 2026-12-18.

## Beslutning

Bun er opgraderet til 1.5.0 (JIT). **AOT er ikke aktuelt, fordi repoet ikke har nogen backend-proces under Bun.** Der er derfor ikke målt noget; at opfinde en proces til formålet ville give tal uden værdi.

**Exit-plan:** sæt `packageManager`, `bun-version` i `.forgejo/workflows/*.yml` og `oven/bun:`-linjen i `Dockerfile` tilbage til 1.4.4 (digest fra git-historikken), og kør `bun install --lockfile-only`.

## Hvad der kører hvor

| Del | Runtime | Bun bruges til |
|---|---|---|
| Websites (`Dockerfile`: Next static export, nginx) | nginx | `bun install` og `bun run build` i build-stadiet; Next kører på Node 24 |
| Apps (Capacitor, `scripts/build-app.sh`) | WebView | kun installation og scripts i CI |
| `worker/` (API til flagmails og statistik) | Cloudflare Workers (workerd), deployes med wrangler | intet |
| Compose-filer, `CMD`/`ENTRYPOINT` med Bun | findes ikke | |

Søgt efter `#!/usr/bin/env bun`, `Bun.serve` og `bun:`-imports i `scripts/`, `src/` og `worker/`: ingen fund. Frontend-builds må ifølge opgaven ikke skifte til AOT.

Skulle der senere komme en Bun-backend, gælder grænserne fra opgaven: AOT kun hvis mindst 15 % bedre på RAM eller opstart, p95 højst 10 % dårligere, og tests samt røgtest mod binæren er grønne. Målingen skal da laves for 1.4 JIT, 1.5 JIT og 1.5 AOT (opstart til første 200, median af 10; RSS i hvile og under 30 s med 20 forbindelser; req/s og p95 efter opvarmning; image-størrelse).

## Opgradering til 1.5.0

Pins: `oven/bun:1.5.0-alpine@sha256:7e147893b5d516a55e86dddb9e2613c9ff255533f43d88ae870f5fc86e897645` (indeksdigest, flere platforme). `setup-bun` er uændret (v2.2.0) med `bun-version: "1.5.0"`.

Kørt med Bun 1.5.0 (linux-x64) på web-7:

| Kommando | Resultat |
|---|---|
| `bun install --frozen-lockfile` | ingen ændringer; `bun.lock` uændret |
| `bun run typecheck` | exit 0 |
| `bun run lint` | exit 0 (0 fejl, 11 advarsler) |
| `bun run test:run` | 66 filer, 549 tests grønne |
| `bun run build` | exit 0 |
| `docker build .` og `nginx -t` i imaget | ok |

Intet knækkede, så ingen kodeændringer var nødvendige. Breaking changes i 1.5 (produktionstilstand for `Bun.serve`/`bun build`, async assertions i `bun test`, `req.socket`) rammer ikke repoet: testene kører på vitest, ikke `bun test`.

Ikke verificeret: CI på Forgejo-runneren og iOS/Android-workflowene (kører først ved PR/merge). 1.5.0 er 3 døgn gammel, lige på grænsen til agentreglens stopsignal.
