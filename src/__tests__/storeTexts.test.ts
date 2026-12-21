import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_LOCALES } from "@/locales/appLocales";
import { iap as daIap } from "@/locales/da/iap";
import { iap as enIap } from "@/locales/en/iap";
import { iap as svIap } from "@/locales/sv/iap";
import { iap as nbIap } from "@/locales/nb/iap";
import { iap as deIap } from "@/locales/de/iap";
import { iap as nlIap } from "@/locales/nl/iap";
import { iap as frIap } from "@/locales/fr/iap";
import { iap as esIap } from "@/locales/es/iap";
import { checkStoreTexts, len, LIMITS } from "../../scripts/store/storeTexts";

/**
 * The store texts under store/ (docs/app-butikker.md): character limits of the App Store and Google
 * Play for all 8 app languages, plus the product rules. The checker itself is proven on a copy
 * with broken texts, so a green run means something.
 */
const ROOT = join(__dirname, "../..");
const IAP = { da: daIap, en: enIap, sv: svIap, nb: nbIap, de: deIap, nl: nlIap, fr: frIap, es: esIap };

describe("store texts", () => {
  it("covers all 8 app languages, within every limit, with no rule broken", () => {
    expect(APP_LOCALES.map((l) => l.code)).toEqual(["da", "en", "sv", "nb", "de", "nl", "fr", "es"]);
    expect(checkStoreTexts(ROOT, APP_LOCALES)).toEqual([]);
  });

  it("names the purchase like the app does", () => {
    for (const l of APP_LOCALES) {
      const file = JSON.parse(readFileSync(join(ROOT, `store/iap/${l.code}.json`), "utf8"));
      expect(file.name, l.code).toBe(IAP[l.code as keyof typeof IAP].name);
    }
  });

  it("maps every language to an App Store and a Play locale", () => {
    const map = JSON.parse(readFileSync(join(ROOT, "store/locales.json"), "utf8"));
    for (const l of APP_LOCALES) {
      expect(map[l.code]?.appStore, l.code).toBeTruthy();
      expect(map[l.code]?.play, l.code).toBeTruthy();
    }
  });

  it("counts characters like the stores do (code points)", () => {
    expect(len("æøå")).toBe(3);
    expect(len("a😀")).toBe(2);
    expect(LIMITS.ios.keywords).toBe(100);
  });

  describe("the checker finds what it should", () => {
    const withBroken = (edit: (dir: string) => void): string[] => {
      const dir = mkdtempSync(join(tmpdir(), "store-"));
      try {
        cpSync(join(ROOT, "store"), join(dir, "store"), { recursive: true });
        edit(dir);
        return checkStoreTexts(dir, APP_LOCALES);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    };
    const set = (dir: string, rel: string, text: string) => writeFileSync(join(dir, rel), text + "\n");

    it("a subtitle over 30", () => {
      expect(withBroken((d) => set(d, "store/ios/de/subtitle.txt", "x".repeat(31)))).toContain("store/ios/de/subtitle.txt: 31 > 30");
    });
    it("keywords over 100, a space after a comma and a word already in the name", () => {
      const e = withBroken((d) => set(d, "store/ios/da/keywords.txt", "a, b,snakkespil," + "k".repeat(100)));
      expect(e.join("\n")).toContain("store/ios/da/keywords.txt: 1");
      expect(e.join("\n")).toContain("no space around commas");
      expect(e.join("\n")).toContain('"snakkespil" is already in the name or subtitle');
    });
    it("play notes over 500, a short description over 80", () => {
      const e = withBroken((d) => {
        set(d, "store/android/fr/release_notes.txt", "2.3.0 36 " + "x".repeat(500));
        set(d, "store/android/es/short_description.txt", "x".repeat(81));
      });
      expect(e).toContain("store/android/fr/release_notes.txt: 509 > 500");
      expect(e).toContain("store/android/es/short_description.txt: 81 > 80");
    });
    it("a price, an AI vendor, a claim, a dash and an emoji", () => {
      const e = withBroken((d) => {
        set(d, "store/ios/en/promotional_text.txt", "Only 19 kr, 36 cards");
        set(d, "store/ios/sv/description.txt", "Made with ChatGPT, 36");
        set(d, "store/ios/nb/release_notes.txt", "2.3.0 36 Norges mest populære app");
        set(d, "store/ios/nl/subtitle.txt", "Vragen — voor jou");
        set(d, "store/ios/fr/promotional_text.txt", "36 questions 🎉");
      });
      const t = e.join("\n");
      expect(t).toContain("store/ios/en/promotional_text.txt: mentions a price");
      expect(t).toContain("store/ios/sv/description.txt: names an AI vendor");
      expect(t).toContain("store/ios/nb/release_notes.txt: unprovable claim");
      expect(t).toContain("store/ios/nl/subtitle.txt: dash or arrow");
      expect(t).toContain("store/ios/fr/promotional_text.txt: emoji");
    });
    it("a missing or too long screenshot headline", () => {
      const e = withBroken((d) => {
        const p = join(d, "store/screenshots/headlines.json");
        const h = JSON.parse(readFileSync(p, "utf8"));
        h.sv = h.sv.slice(0, 5);
        h.es[0] = "x".repeat(49);
        writeFileSync(p, JSON.stringify(h));
      });
      expect(e).toContain("store/screenshots/headlines.json: sv needs 6 headlines");
      expect(e).toContain("store/screenshots/headlines.json: es[0] is 49 characters, max 48");
    });
    it("a store name that does not fit the home screen name, and a missing file", () => {
      const e = withBroken((d) => {
        set(d, "store/ios/de/name.txt", "Gesprächskarten");
        rmSync(join(d, "store/android/nl/title.txt"));
      });
      expect(e).toContain('store/ios/de/name.txt: must start with the home screen name "Plauderspiel"');
      expect(e).toContain("store/android/nl/title.txt: missing");
    });
  });
});
