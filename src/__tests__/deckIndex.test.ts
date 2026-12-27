import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { categories } from "@/data/categories";
import { closingCards, deckCards } from "@/data/deckCards";
import { deckIndex } from "@/data/deckIndex";
import { TRAPPEN_DECKS } from "@/app/spil/trappen/grupper";
import { renderDeckIndex } from "../../scripts/deck-index";

describe("the index of the decks", () => {
  it("matches the cards (after a change: bun scripts/deck-index.ts)", () => {
    expect(readFileSync("src/data/deckIndex.ts", "utf8")).toBe(renderDeckIndex(categories));
  });

  it("knows every deck, its size and its deep cards", () => {
    expect(deckIndex.map((d) => d.id)).toEqual(categories.map((c) => c.id));
    for (const c of categories) {
      const deck = deckIndex.find((d) => d.id === c.id)!;
      expect(deck.name).toBe(c.name);
      expect(deck.count).toBe(c.questions.length);
      expect(deck.deep.split(" ").filter(Boolean)).toEqual(c.questions.filter((q) => q.depth === "dyb").map((q) => q.id));
    }
  });

  it("holds no question", () => {
    const source = readFileSync("src/data/deckIndex.ts", "utf8");
    for (const c of categories) for (const q of c.questions) expect(source.includes(q.text), q.id).toBe(false);
  });
});

describe("the decks a game page sends to the browser", () => {
  it("are the ones asked for, with all their cards", () => {
    expect(deckCards(TRAPPEN_DECKS).map((d) => d.id)).toEqual(TRAPPEN_DECKS);
    expect(deckCards(["parforhold"])[0].questions).toEqual(categories.find((c) => c.id === "parforhold")!.questions);
  });

  it("can be limited to one depth, and every run ends on a light card", () => {
    for (const deck of [...deckCards(["familie", "boern", "barndom"], "let"), closingCards()]) {
      expect(deck.questions.length).toBeGreaterThan(0);
      expect(deck.questions.every((q) => q.depth === "let")).toBe(true);
    }
  });

  // check-decks reads the scripts named in a page; these games are fetched later, so their source is checked here
  it("come from the page only: the games do not import the cards of every deck", () => {
    const files = ["src/components/SequenceGame.tsx", "src/app/spil/trappen/Trappen.tsx", "src/app/spil/trappen/grupper.ts", "src/app/spil/trappen/TrappenLoader.tsx", "src/app/spil/aftensmad/AftensmadLoader.tsx", "src/app/spil/aaret-der-gik/AaretLoader.tsx"];
    for (const file of files) expect(readFileSync(file, "utf8"), file).not.toMatch(/^import (?!type ).*"@\/data\/(categories|deckCards|questions\/.*)"/m);
  });

  it("fails on a deck that does not exist", () => {
    expect(() => deckCards(["findes-ikke"])).toThrow("Unknown deck");
  });
});
