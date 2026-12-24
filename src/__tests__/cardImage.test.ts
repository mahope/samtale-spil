import { describe, expect, it } from "vitest";
import { categories } from "@/data/categories";
import { fitText, wrapText, TEXT_BOX, TEXT_SIZE } from "@/lib/cardImage";

/** Every character is 0.6 em wide: wider than the real typeface, so what fits here fits on the card */
const measureAt = (size: number) => (s: string) => Array.from(s).length * size * 0.6;
const words = (s: string) => s.split(/\s+/).filter(Boolean).join("");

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
