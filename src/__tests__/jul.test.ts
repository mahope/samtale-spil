import { describe, expect, it } from "vitest";
import { categories } from "@/data/categories";
import { dagensKortForDato } from "@/lib/dagensKort";
import { danishDateKey } from "@/lib/dagDato";
import { erJuleaften, erJulekort, JUL_DECKS, visJul } from "@/lib/jul";
import { dagensPulje, visNytaar } from "@/lib/nytaar";
import { ALL_OPEN, FREE_DECK_IDS, isDeckLocked, LOCKED_DECK_IDS, type Unlocks } from "@/purchases/entitlements";

const NEW_USER: Unlocks = { selling: true, owned: false, legacy: false };

/** Every day from `from` to `to` (YYYY-MM-DD), both included */
function days(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${from}T12:00:00Z`); t <= Date.parse(`${to}T12:00:00Z`); t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

describe("the Juleaften spotlight dates", () => {
  it("shows 21 to 25 December, every year", () => {
    for (const year of [2026, 2027, 2028]) {
      for (const d of days(`${year}-12-21`, `${year}-12-25`)) expect(visJul(d), d).toBe(true);
      for (const d of ["12-20", "12-01", "12-26", "12-31", "01-01", "06-15"]) expect(visJul(`${year}-${d}`), d).toBe(false);
    }
  });

  it("is on from 21/12 at midnight Danish time and off after 25/12", () => {
    // 20 December 23:30 UTC is already 21 December in Copenhagen; 25 December 23:30 UTC is already 26 December
    expect(visJul(danishDateKey(new Date("2026-12-20T23:30:00Z")))).toBe(true);
    expect(visJul(danishDateKey(new Date("2026-12-20T22:30:00Z")))).toBe(false);
    expect(visJul(danishDateKey(new Date("2026-12-25T22:30:00Z")))).toBe(true);
    expect(visJul(danishDateKey(new Date("2026-12-25T23:30:00Z")))).toBe(false);
  });

  it("hands over to the New Year spotlight on 26/12 and never overlaps it", () => {
    expect(visJul("2026-12-25")).toBe(true);
    expect(visNytaar("2026-12-25")).toBe(false);
    expect(visJul("2026-12-26")).toBe(false);
    expect(visNytaar("2026-12-26")).toBe(true);
    for (const d of days("2026-01-01", "2026-12-31")) expect(visJul(d) && visNytaar(d), d).toBe(false);
  });

  it("makes the question of the day a Christmas card on 24/12, and on 25/12 only on the international sites", () => {
    expect(erJulekort("2026-12-24")).toBe(true);
    expect(erJulekort("2026-12-25")).toBe(false);
    expect(erJulekort("2026-12-24", true)).toBe(true);
    expect(erJulekort("2026-12-25", true)).toBe(true);
    for (const d of ["2026-12-23", "2026-12-26", "2027-01-01", "2026-06-24"]) expect(erJulekort(d, true), d).toBe(false);
  });

  it("titles the reminder for 24/12 only", () => {
    expect(erJuleaften("2026-12-24")).toBe(true);
    for (const d of ["2026-12-23", "2026-12-25", "2026-12-31"]) expect(erJuleaften(d), d).toBe(false);
  });
});

describe("the question of the day at Christmas", () => {
  const isJul = (key: string, unlocks: Unlocks) => (JUL_DECKS as readonly string[]).includes(dagensKortForDato(key, unlocks).c.id);

  it("draws from the two Juleaften decks on 24/12, also for someone who has not bought (the decks are free)", () => {
    for (const year of [2026, 2027]) {
      expect(isJul(`${year}-12-24`, NEW_USER), String(year)).toBe(true);
      expect(isJul(`${year}-12-24`, ALL_OPEN), String(year)).toBe(true);
    }
  });

  it("never draws from them on other days in the Danish version", () => {
    for (const d of [...days("2026-12-01", "2026-12-23"), ...days("2026-12-25", "2027-03-01")]) expect(isJul(d, ALL_OPEN), d).toBe(false);
  });

  it("draws from them on 25/12 as well in the international pool, and from nothing else", () => {
    const pool = categories.flatMap((c) => c.questions.map((q) => ({ id: q.id, deck: c.id })));
    for (const d of ["2026-12-24", "2026-12-25"]) {
      const picked = dagensPulje(d, pool, (p) => p.deck, true);
      expect(picked.length, d).toBeGreaterThan(0);
      for (const p of picked) expect(JUL_DECKS as readonly string[], d).toContain(p.deck);
    }
    expect(dagensPulje("2026-12-25", pool, (p) => p.deck).some((p) => (JUL_DECKS as readonly string[]).includes(p.deck))).toBe(false);
  });
});

describe("the two Juleaften decks", () => {
  const decks = JUL_DECKS.map((id) => categories.find((c) => c.id === id)!);

  it("have 35-40 cards each, with new unique ids", () => {
    const all = categories.flatMap((c) => c.questions.map((q) => q.id));
    expect(new Set(all).size).toBe(all.length);
    for (const d of decks) {
      expect(d.questions.length, d.id).toBeGreaterThanOrEqual(35);
      expect(d.questions.length, d.id).toBeLessThanOrEqual(40);
    }
    expect(decks[0].questions.every((q) => q.id.startsWith("julboern-"))).toBe(true);
    expect(decks[1].questions.every((q) => q.id.startsWith("julvoksne-"))).toBe(true);
  });

  it("stay clear of gifts, Father Christmas, money and loss as forced subjects", () => {
    for (const d of decks) {
      for (const q of d.questions) expect(q.text, q.id).not.toMatch(/julemand|\bgave|gaver|penge|skilsmisse|dødsfald|savn/i);
    }
  });

  it("start the adult deck lightly: the first cards are light, and the one about hard Christmases comes late", () => {
    const adults = decks[1].questions;
    expect(adults.slice(0, 5).every((q) => q.depth === "let")).toBe(true);
    const hard = adults.findIndex((q) => /ikke let for alle/i.test(q.text));
    expect(hard).toBeGreaterThan(20);
  });

  it("are free in the apps, so nobody needs the purchase to play them", () => {
    for (const id of JUL_DECKS) {
      expect(FREE_DECK_IDS as readonly string[], id).toContain(id);
      expect(LOCKED_DECK_IDS as readonly string[], id).not.toContain(id);
      expect(isDeckLocked(id, NEW_USER), id).toBe(false);
    }
  });
});
