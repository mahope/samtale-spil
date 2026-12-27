import { describe, expect, it } from "vitest";
import { categories } from "@/data/categories";
import { deckGroups } from "@/data/deckGroups";
import { ALL_OPEN, canOffer, FREE_DECK_IDS, isDeckLocked, LOCKED_DECK_IDS, openOnly, type Unlocks } from "@/purchases/entitlements";

const NEW_USER: Unlocks = { selling: true, owned: false, legacy: false };
const OWNER: Unlocks = { selling: true, owned: true, legacy: false };
const OLD_USER: Unlocks = { selling: true, owned: false, legacy: true };

describe("what is free and what is paid", () => {
  it("has 16 free and 22 paid decks that together are every deck in the app", () => {
    expect(FREE_DECK_IDS).toHaveLength(16);
    expect(LOCKED_DECK_IDS).toHaveLength(22);
    expect(new Set([...FREE_DECK_IDS, ...LOCKED_DECK_IDS]).size).toBe(38);
    // Every category of the app is classified exactly once, so a new deck cannot slip in unclassified
    expect([...FREE_DECK_IDS, ...LOCKED_DECK_IDS].sort()).toEqual(categories.map((c) => c.id).sort());
  });

  it("puts the shelves' decks in a group and classifies every one of them", () => {
    for (const id of deckGroups.flatMap((g) => g.decks)) {
      expect([...FREE_DECK_IDS, ...LOCKED_DECK_IDS], id).toContain(id);
    }
  });

  it("keeps the 18+ deck and the dares out of the lists (they are not in the app)", () => {
    for (const id of ["voksne", "udfordringer"]) {
      expect(FREE_DECK_IDS as readonly string[]).not.toContain(id);
      expect(LOCKED_DECK_IDS as readonly string[]).not.toContain(id);
    }
  });
});

describe("the two decks of 2.3.0", () => {
  it("locks the 36 questions in the app and keeps New Year free", () => {
    expect(LOCKED_DECK_IDS as readonly string[]).toContain("36-spoergsmaal");
    expect(FREE_DECK_IDS as readonly string[]).toContain("nytaar");
    expect(isDeckLocked("36-spoergsmaal", NEW_USER)).toBe(true);
    expect(isDeckLocked("nytaar", NEW_USER)).toBe(false);
  });

  it("opens the 36 questions on the websites, where nothing is locked", () => {
    expect(isDeckLocked("36-spoergsmaal", ALL_OPEN)).toBe(false);
    expect(isDeckLocked("nytaar", ALL_OPEN)).toBe(false);
  });

  it("opens the 36 questions for an owner", () => {
    expect(isDeckLocked("36-spoergsmaal", OWNER)).toBe(false);
  });
});

describe("isDeckLocked", () => {
  it("locks the paid decks for a new user and leaves the free ones open", () => {
    for (const id of LOCKED_DECK_IDS) expect(isDeckLocked(id, NEW_USER), id).toBe(true);
    for (const id of FREE_DECK_IDS) expect(isDeckLocked(id, NEW_USER), id).toBe(false);
  });

  it("opens everything for an owner and for a grandfathered user", () => {
    for (const id of LOCKED_DECK_IDS) {
      expect(isDeckLocked(id, OWNER), id).toBe(false);
      expect(isDeckLocked(id, OLD_USER), id).toBe(false);
    }
  });

  it("opens everything when the build does not sell (websites, no store key)", () => {
    for (const id of LOCKED_DECK_IDS) expect(isDeckLocked(id, ALL_OPEN), id).toBe(false);
    expect(canOffer(ALL_OPEN)).toBe(false);
  });

  it("offers the purchase only to someone who can still buy it", () => {
    expect(canOffer(NEW_USER)).toBe(true);
    expect(canOffer(OWNER)).toBe(false);
    expect(canOffer(OLD_USER)).toBe(false);
  });

  it("never locks a deck it does not know", () => {
    expect(isDeckLocked("egne", NEW_USER)).toBe(false);
    expect(isDeckLocked("blandet", NEW_USER)).toBe(false);
  });
});

describe("openOnly", () => {
  it("filters a pool down to the open decks", () => {
    const pool = [{ deck: "familie" }, { deck: "intimitet" }, { deck: "gilwell" }, { deck: "sjove" }];
    expect(openOnly(pool, (p) => p.deck, NEW_USER).map((p) => p.deck)).toEqual(["familie", "sjove"]);
    expect(openOnly(pool, (p) => p.deck, OWNER)).toHaveLength(4);
  });
});
