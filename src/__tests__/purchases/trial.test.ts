import { beforeEach, describe, expect, it, vi } from "vitest";
import { addTrialCard, parseTrial, TRIAL_CARDS, trialExhausted, trialLeft, trialUsed, type TrialMap } from "@/purchases/trial";
import { getTrial, recordTrialCard, subscribeTrial } from "@/purchases/trialStore";
import { IAP_TRIAL_KEY } from "@/purchases/products";
import { DATA_PREFIX } from "@/purchases/grandfather";

describe("the trial cards (three per locked deck)", () => {
  it("gives three cards, and the fourth is where the purchase screen comes", () => {
    expect(TRIAL_CARDS).toBe(3);
    let map: TrialMap = {};
    for (const id of ["a", "b", "c"]) {
      expect(trialExhausted(map, "intimitet"), `before ${id}`).toBe(false);
      map = addTrialCard(map, "intimitet", id);
    }
    expect(trialUsed(map, "intimitet")).toBe(3);
    expect(trialLeft(map, "intimitet")).toBe(0);
    // The 4th card: the next press goes to the purchase screen
    expect(trialExhausted(map, "intimitet")).toBe(true);
  });

  it("counts a card once however often it is turned, and never past three", () => {
    let map: TrialMap = {};
    map = addTrialCard(map, "tak", "a");
    expect(addTrialCard(map, "tak", "a")).toBe(map);
    map = addTrialCard(addTrialCard(addTrialCard(map, "tak", "b"), "tak", "c"), "tak", "d");
    expect(map.tak).toEqual(["a", "b", "c"]);
  });

  it("is per deck: using up one deck leaves the others untouched", () => {
    const map = ["a", "b", "c"].reduce((m, id) => addTrialCard(m, "tak", id), {} as TrialMap);
    expect(trialExhausted(map, "tak")).toBe(true);
    expect(trialLeft(map, "fortid")).toBe(3);
  });

  it("reads a damaged save as nothing tried (the person never gets less than the trial)", () => {
    for (const raw of [null, "", "nope", "[]", "42", '{"tak":"x"}']) expect(trialUsed(parseTrial(raw), "tak"), String(raw)).toBe(0);
    expect(parseTrial('{"tak":["a","b","c","d"],"x":[1,"y"]}')).toEqual({ tak: ["a", "b", "c"], x: ["y"] });
  });

  it("is saved outside the grandfather data signal", () => {
    expect(IAP_TRIAL_KEY.startsWith(DATA_PREFIX)).toBe(false);
  });
});

describe("the saved trial (localStorage)", () => {
  beforeEach(() => window.localStorage.clear());

  it("saves a turned card, numbers it 1..3, and ignores a repeat", () => {
    expect(recordTrialCard("tak", "a")).toBe(1);
    expect(recordTrialCard("tak", "a")).toBeNull();
    expect(recordTrialCard("tak", "b")).toBe(2);
    expect(recordTrialCard("tak", "c")).toBe(3);
    expect(recordTrialCard("tak", "d")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(IAP_TRIAL_KEY)!)).toEqual({ tak: ["a", "b", "c"] });
    expect(trialExhausted(getTrial(), "tak")).toBe(true);
  });

  it("tells subscribers, and hands out the same object while nothing changes", () => {
    const listener = vi.fn();
    const off = subscribeTrial(listener);
    const before = getTrial();
    expect(getTrial()).toBe(before);
    recordTrialCard("fortid", "a");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getTrial()).not.toBe(before);
    off();
  });
});
