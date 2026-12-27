import { describe, expect, it } from "vitest";
import { isNewYearOffer, NEW_YEAR_OFFER_LAST_DAY } from "@/purchases/offer";
import { APP_LOCALE_CODES } from "@/locales/appLocales";

describe("the New Year note (fixed dates)", () => {
  it("shows up to and including the whole of 6 January 2027", () => {
    expect(NEW_YEAR_OFFER_LAST_DAY).toEqual({ year: 2027, month: 1, day: 6 });
    expect(isNewYearOffer(new Date(2026, 11, 21, 8, 0))).toBe(true);
    expect(isNewYearOffer(new Date(2026, 11, 31, 23, 59))).toBe(true);
    expect(isNewYearOffer(new Date(2027, 0, 1, 0, 0))).toBe(true);
    expect(isNewYearOffer(new Date(2027, 0, 6, 0, 0))).toBe(true);
    expect(isNewYearOffer(new Date(2027, 0, 6, 23, 59, 59))).toBe(true);
  });

  it("disappears by itself from 7 January", () => {
    expect(isNewYearOffer(new Date(2027, 0, 7, 0, 0))).toBe(false);
    expect(isNewYearOffer(new Date(2027, 0, 7, 12, 0))).toBe(false);
    expect(isNewYearOffer(new Date(2027, 1, 1))).toBe(false);
    expect(isNewYearOffer(new Date(2028, 0, 1))).toBe(false);
  });
});

describe("the New Year text in all app languages", () => {
  it("is there in every language, says the date and that the price goes up, and names no price", async () => {
    for (const code of APP_LOCALE_CODES) {
      const { iap } = await import(`../../locales/${code}/iap.ts`);
      expect(iap.newYear, code).toMatch(/\b6\b/);
      expect(iap.newYear, code).not.toMatch(/\d\s?(kr|€|\$|eur|dkk|sek|nok)/i);
    }
    const { iap: da } = await import("../../locales/da/iap.ts");
    expect(da.newYear).toBe("Nytårspris til og med 6. januar. Derefter stiger prisen.");
  });

  it("never claims a normal, earlier or crossed-out price", async () => {
    const banned = /normal|plejer|før\b|vorher|früher|avant|antes|voorheen|tidigare|tidligere|brukte|was\b|before|regular|usual|\bnow\b/i;
    for (const code of APP_LOCALE_CODES) {
      const { iap } = await import(`../../locales/${code}/iap.ts`);
      expect(iap.newYear, code).not.toMatch(banned);
    }
  });
});
