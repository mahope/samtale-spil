import { describe, expect, it } from "vitest";
import { categories } from "@/data/categories";
import { LOCKED_DECK_IDS } from "@/purchases/entitlements";
import { paywallDecks, paywallSamples } from "@/purchases/samples";
import { APP_LOCALE_CODES } from "@/locales/appLocales";

const locked = new Set<string>(LOCKED_DECK_IDS);

// The tests run with the Danish locale, so the English app half is built here the way src/intl/data.ts does it
const { localeDecks: enDecks } = await import("../../locales/en/decks/index.ts");
const intlDecks = categories
  .filter((c) => enDecks[c.id])
  .map((c) => {
    const { cards, ...meta } = enDecks[c.id];
    return { ...meta, id: c.id, questions: c.questions.filter((q) => cards[q.id]).map((q) => ({ ...q, text: cards[q.id] })) };
  });

describe("what the purchase screen shows of the locked decks", () => {
  it("lists every locked deck with its real card count, derived from the data", () => {
    const decks = paywallDecks(categories, locked);
    expect(decks.map((d) => d.id).sort()).toEqual([...LOCKED_DECK_IDS].sort());
    for (const d of decks) expect(d.count, d.id).toBe(categories.find((c) => c.id === d.id)!.questions.length);
    expect(decks.every((d) => d.count > 0)).toBe(true);
  });

  it("does the same for the other languages (fewer decks, their own cards)", () => {
    const decks = paywallDecks(intlDecks, locked);
    expect(decks.length).toBeGreaterThan(0);
    for (const d of decks) expect(d.count).toBe(intlDecks.find((x) => x.id === d.id)!.questions.length);
  });

  it("picks three example cards, one per deck, from locked decks only, and the same ones every time", () => {
    const a = paywallSamples(categories, locked);
    const b = paywallSamples(categories, locked);
    expect(a).toEqual(b);
    expect(a).toHaveLength(3);
    expect(new Set(a.map((s) => s.deck)).size).toBe(3);
    for (const s of a) {
      const deck = categories.find((c) => c.name === s.deck)!;
      expect(locked.has(deck.id), s.deck).toBe(true);
      expect(deck.questions.some((q) => q.text === s.text), s.deck).toBe(true);
      expect(s.text.length).toBeGreaterThan(5);
    }
  });

  it("gives example cards in the app language, never Danish text in another language", () => {
    const danish = new Set(categories.flatMap((c) => c.questions.map((q) => q.text)));
    for (const s of paywallSamples(intlDecks, locked)) expect(danish.has(s.text), s.deck).toBe(false);
  });

  it("copes with no locked decks", () => {
    expect(paywallSamples(categories, new Set())).toEqual([]);
    expect(paywallDecks(categories, new Set())).toEqual([]);
  });
});

describe("the purchase texts of the apps (all 8 languages)", () => {
  it("exist for every app language, with the trial, the example heading, counts and the New Year note", async () => {
    expect(APP_LOCALE_CODES).toHaveLength(8);
    for (const code of APP_LOCALE_CODES) {
      const { iap } = await import(`../../locales/${code}/iap.ts`);
      expect(iap.sampleTitle, code).toBeTruthy();
      expect(iap.deckCount(34), code).toContain("34");
      expect(iap.trialLeft(3), code).toContain("3");
      expect(iap.trialLeft(1), code).not.toContain("1 1");
      expect(iap.trialDone, code).toBeTruthy();
      expect(iap.newYear, code).toBeTruthy();
      expect(iap.once, code).toBeTruthy();
      expect(iap.restore, code).toBeTruthy();
      expect(iap.lockedDeck("X"), code).toContain("X");
    }
  });

  it("has no dashes or arrows in the wording, and no price (the price comes from the store)", async () => {
    for (const code of APP_LOCALE_CODES) {
      const { iap } = await import(`../../locales/${code}/iap.ts`);
      const strings = [iap.sampleTitle, iap.newYear, iap.trialDone, iap.trialLeft(2), iap.trialLeft(1), iap.deckCount(5), iap.lockedDeck("X"), iap.locked.text];
      for (const s of strings) {
        expect(s, `${code}: ${s}`).not.toMatch(/[—→–]/);
        expect(s, `${code}: ${s}`).not.toMatch(/\d+\s?(kr|€|\$)|\bDKK\b/i);
      }
    }
  });
});
