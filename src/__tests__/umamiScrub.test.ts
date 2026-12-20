import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { umamiAutoEventsScript, umamiBeforeSendScript } from "@/config/headScripts";

type Payload = { url: string; referrer?: string; name?: string };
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
