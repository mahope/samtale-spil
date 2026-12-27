import { existsSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { site as da } from "@/locales/da/site";
import { site as en } from "@/locales/en/site";
import { INSTALL_KEY, currentInstallOffer, installOffer, pauseInstallOffer, type InstallContext } from "@/lib/installTilbud";

const native = vi.hoisted(() => ({ on: false }));
vi.mock("@/lib/platform", () => ({ isNative: () => native.on }));

const base: InstallContext = {
  cards: 3,
  standalone: false,
  native: false,
  appShell: false,
  paused: false,
  hasPrompt: true,
};

describe("installOffer", () => {
  it("shows from the third card and leaves the tenth to the store box", () => {
    const shown = Array.from({ length: 12 }, (_, i) => i + 1).filter((cards) => installOffer({ ...base, cards }));
    expect(shown).toEqual([3, 4, 5, 6, 7, 8, 9]);
  });

  it("needs the browser's own install dialog", () => {
    expect(installOffer(base)).toBe(true);
    expect(installOffer({ ...base, hasPrompt: false })).toBe(false);
  });
});

describe("currentInstallOffer reads the browser", () => {
  const matchMedia = window.matchMedia;
  const offer = (now?: number) => currentInstallOffer(3, true, now);

  beforeEach(() => expect(offer()).toBe(true)); // each case below hides a card that would otherwise show
  afterEach(() => {
    window.matchMedia = matchMedia;
    native.on = false;
    delete document.documentElement.dataset.shell;
    vi.restoreAllMocks();
  });

  it("hides when the site was opened from the home screen", () => {
    window.matchMedia = ((query: string) => ({ matches: query === "(display-mode: standalone)" })) as typeof window.matchMedia;
    expect(offer()).toBe(false);
  });

  it("hides in the native app", () => {
    native.on = true;
    expect(offer()).toBe(false);
  });

  it("hides in an app shell, also the 18+ app", () => {
    document.documentElement.dataset.shell = "app";
    expect(offer()).toBe(false);
  });

  it("stays away for 30 days after it was dismissed", () => {
    pauseInstallOffer(Date.UTC(2026, 11, 1, 12));
    expect(offer(Date.UTC(2026, 11, 1, 12, 1))).toBe(false);
    expect(offer(Date.UTC(2026, 11, 31, 11, 59))).toBe(false);
    expect(offer(Date.UTC(2026, 11, 31, 12))).toBe(true);
  });

  it("ignores a broken value and survives storage that throws", () => {
    window.localStorage.setItem(INSTALL_KEY, "junk");
    expect(offer()).toBe(true);
    const blocked = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    expect(offer()).toBe(true);
    expect(() => pauseInstallOffer()).not.toThrow();
    expect(blocked).toHaveBeenCalled();
  });
});

describe("web app manifest", () => {
  // Chrome fires beforeinstallprompt only on a site with a linked manifest
  it.each([
    ["src/app/layout.tsx", "/manifest.json", "Snakkespil", "da"],
    ["src/app/layout.intl.tsx", "/goodtalk-manifest.json", "Goodtalk", "en"],
  ])("%s links one with its own name and icons that exist", (layout, href, name, lang) => {
    expect(readFileSync(layout, "utf8")).toContain(`manifest: "${href}"`);
    const manifest = JSON.parse(readFileSync(`public${href}`, "utf8"));
    expect(manifest).toMatchObject({ name, lang, start_url: "/", display: "standalone" });
    for (const icon of manifest.icons) expect(existsSync(`public${icon.src}`), icon.src).toBe(true);
  });
});

describe("texts", () => {
  it.each([["da", da], ["en", en]])("%s has every text, without dashes or emoji", (_code, site) => {
    const { installTitle, installButton, installLater } = site.promo!;
    for (const text of [installTitle, installButton, installLater]) {
      expect(text.trim()).not.toBe("");
      expect(text).not.toMatch(/[–—]|\p{Extended_Pictographic}/u);
    }
  });
});
