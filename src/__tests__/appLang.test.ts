import { describe, it, expect, vi, afterEach } from "vitest";
import {
  APP_LANG_KEY,
  appIndexHtml,
  appStart,
  asFile,
  currentAppLang,
  existingTarget,
  LANG_SWITCH_TARGET,
  notificationTarget,
  stripIndexScript,
  switchAppLang,
  withoutBase,
} from "@/lib/appLang";
import { APP_LOCALES, FALLBACK_APP_LOCALE } from "@/locales/appLocales";

/** Runs appStart like out/index.html does and returns where it sends the web view */
function start({ path = "/", search = "", hash = "", stored = null as string | null, languages = [] as string[], language = "", storageThrows = false }) {
  let went = "";
  appStart(
    {
      location: { pathname: path, search, hash, replace: (url: string) => (went = url) },
      localStorage: {
        getItem: (key: string) => {
          if (storageThrows) throw new Error("no storage");
          return key === APP_LANG_KEY ? stored : null;
        },
      },
      navigator: { languages, language },
    },
    APP_LANG_KEY,
    APP_LOCALES,
    FALLBACK_APP_LOCALE
  );
  return went;
}

describe("the app's start page (out/index.html)", () => {
  it("opens each app language on its own devices (Norwegian also on Nynorsk), English for everyone else", () => {
    for (const lang of ["da", "da-DK"]) expect(start({ languages: [lang] }), lang).toBe("/da/index.html");
    for (const lang of ["nb-NO", "nn-NO", "no", "NB_no", "nb"]) expect(start({ languages: [lang] }), lang).toBe("/nb/index.html");
    for (const lang of ["sv", "sv-SE", "sv-FI", "SV_se"]) expect(start({ languages: [lang] }), lang).toBe("/sv/index.html");
    for (const lang of ["de", "de-DE", "de-AT", "de-CH", "DE_de"]) expect(start({ languages: [lang] }), lang).toBe("/de/index.html");
    for (const lang of ["nl", "nl-NL", "nl-BE", "NL_be"]) expect(start({ languages: [lang] }), lang).toBe("/nl/index.html");
    for (const lang of ["fr", "fr-FR", "fr-BE", "fr-CH", "fr-CA"]) expect(start({ languages: [lang] }), lang).toBe("/fr/index.html");
    for (const lang of ["es", "es-ES", "es-MX", "es-419", "ES_ar"]) expect(start({ languages: [lang] }), lang).toBe("/es/index.html");
    for (const lang of ["en-US", "en-GB", "fi-FI", "is-IS", "fo-FO", ""]) expect(start({ languages: [lang] }), lang).toBe("/en/index.html");
  });

  it("opens every app language from the device languages it lists", () => {
    for (const l of APP_LOCALES) for (const lang of l.device) expect(start({ languages: [lang] }), lang).toBe(`/${l.code}/index.html`);
  });

  it("goes by the device's first language", () => {
    expect(start({ languages: ["en-GB", "da-DK"] })).toBe("/en/index.html");
    expect(start({ languages: ["sv-SE", "en-US"] })).toBe("/sv/index.html");
    expect(start({ languages: ["nb-NO", "sv-SE"] })).toBe("/nb/index.html");
    expect(start({ languages: ["fi-FI", "nb-NO"] })).toBe("/en/index.html");
    // older web views only have navigator.language
    expect(start({ language: "da-DK" })).toBe("/da/index.html");
  });

  it("puts a stored choice before the device language", () => {
    expect(start({ stored: "en", languages: ["da-DK"] })).toBe("/en/index.html");
    expect(start({ stored: "da", languages: ["en-US"] })).toBe("/da/index.html");
    expect(start({ stored: "sv", languages: ["da-DK"] })).toBe("/sv/index.html");
  });

  it("ignores a stored value that is not a language, and storage that throws", () => {
    expect(start({ stored: "xx", languages: ["da-DK"] })).toBe("/da/index.html");
    expect(start({ stored: "", languages: ["en-US"] })).toBe("/en/index.html");
    expect(start({ storageThrows: true, languages: ["da-DK"] })).toBe("/da/index.html");
  });

  it("keeps the query and hash (the browser preview's ?platform=ios)", () => {
    expect(start({ search: "?platform=ios", languages: ["da"] })).toBe("/da/index.html?platform=ios");
    expect(start({ search: "?platform=android", hash: "#x", languages: ["en"] })).toBe("/en/index.html?platform=android#x");
  });

  it("reopens a screen in the same language when the web view reloads deep in the app", () => {
    expect(start({ path: "/en/favorites/", stored: "en" })).toBe("/en/favorites/index.html");
    expect(start({ path: "/da/spil/parforhold/", search: "?question=par-1", languages: ["da"] })).toBe("/da/spil/parforhold/index.html?question=par-1");
    expect(start({ path: "/da/mere", languages: ["da"] })).toBe("/da/mere/index.html");
  });

  it("goes to the chosen language's start when an old screen of the other language reloads", () => {
    expect(start({ path: "/da/mere/", stored: "en" })).toBe("/en/index.html");
    expect(start({ path: "/en/more/", stored: "da" })).toBe("/da/index.html");
    expect(start({ path: "/sv/more/", stored: "en" })).toBe("/en/index.html");
    expect(start({ path: "/sv/favorites/", languages: ["sv-SE"] })).toBe("/sv/favorites/index.html");
  });

  it("never loops back to itself: every target is a file, which the app's server serves as it is", () => {
    for (const path of ["/", "/da/", "/en/x/", "/fr/", "/da", "/sv/x/"]) expect(start({ path, languages: ["da"] })).toMatch(/^\/(da|en)\/(.+\/)?index\.html/);
  });

  it("ships appStart as a self-contained script", () => {
    const html = appIndexHtml();
    const script = /<script>([\s\S]*)<\/script>/.exec(html)![1];
    let went = "";
    const win = {
      location: { pathname: "/", search: "", hash: "", replace: (u: string) => (went = u) },
      localStorage: { getItem: () => "en" },
      navigator: { languages: ["da-DK"] },
    };
    new Function("window", script)(win);
    expect(went).toBe("/en/index.html");
    expect(html).toContain(JSON.stringify(APP_LANG_KEY));
  });
});

describe("stripIndexScript", () => {
  it("turns /da/mere/index.html into /da/mere/ before the router starts, keeping query and hash", () => {
    const replaced: string[] = [];
    const run = (pathname: string, search = "", hash = "") =>
      new Function("location", "history", stripIndexScript)({ pathname, search, hash }, { state: null, replaceState: (_s: unknown, _t: string, url: string) => replaced.push(url) });
    run("/da/mere/index.html", "?platform=ios", "#a");
    run("/en/index.html");
    run("/en/more/");
    expect(replaced).toEqual(["/da/mere/?platform=ios#a", "/en/"]);
  });
});

describe("base path helpers", () => {
  it("know which half of the app they run in", () => {
    expect(currentAppLang("/da")).toBe("da");
    expect(currentAppLang("/en")).toBe("en");
    expect(currentAppLang("/sv")).toBe("sv");
    expect(currentAppLang("/s")).toBeNull();
    expect(currentAppLang("")).toBeNull();
    // the websites and the tests have no base path
    expect(currentAppLang()).toBeNull();
  });

  it("strip the base path from browser paths", () => {
    expect(withoutBase("/da/mere/", "/da")).toBe("/mere/");
    expect(withoutBase("/da/", "/da")).toBe("/");
    expect(withoutBase("/da", "/da")).toBe("/");
    expect(withoutBase("/dagens-spoergsmaal/", "/da")).toBe("/dagens-spoergsmaal/");
    expect(withoutBase("/spil/x/", "")).toBe("/spil/x/");
  });

  it("make page paths into files", () => {
    expect(asFile("/en/daily-question/")).toBe("/en/daily-question/index.html");
    expect(asFile("/da/spil/x/?question=1")).toBe("/da/spil/x/index.html?question=1");
    expect(asFile("/da/spil/x?question=1#y")).toBe("/da/spil/x/index.html?question=1#y");
  });

  it("switch language by storing it and loading the other half's More tab", () => {
    const replace = vi.fn();
    vi.stubGlobal("location", { ...window.location, replace });
    switchAppLang("en");
    expect(localStorage.getItem(APP_LANG_KEY)).toBe("en");
    expect(replace).toHaveBeenCalledWith("/en/more/index.html");
    expect(LANG_SWITCH_TARGET.da).toBe("/da/mere/index.html");
    switchAppLang("sv");
    expect(replace).toHaveBeenLastCalledWith("/sv/more/index.html");
    switchAppLang("nb");
    expect(replace).toHaveBeenLastCalledWith("/nb/more/index.html");
    switchAppLang("es");
    expect(replace).toHaveBeenLastCalledWith("/es/more/index.html");
    expect(Object.keys(LANG_SWITCH_TARGET)).toEqual(APP_LOCALES.map((l) => l.code));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });
});

describe("reminder taps", () => {
  it("open screens in the same half with the router", () => {
    expect(notificationTarget("/da/spil/parforhold/?question=par-1", "/da")).toEqual({ push: "/spil/parforhold/?question=par-1" });
    expect(notificationTarget("/en/daily-question/", "/en")).toEqual({ push: "/daily-question/" });
  });

  it("load the other half for a reminder scheduled before a language switch", () => {
    expect(notificationTarget("/da/spil/parforhold/?question=par-1", "/en")).toEqual({ load: "/da/spil/parforhold/index.html?question=par-1" });
    expect(notificationTarget("/en/daily-question/", "/da")).toEqual({ load: "/en/daily-question/index.html" });
    expect(notificationTarget("/sv/daily-question/?card=par-1", "/en")).toEqual({ load: "/sv/daily-question/index.html?card=par-1" });
    expect(notificationTarget("/sv/daily-question/", "/sv")).toEqual({ push: "/daily-question/" });
  });

  it("treat reminders from 2.0.0 (no language in the path) as Danish", () => {
    expect(notificationTarget("/spil/familie/?question=fam-3", "/da")).toEqual({ push: "/spil/familie/?question=fam-3" });
    expect(notificationTarget("/spil/familie/?question=fam-3", "/en")).toEqual({ load: "/da/spil/familie/index.html?question=fam-3" });
  });

  it("ignore anything that is not a path in the app", () => {
    expect(notificationTarget("https://example.com/", "/da")).toBeNull();
    expect(notificationTarget("//example.com/", "/da")).toBeNull();
  });
});

describe("a website link to the other language", () => {
  const target = { load: "/en/play/couples/index.html?card=par-1" };

  it("opens that file when the app has it", async () => {
    const load = vi.fn(async () => ({ ok: true }));
    expect(await existingTarget(target, "/da", load)).toEqual(target);
    expect(load).toHaveBeenCalledWith(target.load);
  });

  it("opens the first tab when the file is missing (404 on Android, a failed request on iOS)", async () => {
    expect(await existingTarget(target, "/da", async () => ({ ok: false }))).toEqual({ push: "/" });
    expect(await existingTarget(target, "/da", () => Promise.reject(new TypeError("Load failed")))).toEqual({ push: "/" });
  });
});
