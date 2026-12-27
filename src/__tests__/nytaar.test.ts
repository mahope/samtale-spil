import { describe, expect, it } from "vitest";
import { dagensKortForDato } from "@/lib/dagensKort";
import { danishDateKey, tidligereDatoer } from "@/lib/dagDato";
import { dagensPulje, erNytaarsaften, erNytaarsKort, NYTAAR_DECK, visNytaar } from "@/lib/nytaar";
import { ALL_OPEN, type Unlocks } from "@/purchases/entitlements";

const NEW_USER: Unlocks = { selling: true, owned: false, legacy: false };

/** Every day from `from` to `to` (YYYY-MM-DD), both included */
function days(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${from}T12:00:00Z`); t <= Date.parse(`${to}T12:00:00Z`); t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

describe("the New Year spotlight dates", () => {
  it("shows 26 December to 6 January, every year", () => {
    for (const year of [2026, 2027, 2028]) {
      for (const d of days(`${year}-12-26`, `${year + 1}-01-06`)) expect(visNytaar(d), d).toBe(true);
      for (const d of ["12-25", "12-24", "01-07", "01-08", "02-14", "07-01", "11-30"]) expect(visNytaar(`${year}-${d}`), d).toBe(false);
    }
  });

  it("is on from 26/12 at midnight Danish time and off after 6/1", () => {
    // 25 December 23:30 UTC is already 26 December in Copenhagen; 6 January 23:30 UTC is already 7 January
    expect(visNytaar(danishDateKey(new Date("2026-12-25T23:30:00Z")))).toBe(true);
    expect(visNytaar(danishDateKey(new Date("2026-12-25T22:30:00Z")))).toBe(false);
    expect(visNytaar(danishDateKey(new Date("2027-01-06T22:30:00Z")))).toBe(true);
    expect(visNytaar(danishDateKey(new Date("2027-01-06T23:30:00Z")))).toBe(false);
  });

  it("makes the question of the day a New Year card 26 December to 1 January only", () => {
    for (const d of [...days("2026-12-26", "2026-12-31"), "2027-01-01"]) expect(erNytaarsKort(d), d).toBe(true);
    for (const d of ["2026-12-25", "2027-01-02", "2027-01-06", "2026-06-01"]) expect(erNytaarsKort(d), d).toBe(false);
  });

  it("titles the reminder for New Year's Eve only", () => {
    expect(erNytaarsaften("2026-12-31")).toBe(true);
    for (const d of ["2026-12-30", "2027-01-01", "2026-12-24"]) expect(erNytaarsaften(d), d).toBe(false);
  });
});

describe("the question of the day at New Year", () => {
  const withNewYear = (key: string, unlocks: Unlocks) => dagensKortForDato(key, unlocks).c.id === NYTAAR_DECK;

  it("draws from the New Year deck on 26/12 to 1/1, also for someone who has not bought (the deck is free)", () => {
    for (const d of [...days("2026-12-26", "2026-12-31"), "2027-01-01"]) {
      expect(withNewYear(d, NEW_USER), d).toBe(true);
      expect(withNewYear(d, ALL_OPEN), d).toBe(true);
    }
  });

  it("never draws from it on other days", () => {
    for (const d of [...days("2026-12-01", "2026-12-25"), ...days("2027-01-02", "2027-03-01")]) expect(withNewYear(d, ALL_OPEN), d).toBe(false);
  });

  it("gives one card for the whole day and changes during the week", () => {
    const week = days("2026-12-26", "2027-01-01").map((d) => dagensKortForDato(d, ALL_OPEN).q.id);
    expect(new Set(week).size).toBeGreaterThan(4);
  });

  it("falls back to the whole pool when a pool has no New Year cards", () => {
    const pool = [{ deck: "familie" }, { deck: "venner" }];
    expect(dagensPulje("2026-12-28", pool, (p) => p.deck)).toEqual(pool);
    expect(dagensPulje("2026-12-28", [...pool, { deck: NYTAAR_DECK }], (p) => p.deck)).toEqual([{ deck: NYTAAR_DECK }]);
    expect(dagensPulje("2026-03-10", [...pool, { deck: NYTAAR_DECK }], (p) => p.deck)).toEqual(pool);
  });

  it("looks back over the week with the same rule", () => {
    expect(tidligereDatoer("2027-01-02", 3)).toEqual(["2027-01-01", "2026-12-31", "2026-12-30"]);
  });
});
