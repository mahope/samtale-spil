/**
 * Walks through "Svar hver for sig" in Chrome with a made-up camera: Liva invites, Emil answers, both open.
 * Saves screenshots, and fails when something
 * private shows up in an address, a header or the console, or when an answer or a key is sent in the open.
 *
 *   node scripts/svar/walk.mjs <folder for screenshots>      (BASE, CHROME, PLAYWRIGHT, SERVER_PID)
 */
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT || ".", "x.js"))("playwright-core");
const base = process.env.BASE || "http://localhost:3222";
const folder = process.argv[2] || "svar-screens";
mkdirSync(folder, { recursive: true });

const EMIL_TEXT = "Naboens trompet hver aften klokken syv. Jeg savner den, når den er væk 🎺";
const seen = [];
/** What the server was sent */
const bodies = [];
const codes = [EMIL_TEXT.slice(0, 20), "AGE-SECRET-KEY", "age1pq1"];
const errors = [];
const secrets = new Set(["sv_", "Liva", "Emil", "trompet"]);

const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
});

async function person(name, viewport, { camera = true, mobile = true, aac = true } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, locale: "da-DK", reducedMotion: "reduce" });
  if (!camera) await context.addInitScript(() => (navigator.mediaDevices.getUserMedia = async () => Promise.reject(new DOMException("no", "NotAllowedError"))));
  // Chrome on Linux has no AAC encoder. This person's Chrome says that it has one and records Opus instead, so the
  // rest of the way can be walked here; real AAC is recorded on Android, Windows, Mac and iPhone
  if (aac) {
    await context.addInitScript(() => {
      const Real = window.MediaRecorder;
      const real = (type) => type?.replace("mp4a.40.2", "opus");
      window.MediaRecorder = class extends Real {
        constructor(stream, options) {
          super(stream, { ...options, mimeType: real(options.mimeType) });
        }
        get mimeType() {
          return super.mimeType.replace("opus", "mp4a.40.2");
        }
        static isTypeSupported = (type) => Real.isTypeSupported(real(type));
      };
    });
  }
  const page = await context.newPage();
  page.on("request", (r) => seen.push(`${r.method()} ${r.url()} ${r.headers().referer ?? ""}`));
  page.on("request", (r) => bodies.push(r.postDataBuffer()?.toString("utf8") ?? ""));
  page.on("console", (m) => {
    seen.push(`console ${m.text()}`);
    if (m.type() === "error") errors.push(`${name}: ${m.text()}`);
  });
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  return {
    page,
    press: (text) => page.getByRole("button", { name: text, exact: true }).click(),
    see: (text) => page.getByText(text).first().waitFor({ timeout: 15_000 }),
    shot: async (file) => {
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (wide > 0) errors.push(`${file}: the page is ${wide} px too wide`);
      await page.screenshot({ path: join(folder, `${file}.png`), fullPage: true });
    },
    about: async (button) => {
      await page.getByLabel("Hvad skal den anden kalde dig?").fill(name);
      await page.getByLabel("18 år eller over").check();
      await page.getByRole("checkbox").check();
      await page.getByRole("button", { name: button }).click();
    },
  };
}

const check = (ok, what) => ok || errors.push(what);

const liva = await person("Liva", { width: 390, height: 844 });
await liva.page.goto(base);
await liva.see("Svar på det samme");
await liva.shot("01-start");
await liva.about("Vis dagens spørgsmål");
await liva.see("Du svarer først");
await liva.shot("02-table-empty");
const formats = await liva.page.evaluate(() =>
  ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,opus", "video/mp4;codecs=avc1.42E01E,opus", "audio/mp4;codecs=mp4a.40.2", "audio/mp4;codecs=opus"].map((t) => `${t} ${MediaRecorder.isTypeSupported(t)}`)
);
console.log(formats.join("\n"));

await liva.press("Svar med video");
await liva.see("Du ser det igennem, før du sender.");
await liva.page.waitForTimeout(800);
await liva.shot("03-camera-ready");
await liva.press("Optag");
await liva.page.waitForTimeout(4500);
await liva.shot("04-recording");
await liva.press("Stop");
await liva.see("Man kan altid filme en skærm");
await liva.page.waitForTimeout(500);
await liva.shot("05-review");
const played = await liva.page.locator("video").evaluate(async (v) => {
  await v.play();
  await new Promise((done) => setTimeout(done, 700));
  return { width: v.videoWidth, height: v.videoHeight, at: v.currentTime };
});
console.log("playback", JSON.stringify(played));
check(played.width > 0 && played.at > 0, "the recording cannot be played");
await liva.press("Send svaret");
await liva.see("Send et link til én person");
await liva.press("Lav linket");
const link = await liva.page.getByLabel("Link til den anden").inputValue();
secrets.add(new URL(link).hash.slice(1));
codes.push(new URL(link).hash.slice(49));
await liva.shot("06-invite");

const emil = await person("Emil", { width: 360, height: 740 }, { camera: false });
await emil.page.goto(link);
await emil.see("Liva har svaret på et spørgsmål til jer to");
await emil.shot("07-invited");
await emil.press("Se spørgsmålet");
await emil.about("Vælg, hvordan du svarer");
await emil.see("Hvordan vil du svare Liva?");
await emil.shot("08-guest-table");
await emil.press("Svar med video");
await emil.see("Kameraet er slået fra");
await emil.shot("09-denied");
check(emil.page.url() === link, "the link has to stay in the address until the answer is in");
await emil.press("Skriv dit svar");
await emil.page.getByLabel("Dit svar").fill("Kort");
await emil.press("Send til Liva");
await emil.see("Skriv mindst 20 tegn");
await emil.shot("10-text-too-short");
await emil.page.getByLabel("Dit svar").fill(EMIL_TEXT);
await emil.press("Send til Liva");
await emil.see("Dit svar er sendt");
await emil.see("Tallene kommer her, når Liva har åbnet siden");
await emil.shot("11-waiting");
check(!emil.page.url().includes("#"), "the link is still in the address after the answer");
const early = await emil.page.evaluate(async () => {
  const call = (name, body) => fetch(`/api/svar/${name}`, { method: "POST", body: JSON.stringify(body) });
  const state = await (await call("state", {})).json();
  return (await call("answer", { round: state.rounds[0].id, whose: "theirs" })).status;
});
check(early === 403, `the server gave the locked answer away: ${early}`);

await liva.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
await liva.see("Er det Emil, du sendte linket til?");
const numbers = (who) => who.page.locator(".svar-ord").first().textContent();
const lookAgain = (who) => who.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
await liva.see("Læs tallene op for hinanden");
await liva.shot("12-is-it-emil");
await lookAgain(emil);
await emil.see("Læs tallene op for hinanden");
await emil.shot("12b-is-it-liva");
const [livas, emils] = [await numbers(liva), await numbers(emil)];
check(/^\d{4} \d{4} \d{4}$/.test(livas) && livas === emils, `the numbers are not the same: ${livas} and ${emils}`);
check(await liva.page.getByRole("button", { name: "Ja, tallene er ens" }).isDisabled(), "the host can say yes without having talked");
await liva.page.getByRole("checkbox").check();
await liva.press("Ja, tallene er ens");
await liva.see("Emil skal også sige ja");
await liva.shot("12c-host-has-said-yes");
await emil.page.getByRole("checkbox").check();
await emil.press("Ja, tallene er ens");
await emil.press("Vend Livas kort");
await lookAgain(liva);
await liva.press("Vend Emils kort");
await liva.see("Naboens trompet");
await liva.shot("13-open-host");
await emil.page.reload();
await emil.press("Vend Livas kort");
await emil.page.locator("video").waitFor();
await emil.page.waitForTimeout(700);
await emil.shot("14-open-guest");
await emil.press("Næste spørgsmål");
await emil.see("Der kommer et nyt i morgen");
await liva.page.goto(link);
await liva.see("Hvilken lyd hører til dit hjem lige nu?");
if (process.env.SERVER_PID) {
  process.kill(Number(process.env.SERVER_PID), "SIGUSR2");
  await emil.page.waitForTimeout(300);
  await emil.press("Næste spørgsmål");
  await emil.see("Hvad har du grinet af siden i går?");
  await emil.shot("14b-next-question");
}

// Emil gets a new phone and has no return link. Liva lets him in
await liva.page.reload();
await liva.press("Luk Emil ind igen");
const again = await liva.page.getByLabel("Link til Emil").inputValue();
secrets.add(new URL(again).hash.slice(1));
codes.push(new URL(again).hash.slice(49));
const phone = await person("Emil", { width: 390, height: 844 });
await phone.page.goto(again);
await phone.see("Du får en ny nøgle");
await phone.shot("19-let-me-in");
await phone.press("Bed om at komme ind");
await phone.see("Vent på, at Liva lukker dig ind");
await phone.shot("20-waiting-for-liva");
await liva.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
await liva.see("Nogen beder om at komme ind som Emil");
await liva.see("Du kan lukke Emil ind fra");
await lookAgain(phone);
await phone.see("Læs tallene op for hinanden");
await phone.shot("20b-the-numbers");
check((await numbers(liva)) === (await numbers(phone)), "the numbers are not the same when somebody is let in again");
await liva.page.getByRole("checkbox").check();
await liva.shot("21-is-it-emil-again");
check(await liva.page.getByRole("button", { name: "Ja, luk Emil ind" }).isDisabled(), "nobody had time to say no");
// The old browser is warned
await emil.page.reload();
await emil.see("Er det dig, der vil ind et andet sted?");
check((await emil.page.getByRole("button", { name: /^Vend/ }).count()) === 0, "the old browser still shows the other's answers while two claim the place");
await emil.shot("21b-warned-in-the-old-browser");
if (!process.env.SERVER_PID) throw new Error("SERVER_PID is needed for the wait");
// Three days, because Emil's old browser was just in use
for (let day = 0; day < 3; day++) {
  process.kill(Number(process.env.SERVER_PID), "SIGUSR2");
  await liva.page.waitForTimeout(300);
}
await lookAgain(liva);
await liva.press("Ja, luk Emil ind");
await liva.page.getByText("Nogen beder om at komme ind som Emil").waitFor({ state: "hidden" });
await emil.page.reload();
await emil.see("Din plads er flyttet til en anden browser");
await emil.see("Se dit svar");
await emil.shot("21c-the-old-browser-is-out");
await lookAgain(phone);
await phone.see("Er det Liva, der har lukket dig ind?");
await phone.page.getByRole("checkbox").check();
await phone.press("Ja, tallene er ens");
if (process.env.SERVER_PID) await phone.page.getByRole("navigation").getByRole("button").first().click();
await phone.press("Vend Livas kort");
await phone.page.locator("video").waitFor();
await phone.page.waitForTimeout(700);
await phone.shot("22-in-again");

// A browser that cleared what the page had stored, and kept the login
await phone.page.evaluate(() => localStorage.clear());
await phone.page.reload();
await phone.see("Nøglen til jeres svar er ikke her længere");
await phone.shot("23-keys-gone");

// The Chrome we really have here: no AAC, so it says so before anybody records in vain
const eva = await person("Eva", { width: 390, height: 844 }, { aac: false });
await eva.page.goto(base);
await eva.about("Vis dagens spørgsmål");
await eva.see("nogle telefoner ikke kan afspille");
check((await eva.page.getByRole("button", { name: "Svar med video" }).count()) === 0, "video is offered in a format not everyone can play");
await eva.shot("18-no-safe-format");

// A call, a locked screen: the page is hidden in the middle of a recording
const bo = await person("Bo", { width: 1440, height: 900 }, { mobile: false });
await bo.page.goto(base);
await bo.shot("15-start-desktop");
await bo.about("Vis dagens spørgsmål");
await bo.press("Svar med lyd");
await bo.see("Du ser det igennem, før du sender.");
await bo.press("Optag");
await bo.page.waitForTimeout(3600);
await bo.shot("16-sound-desktop");
await bo.page.evaluate(() => {
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
});
await bo.see("Optagelsen blev afbrudt");
await bo.shot("17-interrupted-desktop");
await browser.close();

for (const secret of secrets) {
  for (const line of seen) {
    // The address of the page itself holds the link after #; Playwright shows it, the network never sees it
    const sent = line.replace(/#\S*/g, "");
    if (sent.includes(secret) || sent.includes(encodeURIComponent(secret))) errors.push(`leak of "${secret.slice(0, 5)}": ${sent.slice(0, 60)}`);
  }
}
check(bodies.some((b) => b.includes("Emil")), "the request bodies were not looked at");
for (const code of codes) if (bodies.some((b) => b.includes(code))) errors.push(`sent in the open: ${code.slice(0, 6)}`);
// The refusals (no login yet, a locked answer, a used link) are part of the walk, and Chrome writes them in the console
const real = errors.filter((e) => !/status of (401|403|410)/.test(e));
console.log(`${seen.length} requests and console lines looked through`);
if (real.length) {
  console.error(real.join("\n"));
  process.exit(1);
}
console.log("OK");
