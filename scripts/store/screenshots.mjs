#!/usr/bin/env node
// Store screenshots for the Snakkespil app: 6 per language and device, in the sizes of the stores, each with a short
// headline in the language. It drives the exported app (scripts/build-app.sh -> out/) in Playwright with ?platform=ios|android.
// Run on agent-worker (never on the PC):
//   bash scripts/build-app.sh
//   PW_DIR=$HOME/dev/pwtools node scripts/store/screenshots.mjs [--out out] [--dest store/screenshots] [--langs da,en] [--devices iphone,ipad,android]
// PW_DIR is a folder with node_modules/playwright (this repo does not depend on Playwright). Browser: see ~/dev/pw-chrome.sh.
// Output: <dest>/<lang>/<device>/<n>-<shot>.png, flattened (no alpha) and under 1 MB. The PNGs are not committed
// (store/screenshots/.gitignore); the texts of the headlines are: store/screenshots/headlines.json.
// The first shot is the New Year deck, so build from a tree that has the deck (indhold/nytaar-36).
import { execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const ROOT = resolve(new URL("../../", import.meta.url).pathname);
const OUT = resolve(arg("out", join(ROOT, "out")));
const DEST = resolve(arg("dest", join(ROOT, "store/screenshots")));
const PW_DIR = process.env.PW_DIR ?? `${process.env.HOME}/dev/pwtools`;
const { chromium } = createRequire(`${PW_DIR}/`)("playwright");

const LANGS = JSON.parse(readFileSync(join(ROOT, "store/screenshots/headlines.json"), "utf8"));
const lang_arg = arg("langs", Object.keys(LANGS).join(",")).split(",");

// Sizes of the stores: iPhone 6.9" 1320x2868, iPad 13" 2064x2752, Google Play phone 1080x1920
const DEVICES = {
  iphone: { platform: "ios", w: 440, h: 956, scale: 3, mobile: true },
  ipad: { platform: "ios", w: 1032, h: 1376, scale: 2, mobile: true },
  android: { platform: "android", w: 360, h: 640, scale: 3, mobile: true },
};
const devices = arg("devices", Object.keys(DEVICES).join(",")).split(",");

// The six screens, in order. Danish has its own route tree; every other language the shared one (English slugs).
const SHOTS = [
  { key: "nytaar", flip: true, bg: ["#1f2f6b", "#0e1a45"], da: "/spil/nytaar/", intl: "/play/new-years-eve-questions/" },
  { key: "36-spoergsmaal", flip: true, bg: ["#a8236f", "#5e0f3e"], da: "/spil/36-spoergsmaal/", intl: "/play/36-questions-to-fall-in-love/" },
  { key: "bunker", bg: ["#2f6f5e", "#173a30"], da: "/", intl: "/" },
  { key: "dagens", bg: ["#c8553d", "#7a2a1b"], da: "/dagens-spoergsmaal/", intl: "/daily-question/" },
  { key: "lege", bg: ["#3b5ba9", "#1c2f63"], da: "/lege/", intl: "/games/" },
  { key: "sprog", bg: ["#6a4c93", "#352350"], da: "/mere/", intl: "/more/" },
];

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain", ".woff2": "font/woff2", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };

// Serves out/ like Capacitor does: a folder gives its index.html, a path without an extension gives out/index.html
function serve() {
  const server = createServer((req, res) => {
    const p = decodeURIComponent((req.url ?? "/").split("?")[0]);
    let f = join(OUT, p);
    if (!f.startsWith(OUT)) return void res.writeHead(403).end();
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
    if (!existsSync(f) && !extname(p)) f = join(OUT, "index.html");
    if (!existsSync(f)) return void res.writeHead(404).end("not found");
    res.writeHead(200, { "content-type": TYPES[extname(f)] ?? "application/octet-stream" });
    createReadStream(f).pipe(res);
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// The poster: a coloured background, the headline on top, the app screen below it, cut off at the bottom
function poster({ w, h }, headline, shotB64, bg) {
  const tablet = w > 700;
  const imgW = tablet ? 0.72 : 0.8;
  const top = tablet ? 0.2 : 0.235;
  const fs = tablet ? w * 0.052 : w * 0.092;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
    html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}
    body{background:linear-gradient(165deg,${bg[0]},${bg[1]});font-family:"Helvetica Neue",Arial,"Noto Sans","DejaVu Sans",sans-serif;position:relative}
    h1{position:absolute;left:${w * 0.07}px;right:${w * 0.07}px;top:${h * 0.045}px;margin:0;color:#fff;font-size:${fs}px;line-height:1.12;font-weight:800;text-align:center;text-wrap:balance}
    .shot{position:absolute;left:${(w * (1 - imgW)) / 2}px;top:${h * top}px;width:${w * imgW}px;border-radius:${w * 0.05}px ${w * 0.05}px 0 0;box-shadow:0 0 0 ${w * 0.006}px rgba(255,255,255,.28),0 ${h * 0.012}px ${h * 0.05}px rgba(0,0,0,.45)}
  </style></head><body><h1>${esc(headline)}</h1><img class="shot" src="data:image/png;base64,${shotB64}"></body></html>`;
}

// Flatten (no alpha: App Store Connect refuses transparency), strip metadata and keep it under 1 MB
function finish(file) {
  if (!existsSync("/usr/bin/convert") && !process.env.CONVERT) {
    if (statSync(file).size > 1_000_000) throw new Error(`${file} is over 1 MB and ImageMagick (convert) is missing`);
    return;
  }
  const convert = process.env.CONVERT ?? "/usr/bin/convert";
  const tmp = `${file}.tmp.png`;
  execFileSync(convert, [file, "-background", "white", "-alpha", "remove", "-alpha", "off", "-strip", `PNG24:${tmp}`]);
  execFileSync("mv", [tmp, file]);
  for (const colors of [256, 128, 64]) {
    if (statSync(file).size <= 1_000_000) return;
    execFileSync(convert, [file, "-dither", "None", "-colors", String(colors), "-strip", `PNG8:${tmp}`]);
    execFileSync("mv", [tmp, file]);
  }
  if (statSync(file).size > 1_000_000) throw new Error(`${file} is still over 1 MB`);
}

const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const made = [];
try {
  for (const lang of lang_arg) {
    const heads = LANGS[lang];
    if (!heads || heads.length !== SHOTS.length) throw new Error(`store/screenshots/headlines.json: ${lang} needs ${SHOTS.length} headlines`);
    for (const dev of devices) {
      const d = DEVICES[dev];
      if (!d) throw new Error(`unknown device ${dev}`);
      const dir = join(DEST, lang, dev);
      mkdirSync(dir, { recursive: true });
      // Fresh storage per language and device: no favourites, no streak, no remembered language
      const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: d.scale, hasTouch: d.mobile, isMobile: d.mobile, locale: lang === "nb" ? "nb-NO" : lang, timezoneId: "Europe/Copenhagen" });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const poster_page = await ctx.newPage();
      for (const [i, shot] of SHOTS.entries()) {
        const route = lang === "da" ? shot.da : shot.intl;
        const url = `${base}/${lang}${route}?platform=${d.platform}`;
        await page.goto(url, { waitUntil: "networkidle" });
        await page.waitForSelector("main, [data-shell]", { timeout: 15000 });
        await page.waitForTimeout(1800);
        if (shot.flip) {
          await page.mouse.click(d.w / 2, d.h * 0.47);
          await page.waitForTimeout(2000);
        }
        const raw = await page.screenshot({ type: "png" });
        await poster_page.setViewportSize({ width: d.w, height: d.h });
        await poster_page.setContent(poster(d, heads[i], raw.toString("base64"), shot.bg), { waitUntil: "load" });
        await poster_page.waitForTimeout(150);
        const file = join(dir, `${i + 1}-${shot.key}.png`);
        writeFileSync(file, await poster_page.screenshot({ type: "png" }));
        finish(file);
        made.push(file);
      }
      if (errors.length) console.warn(`${lang}/${dev}: page errors: ${[...new Set(errors)].join(" | ")}`);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`${made.length} screenshots in ${DEST}`);
for (const f of made.slice(0, 3)) console.log(f);
