import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ALL_OPEN, isDeckLocked, LOCKED_DECK_IDS } from "@/purchases/entitlements";

/** The websites (snakkespil.dk, goodtalkcards.com) stay free: no purchase screen, no lock, no trial, no review */
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

// Route files the websites build (pageExtensions without the app suffixes, see next.config.ts)
const websiteRoutes = walk("src/app").filter((f) => /(page|layout|route)\.(tsx?|intl\.tsx)$/.test(f) && !/\.(app|intlapp|voksen)\.tsx?$/.test(f));

describe("the websites have no purchase screen and no lock", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("has no purchase route in the website tree", () => {
    const names = walk("src/app").map((f) => f.replace(/\\/g, "/"));
    for (const dir of ["src/app/laas-op", "src/app/unlock"]) {
      const files = names.filter((f) => f.startsWith(`${dir}/`));
      expect(files.length, dir).toBeGreaterThan(0);
      // Only the app suffixes: page.app.tsx / page.intlapp.tsx
      for (const f of files) expect(f, f).toMatch(/\.(app|intlapp)\.tsx$/);
    }
  });

  it("never imports the purchase window, the store or the review code from a website route", () => {
    expect(websiteRoutes.length).toBeGreaterThan(20);
    for (const file of websiteRoutes) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/components\/app\/Paywall|purchases\/(store|runtime|index)|lib\/review|laas-op|\/unlock\//);
    }
  });

  it("has no store on the web: APP_BUILD is empty, so every deck is open and the lock never applies", async () => {
    vi.stubEnv("APP_BUILD", "");
    vi.resetModules();
    const { getPurchaseStore, currentUnlocks } = await import("@/purchases/runtime");
    expect(getPurchaseStore()).toBeNull();
    expect(currentUnlocks()).toEqual(ALL_OPEN);
    for (const id of LOCKED_DECK_IDS) expect(isDeckLocked(id, currentUnlocks()), id).toBe(false);
  });

  it("builds the trial and the review only behind the apps' APP_BUILD switch", () => {
    for (const file of ["src/app/spil/[categoryId]/CategoryPlayClient.tsx", "src/intl/PlayDeck.tsx"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toMatch(/process\.env\.APP_BUILD === "1" && isLocked\(/);
      // The route to the purchase screen is a string the website's bundle must not contain (check:links)
      expect(source, file).toMatch(/process\.env\.APP_BUILD === "1" && trial\?\.exhausted/);
    }
    const review = readFileSync("src/lib/review.ts", "utf8");
    // The import sits inside the APP_BUILD branch, so the websites' bundles do not contain the plugin
    expect(review).toMatch(/if \(process\.env\.APP_BUILD === "1"\) \{\s+const \{ InAppReview \} = await import\("@capacitor-community\/in-app-review"\)/);
  });
});
