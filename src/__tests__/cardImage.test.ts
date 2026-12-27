import { describe, expect, it } from "vitest";
import { categories } from "@/data/categories";
import { fitText, imageFileName, wrapText, TEXT_BOX, TEXT_SIZE } from "@/lib/cardImage";
import { localeDecks } from "@/locales/en/decks";

/** Every character is 0.6 em wide: wider than the real typeface, so what fits here fits on the card */
const measureAt = (size: number) => (s: string) => Array.from(s).length * size * 0.6;
const words = (s: string) => s.split(/\s+/).filter(Boolean).join("");

describe("imageFileName", () => {
  const goodtalk = { name: "Goodtalk", lang: "en" };

  it("uses the deck id on snakkespil.dk, as before", () => {
    expect(imageFileName({ categoryId: "foerste-date", categoryName: "Første date" })).toBe("snakkespil-foerste-date.png");
  });

  it("uses the deck's own name in other languages, never the Danish id", () => {
    expect(imageFileName({ categoryId: "sjove", categoryName: "Funny" }, goodtalk)).toBe("goodtalk-funny.png");
    expect(imageFileName({ categoryId: "x", categoryName: " Crème & Café " }, goodtalk)).toBe("goodtalk-creme-cafe.png");
    expect(imageFileName({ categoryId: "sjove", categoryName: "?" }, goodtalk)).toBe("goodtalk-card.png");
  });

  it("gives every English deck a name of its own", () => {
    const names = Object.entries(localeDecks).map(([categoryId, d]) => imageFileName({ categoryId, categoryName: d.name }, goodtalk));
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(n).toMatch(/^goodtalk-[a-z0-9]+(-[a-z0-9]+)*\.png$/);
  });
});

describe("wrapText", () => {
  const ten = (s: string) => s.length;

  it("keeps a short text on one line", () => {
    expect(wrapText("Hej med", 10, ten)).toEqual({ lines: ["Hej med"], broken: false });
  });

  it("breaks between words and never exceeds the width", () => {
    expect(wrapText("aaaa bbbb cccc dddd", 10, ten).lines).toEqual(["aaaa bbbb", "cccc dddd"]);
  });

  it("breaks a word that is wider than the line and keeps every letter", () => {
    const { lines, broken } = wrapText("en abcdefghijklmnopqrstuvwxyz to", 10, ten);
    expect(broken).toBe(true);
    expect(lines).toEqual(["en", "abcdefghij", "klmnopqrst", "uvwxyz to"]);
  });

  it("treats line breaks and repeated spaces as one space", () => {
    expect(wrapText("  a\n\nb   c ", 10, ten).lines).toEqual(["a b c"]);
  });
});

describe("fitText", () => {
  const expectFits = (text: string) => {
    const fit = fitText(text, TEXT_BOX.width, TEXT_BOX.height, TEXT_SIZE, measureAt);
    expect(fit.lines.length * fit.lineHeight, text).toBeLessThanOrEqual(TEXT_BOX.height);
    for (const line of fit.lines) expect(measureAt(fit.size)(line), text).toBeLessThanOrEqual(TEXT_BOX.width);
    expect(fit.lines.join("").replace(/\s/g, ""), text).toBe(words(text));
    return fit;
  };

  it("uses the largest size for a short question", () => {
    expect(expectFits("Hvad gør dig glad?").size).toBe(TEXT_SIZE.max);
  });

  it("scales a very long question down without losing a word", () => {
    const fit = expectFits("Hvad ville du gøre, hvis du kunne begynde forfra i morgen? ".repeat(20));
    expect(fit.size).toBeLessThan(TEXT_SIZE.max);
  });

  it("shrinks before it breaks a long word", () => {
    const fit = expectFits("Familiesammenkomsterne?");
    expect(fit.lines).toHaveLength(1);
    expect(fit.size).toBeLessThan(TEXT_SIZE.max);
  });

  it("breaks a word without spaces that cannot fit at a readable size", () => {
    expect(expectFits("a".repeat(400)).lines.length).toBeGreaterThan(1);
  });

  it("fits every card in every deck", () => {
    for (const c of categories) for (const q of c.questions) expectFits(q.text);
  });
});
