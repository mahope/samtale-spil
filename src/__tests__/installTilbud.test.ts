import { existsSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { site as da } from "@/locales/da/site";
import { site as en } from "@/locales/en/site";
import { INSTALL_KEY, currentInstallOffer, installOffer, isIosSafari, pauseInstallOffer, type InstallContext } from "@/lib/installTilbud";

const native = vi.hoisted(() => ({ on: false }));
vi.mock("@/lib/platform", () => ({ isNative: () => native.on }));

const base: InstallContext = {
  cards: 3,
  standalone: false,
  native: false,
  appShell: false,
  paused: false,
  hasPrompt: true,
  iosSafari: false,
};

describe("installOffer", () => {
  it("shows from the third card and leaves the tenth to the store box", () => {
    const shown = Array.from({ length: 12 }, (_, i) => i + 1).filter((cards) => installOffer({ ...base, cards }));
    expect(shown).toEqual([3, 4, 5, 6, 7, 8, 9]);
  });

  it("uses the browser's dialog on Android, the guide in iOS Safari and nothing elsewhere", () => {
    expect(installOffer(base)).toBe("android");
    expect(installOffer({ ...base, hasPrompt: false, iosSafari: true })).toBe("ios");
    expect(installOffer({ ...base, hasPrompt: false })).toBeNull();
  });
});

describe("currentInstallOffer reads the browser", () => {
  const matchMedia = window.matchMedia;
  const offer = (now?: number) => currentInstallOffer(3, true, now);

  beforeEach(() => expect(offer()).toBe("android")); // each case below hides a card that would otherwise show
  afterEach(() => {
    window.matchMedia = matchMedia;
    native.on = false;
    delete document.documentElement.dataset.shell;
    delete (navigator as { standalone?: boolean }).standalone;
    vi.restoreAllMocks();
  });

  it("hides when the site was opened from the home screen (display-mode)", () => {
    window.matchMedia = ((query: string) => ({ matches: query === "(display-mode: standalone)" })) as typeof window.matchMedia;
    expect(offer()).toBeNull();
  });

  it("hides when the site was opened from the home screen (navigator.standalone on iOS)", () => {
    Object.defineProperty(navigator, "standalone", { value: true, configurable: true });
    expect(offer()).toBeNull();
  });

  it("hides in the native app", () => {
    native.on = true;
    expect(offer()).toBeNull();
  });

  it("hides in an app shell, also the 18+ app", () => {
    document.documentElement.dataset.shell = "app";
    expect(offer()).toBeNull();
  });

  it("stays away for 30 days after it was dismissed", () => {
    pauseInstallOffer(Date.UTC(2026, 11, 1, 12));
    expect(offer(Date.UTC(2026, 11, 1, 12, 1))).toBeNull();
    expect(offer(Date.UTC(2026, 11, 31, 11, 59))).toBeNull();
    expect(offer(Date.UTC(2026, 11, 31, 12))).toBe("android");
  });

  it("ignores a broken value and survives storage that throws", () => {
    window.localStorage.setItem(INSTALL_KEY, "junk");
    expect(offer()).toBe("android");
    const blocked = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    expect(offer()).toBe("android");
    expect(() => pauseInstallOffer()).not.toThrow();
    expect(blocked).toHaveBeenCalled();
  });
});

describe("isIosSafari", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
  it.each([
    ["Safari on iPhone", `${iphone} Version/26.0 Mobile/15E148 Safari/604.1`, 5, true],
    ["Safari on iPad, which calls itself a Mac", mac, 5, true],
    ["Safari on a Mac", mac, 0, false],
    ["Chrome on iPhone", `${iphone} CriOS/140.0 Mobile/15E148 Safari/604.1`, 5, false],
    ["Edge on iPhone", `${iphone} Version/18.0 EdgiOS/140.0 Mobile/15E148 Safari/604.1`, 5, false],
    ["the browser inside Facebook", `${iphone} Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]`, 5, false],
    ["Chrome on Android", "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36", 5, false],
  ])("%s", (_name, ua, touch, expected) => {
    expect(isIosSafari(ua, touch)).toBe(expected);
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
    const { installTitle, installIos, installButton, installLater } = site.promo!;
    for (const text of [installTitle, installIos, installButton, installLater]) {
      expect(text.trim()).not.toBe("");
      expect(text).not.toMatch(/[–—]|\p{Extended_Pictographic}/u);
    }
  });
});
