/**
 * Runs "Svar hver for sig" for tests: the page and its API on one address, everything in memory, made-up
 * people only. Not for the public: the lock is new and nobody else has gone through it yet, and there is no limit on how often somebody may ask.
 *
 *   SVAR_BUILD=1 bash scripts/build-in-tree.sh svar out-svar
 *   bun scripts/svar/demo-server.ts            # http://localhost:3222 (PORT, ORIGIN, OUT, HOST, SVAR_PASSWORD)
 *
 * On any other address than this machine it needs SVAR_PASSWORD, and asks for it before it shows anything.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, normalize } from "node:path";
import { API, createHandler } from "../../src/svar/server/handler.ts";
import { createGate } from "../../src/svar/server/gate.ts";
import { SvarService } from "../../src/svar/server/service.ts";
import { DEMO_QUESTIONS } from "../../src/svar/server/questions.ts";
import { MemoryStore } from "../../src/svar/vault.ts";

declare const Bun: {
  serve(options: { port: number; hostname: string; fetch(request: Request): Promise<Response> | Response }): { port: number };
  file(path: string): Blob & { exists(): Promise<boolean> };
};

const port = Number(process.env.PORT || 3222);
const origin = process.env.ORIGIN || `http://localhost:${port}`;
const out = process.env.OUT || "out-svar";
const hostname = process.env.HOST || "127.0.0.1";
const password = process.env.SVAR_PASSWORD;
if (!password && hostname !== "127.0.0.1") throw new Error("SVAR_PASSWORD is missing: the test version is never open to the net");
const gate = password ? createGate(password) : null;

// "kill -USR2 <pid>" makes it tomorrow, so the next day's question can be tried
let days = 0;
process.on("SIGUSR2", () => console.log("days ahead", ++days));
const service = new SvarService({ store: new MemoryStore(), questions: DEMO_QUESTIONS, now: () => Date.now() + days * 86_400_000 });
// What is over is deleted also when nobody asks
setInterval(() => void service.sweep(), 60_000);
const handle = createHandler(service, { origin, log: ({ call, status }) => console.log(call, status) });

// Only the inline scripts Next wrote into this very build may run
const page = readFileSync(join(out, "index.html"), "utf8");
const hashes = [...page.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`);
const HEADERS = {
  "content-security-policy": `default-src 'none'; script-src 'self' ${hashes.join(" ")}; connect-src 'self'; img-src 'self' data:; media-src blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
  // Camera and microphone here and nowhere else on snakkespil.dk
  "permissions-policy": "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex",
  "cross-origin-opener-policy": "same-origin",
  ...(origin.startsWith("https:") && { "strict-transport-security": "max-age=31536000" }),
};

const server = Bun.serve({
  port,
  hostname,
  async fetch(request) {
    const closed = await gate?.(request);
    if (closed) return closed;
    const path = decodeURIComponent(new URL(request.url).pathname);
    if (path.startsWith(API)) return handle(request);
    const file = Bun.file(join(out, normalize(path === "/" ? "/index.html" : path)));
    if (!(await file.exists())) return new Response(null, { status: 404, headers: HEADERS });
    return new Response(file, { headers: { ...HEADERS, "cache-control": path.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "no-cache" } });
  },
});
console.log(`Svar hver for sig (prøve) on port ${server.port}`);
