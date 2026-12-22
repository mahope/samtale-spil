import { beforeEach, describe, expect, it, vi } from "vitest";
import { ALL_OPEN, FREE_DECK_IDS, isDeckLocked, LOCKED_DECK_IDS, type Unlocks } from "@/purchases/entitlements";

/** The pools ask src/purchases/runtime for the current unlocks; the tests set them here */
let unlocks: Unlocks = ALL_OPEN;
vi.mock("@/purchases/runtime", () => ({ currentUnlocks: () => unlocks, getPurchaseStore: () => null, startPurchases: () => {} }));

const { categories, getAllQuestions, getRandomQuestionFromAll, getRandomQuestionFromAllWithCustom, getTotalQuestionCount, playableCategories } =
  await import("@/data/categories");
const { dagensKortForDato, DAILY_DECKS } = await import("@/lib/dagensKort");
const { englishReminderCard } = await import("@/intl/app/reminders");
const { JUL_DECKS } = await import("@/lib/jul");
const { danishDateKey, tidligereDatoer } = await import("@/lib/dagDato");

const NEW_USER: Unlocks = { selling: true, owned: false, legacy: false };
const OLD_USER: Unlocks = { selling: true, owned: false, legacy: true };
const OWNER: Unlocks = { selling: true, owned: true, legacy: false };
const locked = (id: string) => isDeckLocked(id, NEW_USER);

beforeEach(() => {
  unlocks = ALL_OPEN;
});

describe("the mixed pools of a new user in the app", () => {
  beforeEach(() => {
    unlocks = NEW_USER;
  });

  it("playableCategories is the 16 free decks", () => {
    expect(playableCategories()).toHaveLength(16);
    expect(playableCategories().map(c => c.id).sort()).toEqual([...FREE_DECK_IDS].sort());
    expect(playableCategories().some((c) => locked(c.id))).toBe(false);
  });

  it("leaves out the 36 questions and keeps New Year", () => {
    const ids = playableCategories().map((c) => c.id);
    expect(ids).not.toContain("36-spoergsmaal");
    expect(ids).toContain("nytaar");
    expect(getAllQuestions().some((q) => q.id.startsWith("s36-"))).toBe(false);
    expect(getAllQuestions().some((q) => q.id.startsWith("nytaar-"))).toBe(true);
  });

  it("shuffle all holds no card from a paid deck, and the counts follow", () => {
    expect(getAllQuestions().some((q) => locked(q.categoryId))).toBe(false);
    const free = playableCategories().reduce((n, c) => n + c.questions.length, 0);
    expect(getTotalQuestionCount()).toBe(free);
    expect(getAllQuestions().map(q => q.id).sort()).toEqual(
      categories.filter(c => !locked(c.id)).flatMap(c => c.questions.map(q => q.id)).sort()
    );
    for (let i = 0; i < 400; i++) {
      expect(locked(getRandomQuestionFromAll()!.categoryId)).toBe(false);
      expect(locked(getRandomQuestionFromAllWithCustom([])!.categoryId)).toBe(false);
    }
  });

  it("the card of the day comes from free decks only, every day of a year", () => {
    for (const day of tidligereDatoer("2027-01-01", 366)) {
      const { c } = dagensKortForDato(day);
      expect([...DAILY_DECKS, "nytaar", ...JUL_DECKS]).toContain(c.id);
      expect(locked(c.id), `${day} ${c.id}`).toBe(false);
    }
  });

  it("the English reminder draws the same card as the Danish one, from the free decks", () => {
    const pool = [...DAILY_DECKS, "nytaar", ...JUL_DECKS].flatMap((id) => categories.find((c) => c.id === id)!.questions.filter((q) => q.depth !== "dyb")).map((q) => ({ id: q.id, text: q.text, deck: q.categoryId }));
    for (const day of tidligereDatoer("2027-01-01", 120)) {
      // 25 December is a Christmas card on the international sites only (src/lib/jul.ts)
      if (day.endsWith("12-25")) continue;
      const at = new Date(`${day}T10:00:00+01:00`);
      const card = englishReminderCard(at, "dag", pool);
      expect(card.url).toContain(encodeURIComponent(dagensKortForDato(danishDateKey(at)).q.id));
    }
  });
});

describe("owners, grandfathered users and websites keep every deck", () => {
  it.each([
    ["an owner", OWNER],
    ["a grandfathered user", OLD_USER],
    ["a website", ALL_OPEN],
  ])("%s has all decks in the pools", (_name, state) => {
    unlocks = state;
    expect(playableCategories()).toHaveLength(categories.length);
    expect(getAllQuestions().some((q) => (LOCKED_DECK_IDS as readonly string[]).includes(q.categoryId))).toBe(true);
    const days = tidligereDatoer("2027-01-01", 366).map((d) => dagensKortForDato(d).c.id);
    // the paid daily decks are drawn from again: tak, gode-nyheder, fortid, selvindsigt
    expect(days.some((id) => locked(id))).toBe(true);
  });

  it("the daily card on the websites is the card it always was", () => {
    unlocks = ALL_OPEN;
    const before = tidligereDatoer("2027-01-01", 30).map((d) => dagensKortForDato(d).q.id);
    unlocks = OLD_USER;
    expect(tidligereDatoer("2027-01-01", 30).map((d) => dagensKortForDato(d).q.id)).toEqual(before);
  });
});
