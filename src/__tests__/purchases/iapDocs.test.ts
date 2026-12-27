import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_LOCALE_CODES } from "@/locales/appLocales";
import { ALLE_ENTITLEMENT_ID, ALLE_OFFERING_ID, ALLE_PACKAGE_ID, ALLE_PRODUCT_ID } from "@/purchases/products";

/** docs/iap.md is what the store listings are typed from: it must agree with the app */
const doc = readFileSync("docs/iap.md", "utf8");

describe("docs/iap.md", () => {
  it("names the product, entitlement, offering and package the app uses", () => {
    for (const id of [ALLE_PRODUCT_ID, ALLE_ENTITLEMENT_ID, ALLE_OFFERING_ID, ALLE_PACKAGE_ID]) expect(doc).toContain(`\`${id}\``);
  });

  it("has the Apple name and description of every app language, within Apple's limits (30 and 45)", async () => {
    for (const code of APP_LOCALE_CODES) {
      const { iap } = await import(`../../locales/${code}/iap.ts`);
      const row = doc.match(new RegExp(`^\\| ${code} \\| (.+?) \\| (.+?) \\|$`, "m"));
      expect(row, code).not.toBeNull();
      expect(row![1], code).toBe(iap.name);
      expect(row![1].length, code).toBeLessThanOrEqual(30);
      expect(row![2].length, code).toBeLessThanOrEqual(45);
    }
  });

  it("has no price in the store text tables (prices are set in the stores)", () => {
    expect(doc.split("\n").filter((l) => /^\|.*\b\d+ kr\b/.test(l))).toEqual([]);
  });
});
