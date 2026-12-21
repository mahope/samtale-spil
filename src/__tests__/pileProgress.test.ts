import { describe, expect, it } from "vitest";
import { pileDone, playedCount, resumeIds } from "@/lib/pileProgress";

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}-${i + 1}`);
const light = ids("let", 20);
const deep = ids("dyb", 5);
const pool = deep.map((id) => ({ id }));

describe("progress through a pile when the saved ids hold several depths", () => {
  // More saved ids than the pile has cards, but only two of them are in it
  const partly = [...light, ...deep.slice(0, 2)];

  it("counts the cards of the pile, each once", () => {
    expect(playedCount(pool, partly)).toBe(2);
    expect(playedCount(pool, ["dyb-1", "dyb-1"])).toBe(1);
  });

  it("keeps partial progress: not done, and opened again with every saved id", () => {
    expect(pileDone(pool, partly)).toBe(false);
    expect(resumeIds(pool, partly)).toEqual(partly);
  });

  it("starts over when every card of the pile is played", () => {
    expect(pileDone(pool, [...light, ...deep])).toBe(true);
    expect(resumeIds(pool, [...light, ...deep])).toEqual([]);
  });

  it("is never done when the pile is empty", () => {
    expect(pileDone([], light)).toBe(false);
  });
});
