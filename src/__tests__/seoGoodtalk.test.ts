import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { localeGames } from "@/locales/en/games";
import { localeDecks } from "@/locales/en/decks";
import { POPULAR_DECKS } from "@/intl/popularDecks";
import { cardGroups } from "@/intl/cardGroups";
import { collectionPage, jsonLdString, webApplication, websiteGraph } from "@/lib/jsonLd";
import { questionsLanguages, SITES } from "@/locales/sites";

// "@/locale/*" is Danish in the tests, so the English pages are rebuilt from the English data
const enGames = Object.values(localeGames).map((g) => ({
  ...g,
  cards: Object.entries(g.kort).map(([id, text]) => ({ id, text, categoryId: "x", depth: "let" as const })),
}));
const enGame = (slug: string) => enGames.find((g) => g.slug === slug)!;

describe("Goodtalk SEO (issue #130)", () => {
  it("groups the fun challenges under four search-matching H2s, each card once", () => {
    const game = enGame("fun-challenges");
    const groups = cardGroups(game);
    expect(groups.map((g) => g.heading)).toEqual([
      "Creative challenges for adults",
      "Active games for adults",
      "Storytelling challenges",
      "Fun tasks for adults at a party",
    ]);
    const ids = groups.flatMap((g) => g.cards.map((c) => c.id));
    expect(ids.length).toBe(game.cards.length);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("never lets a section name a card the page does not have", () => {
    for (const g of enGames) {
      if (!g.sections) continue;
      const have = new Set(g.cards.map((c) => c.id));
      for (const s of g.sections) for (const id of s.cardIds) expect(have.has(id), `${g.slug}: ${id}`).toBe(true);
      const listed = g.sections.flatMap((s) => s.cardIds);
      expect(new Set(listed).size, g.slug).toBe(listed.length);
      expect(listed.length, g.slug).toBe(g.cards.length);
    }
  });

  it("numbers cards continuously across sections", () => {
    const groups = cardGroups(enGame("fun-challenges"));
    let n = 0;
    for (const g of groups) {
      expect(g.offset).toBe(n);
      n += g.cards.length + g.more.length;
    }
  });

  it("lists as many different ideas as the website title, description, heading and intro promise", () => {
    const game = enGame("fun-challenges");
    const ideas = cardGroups(game).flatMap((g) => [...g.cards.map((c) => c.text), ...g.more]);
    expect(ideas.length).toBe(100);
    expect(new Set(ideas).size).toBe(ideas.length);
    for (const text of Object.values(game.web!)) expect(text).toContain(String(ideas.length));
    expect(game.web!.intro).toContain(`${game.cards.length} of them are also cards`);
    expect(game.web!.seoTitle.length).toBeLessThanOrEqual(60);
  });

  it("links the popular decks to decks that exist", () => {
    expect(POPULAR_DECKS.length).toBe(5);
    for (const p of POPULAR_DECKS) expect(Object.values(localeDecks).some((d) => d.slug === p.slug), p.slug).toBe(true);
  });

  it("points the English question hub and the Danish one at each other", () => {
    expect(questionsLanguages).toEqual({ da: `${SITES.da}/spoergsmaal/`, en: `${SITES.en}/questions/` });
    const en = readFileSync(join(__dirname, "../app/questions/page.intl.tsx"), "utf8");
    const da = readFileSync(join(__dirname, "../app/spoergsmaal/page.tsx"), "utf8");
    expect(en).toContain("languages: questionsLanguages");
    expect(da).toContain("languages: questionsLanguages");
  });

  it("escapes '<' so a card text cannot close the script tag", () => {
    expect(jsonLdString({ a: "</script><b>" })).not.toContain("<");
  });

  it("builds the structured data types the pages need", () => {
    const site = websiteGraph("en")["@graph"].map((n) => n["@type"]);
    expect(site).toEqual(["WebSite", "Organization"]);
    expect(webApplication("x", "/play/", "d", "en")["@type"]).toBe("WebApplication");
    const hub = collectionPage("n", "/questions/", "d", [{ name: "a", path: "/questions/a/" }]);
    expect(hub.mainEntity.itemListElement[0].position).toBe(1);
  });

  it("puts JSON-LD on the home page and every tool page", () => {
    for (const f of ["page.intl.tsx", "play/page.intl.tsx", "question-generator/page.intl.tsx", "daily-question/page.intl.tsx", "print/page.intl.tsx", "questions/page.intl.tsx", "games/page.intl.tsx"]) {
      expect(readFileSync(join(__dirname, "../app", f), "utf8"), f).toContain("application/ld+json");
    }
  });
});
