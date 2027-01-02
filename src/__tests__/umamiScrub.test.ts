import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { umamiAutoEventsScript, umamiBeforeSendScript } from "@/config/headScripts";
import { storeUrl } from "@/config/stores";

type Payload = { url: string; referrer?: string; name?: string; title?: string; data?: Record<string, unknown> };
type Fn = (type: string, p: Payload) => Payload | false;

function load(location: Record<string, string>): Fn {
  const win: Record<string, unknown> = {};
  const ctx = vm.createContext({ window: win, location, URL, URLSearchParams });
  vm.runInContext(umamiBeforeSendScript, ctx);
  return win.umamiBeforeSend as Fn;
}

const web = { origin: "https://snakkespil.dk", href: "https://snakkespil.dk/", protocol: "https:", host: "snakkespil.dk" };
// Capacitor on iOS: custom scheme, URL.origin is "null"
const app = { origin: "null", href: "Snakkespil://localhost/", protocol: "snakkespil:", host: "localhost" };

describe("umamiBeforeSend", () => {
  it("keeps the path plus utm_* and ref and drops the rest of the query", () => {
    const fn = load(web);
    const p = fn("event", { url: "https://snakkespil.dk/spil/?token=hemmeligt&utm_source=nyhedsbrev&ref=abc&code=1" }) as Payload;
    expect(p.url).toBe("/spil/?utm_source=nyhedsbrev&ref=abc");
  });

  it("cuts same-site referrers to the path and other referrers to origin and path", () => {
    const fn = load(web);
    expect((fn("event", { url: "/a", referrer: "/b?token=1" }) as Payload).referrer).toBe("/b");
    expect((fn("event", { url: "/c", referrer: "https://snakkespil.dk/d?x=1" }) as Payload).referrer).toBe("/d");
    expect((fn("event", { url: "/e", referrer: "https://www.google.com/search?q=privat" }) as Payload).referrer).toBe("https://www.google.com/search");
  });

  it("drops repeated identical pageviews (replaceState) but never named events", () => {
    const fn = load(web);
    expect(fn("event", { url: "/a?x=1" })).toBeTruthy();
    expect(fn("event", { url: "/a?x=2" })).toBe(false);
    expect(fn("event", { url: "/a", name: "Kort vendt" })).toBeTruthy();
    expect(fn("event", { url: "/a", name: "Kort vendt" })).toBeTruthy();
  });

  it("drops payloads with a URL that cannot be read", () => {
    expect(load(web)("event", { url: "http://[bad" })).toBe(false);
  });

  it("works inside the Capacitor apps, where location.origin is the string null", () => {
    const fn = load(app);
    const p = fn("event", { url: "Snakkespil://localhost/spil/?x=1", referrer: "Snakkespil://localhost/mere/?y=2" }) as Payload;
    expect(p.url).toBe("/spil/");
    expect(p.referrer).toBe("/mere/");
  });
});

/** Made up. An invitation to answer apart looks like this, and stands after # */
const INVITATION = "sv_i_bWFkZS11cC1pbi1hLXRlc3Qtb25seQ";

/** What a click on a link sends. */
function click(href: string) {
  const listeners: Record<string, (e: unknown) => void> = {};
  const sent: [string, { url: string }][] = [];
  const ctx = vm.createContext({
    window: { umami: { track: (name: string, data: { url: string }) => sent.push([name, data]) } },
    location: { host: "snakkespil.dk" },
    document: { addEventListener: (t: string, fn: (e: unknown) => void) => (listeners[t] = fn) },
    setTimeout,
    URL,
    URLSearchParams,
  });
  vm.runInContext(umamiAutoEventsScript, ctx);
  const url = new URL(href);
  const a = { href: url.href, protocol: url.protocol, host: url.host, pathname: url.pathname };
  listeners.click({ type: "click", button: 0, target: { closest: () => a } });
  return sent;
}

describe("invitation links", () => {
  it("never reach the statistics, whichever field they are in", () => {
    const p = load(web)("event", {
      url: `https://snakkespil.dk/i/${INVITATION}/?ref=${INVITATION}#${INVITATION}`,
      referrer: `https://svar.snakkespil.dk/${INVITATION}?x=${INVITATION}`,
      title: `Svar ${INVITATION}`,
      name: "Outbound Link: Click",
      data: { url: `https://svar.snakkespil.dk/#${INVITATION}`, kort: "nytaar-3", antal: 4, encoded: encodeURIComponent(`https://svar.snakkespil.dk/#${INVITATION}`) },
    }) as Payload;
    expect(JSON.stringify(p)).not.toContain("sv_");
    expect(p.data).toMatchObject({ kort: "nytaar-3", antal: 4 });
    expect(p.name).toBe("Outbound Link: Click");
  });

  it("leaves language codes and page names alone", () => {
    const p = load(web)("event", { url: "/spil/36-spoergsmaal/", title: "sv_SE", data: { bunke: "svaere-samtaler" } }) as Payload;
    expect(p).toMatchObject({ url: "/spil/36-spoergsmaal/", title: "sv_SE", data: { bunke: "svaere-samtaler" } });
  });

  it("are cut from a click on a link to another address", () => {
    expect(click(`https://svar.snakkespil.dk/?kode=hemmelig#${INVITATION}`)).toEqual([["Outbound Link: Click", { url: "https://svar.snakkespil.dk/" }]]);
    expect(click(`https://svar.snakkespil.dk/${INVITATION}/`)[0][1].url).not.toContain("sv_");
  });

  it("are cut from a click on a file, also on our own address", () => {
    expect(click("https://snakkespil.dk/svar.mp4?signatur=hemmelig#x")).toEqual([["File Download", { url: "https://snakkespil.dk/svar.mp4" }]]);
  });

  it("keep the address and the campaign of an ordinary link", () => {
    expect(click("https://natsnak.dk/om/?utm_source=snakkespil&a=1")).toEqual([["Outbound Link: Click", { url: "https://natsnak.dk/om/?utm_source=snakkespil" }]]);
  });
});

describe("store links", () => {
  const ios = "https://apps.apple.com/dk/app/snakkespil/id6825365746";
  const android = "https://play.google.com/store/apps/details?id=dk.mahoje.snakkespil";

  it("keep the app and the place on the site, so two places are counted apart", () => {
    const sent = (href: string) => click(href)[0][1].url;
    expect(sent(storeUrl(ios, "ios", "footer"))).toBe(`${ios}?ct=footer`);
    expect(sent(storeUrl(android, "android", "quiz", "snakkespil.dk"))).toBe(
      `${android}&referrer=utm_source%3Dsnakkespil.dk%26utm_medium%3Dweb%26utm_campaign%3Dquiz`,
    );
    expect(sent(storeUrl(android, "android", "footer"))).not.toBe(sent(storeUrl(android, "android", "quiz")));
  });

  it("lose everything else, and never carry an invitation", () => {
    expect(click(`${android}&token=hemmelig&referrer=${INVITATION}#${INVITATION}`)[0][1].url).toBe(`${android}&referrer=skjult`);
    expect(click(`${ios}?ct=footer&pt=1&kode=hemmelig`)[0][1].url).toBe(`${ios}?ct=footer`);
  });

  it("never carry an invitation that is encoded more than once", () => {
    for (const start of ["sv_", "SV_", "sv%5F", "sv%5f", "sv%255F", "sv%25255f", "%73v_", "%2573%2576%255F"]) {
      const code = start + INVITATION.slice(3);
      for (const href of [`${android}&referrer=${encodeURIComponent(code)}`, `${android}&referrer=${encodeURIComponent(`utm_source=x&utm_campaign=${code}`)}`, `${ios}?ct=${encodeURIComponent(code)}`, `https://play.google.com/store/apps/details?id=${encodeURIComponent(code)}`]) {
        expect(click(href)[0][1].url, href).toContain("skjult");
        expect(click(href)[0][1].url, href).not.toContain(INVITATION.slice(5));
      }
    }
  });

  it("give no other address the same permission", () => {
    expect(click("https://svar.snakkespil.dk/?id=hemmelig&referrer=x&ct=y")[0][1].url).toBe("https://svar.snakkespil.dk/");
    expect(click("https://play.google.com.ond.dk/?id=hemmelig")[0][1].url).toBe("https://play.google.com.ond.dk/");
  });
});

describe("umamiAutoEventsScript", () => {
  it("is plain JavaScript that does not throw when run", () => {
    const listeners: string[] = [];
    const ctx = vm.createContext({
      window: {},
      location: { host: "snakkespil.dk" },
      document: { addEventListener: (t: string) => listeners.push(t) },
      setTimeout,
    });
    vm.runInContext(umamiAutoEventsScript, ctx);
    expect(listeners.sort()).toEqual(["auxclick", "click", "submit"]);
  });
});

describe("Umami tag in the layouts", () => {
  const dir = join(__dirname, "..", "app");
  const all = ["layout.tsx", "layout.app.tsx", "layout.voksen.tsx", "layout.intl.tsx", "layout.intlapp.tsx"];
  const web = ["layout.tsx", "layout.intl.tsx"];
  const danish = ["layout.tsx", "layout.app.tsx", "layout.voksen.tsx"];

  it.each(all)("%s sets data-before-send and defines the function before the tag", (f) => {
    const src = readFileSync(join(dir, f), "utf8");
    expect(src).toContain("data-before-send={UMAMI_BEFORE_SEND}");
    expect(src.indexOf("umamiBeforeSendScript }}")).toBeGreaterThan(-1);
    expect(src.indexOf("umamiBeforeSendScript }}")).toBeLessThan(src.indexOf("src={UMAMI_SRC}"));
  });

  it.each(web)("%s limits the tracker to the production hostname", (f) => {
    expect(readFileSync(join(dir, f), "utf8")).toContain("data-domains={new URL(site.url).hostname}");
  });

  it.each(danish)("%s sends outbound links, downloads and forms as before", (f) => {
    expect(readFileSync(join(dir, f), "utf8")).toContain("umamiAutoEventsScript");
  });

  it.each(all)("%s has no trace of the old tracker", (f) => {
    expect(readFileSync(join(dir, f), "utf8")).not.toMatch(/plausible|holstjensen/i);
  });
});
