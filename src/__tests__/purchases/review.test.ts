import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  dayKey,
  EMPTY_REVIEW_STATE,
  parseReviewState,
  REVIEW_AFTER_DAYS,
  REVIEW_AFTER_DECKS,
  REVIEW_MIN_GAP_DAYS,
  REVIEW_QUIET_AFTER_PURCHASE_HOURS,
  shouldAskReview,
  withDayUsed,
  type ReviewState,
} from "@/purchases/reviewRules";

const DAY = 24 * 3_600_000;
const NOW = Date.UTC(2027, 1, 10, 18, 0);
const happy: ReviewState = { ...EMPTY_REVIEW_STATE, decksCompleted: REVIEW_AFTER_DECKS };

describe("when the app may ask for a review", () => {
  it("waits for a good moment: 3 decks played through, or 5 days of use", () => {
    expect(shouldAskReview(EMPTY_REVIEW_STATE, NOW, true)).toBe(false);
    expect(shouldAskReview({ ...EMPTY_REVIEW_STATE, decksCompleted: REVIEW_AFTER_DECKS - 1 }, NOW, true)).toBe(false);
    expect(shouldAskReview(happy, NOW, true)).toBe(true);
    const fiveDays = ["2027-02-01", "2027-02-02", "2027-02-04", "2027-02-07", "2027-02-10"];
    expect(fiveDays).toHaveLength(REVIEW_AFTER_DAYS);
    expect(shouldAskReview({ ...EMPTY_REVIEW_STATE, daysUsed: fiveDays }, NOW, true)).toBe(true);
    expect(shouldAskReview({ ...EMPTY_REVIEW_STATE, daysUsed: fiveDays.slice(1) }, NOW, true)).toBe(false);
  });

  it("asks at most once every 60 days", () => {
    expect(REVIEW_MIN_GAP_DAYS).toBe(60);
    expect(shouldAskReview({ ...happy, lastAskedAt: NOW - 59 * DAY }, NOW, true)).toBe(false);
    expect(shouldAskReview({ ...happy, lastAskedAt: NOW - 60 * DAY }, NOW, true)).toBe(true);
    expect(shouldAskReview({ ...happy, lastAskedAt: NOW - 1000 }, NOW, true)).toBe(false);
  });

  it("never asks right after the purchase screen or a purchase", () => {
    const hour = 3_600_000;
    expect(shouldAskReview({ ...happy, lastPurchaseUiAt: NOW - 5 * 60_000 }, NOW, true)).toBe(false);
    expect(shouldAskReview({ ...happy, lastPurchaseUiAt: NOW - (REVIEW_QUIET_AFTER_PURCHASE_HOURS - 1) * hour }, NOW, true)).toBe(false);
    expect(shouldAskReview({ ...happy, lastPurchaseUiAt: NOW - REVIEW_QUIET_AFTER_PURCHASE_HOURS * hour }, NOW, true)).toBe(true);
  });

  it("never asks on the web", () => {
    expect(shouldAskReview(happy, NOW, false)).toBe(false);
  });

  it("reads a damaged save as empty, and keeps days as plain strings", () => {
    for (const raw of [null, "", "nope", "[]"]) expect(parseReviewState(raw), String(raw)).toEqual(EMPTY_REVIEW_STATE);
    expect(parseReviewState('{"decksCompleted":-4,"daysUsed":["2027-01-01",7]}')).toEqual({ ...EMPTY_REVIEW_STATE, daysUsed: ["2027-01-01"] });
  });

  it("counts a day once", () => {
    const s = withDayUsed(withDayUsed(EMPTY_REVIEW_STATE, "2027-02-01"), "2027-02-01");
    expect(s.daysUsed).toEqual(["2027-02-01"]);
    expect(dayKey(new Date(2027, 0, 6, 23, 59))).toBe("2027-01-06");
  });
});

describe("src/lib/review.ts (the native call)", () => {
  const isNative = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    window.localStorage.clear();
    isNative.mockReset();
    vi.doMock("@/lib/platform", () => ({ isNative: () => isNative() }));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock("@/lib/platform");
  });

  async function load() {
    return import("@/lib/review");
  }
  const save = (state: Partial<ReviewState>) => window.localStorage.setItem("snakkespil-review", JSON.stringify({ ...EMPTY_REVIEW_STATE, ...state }));

  it("cannot be called on the web: the sheet is never requested, nothing is saved", async () => {
    vi.stubEnv("APP_BUILD", "");
    isNative.mockReturnValue(false);
    const review = await load();
    save({ decksCompleted: 9 });
    const request = vi.fn();
    expect(await review.maybeAskReview(NOW, request)).toBe(false);
    review.noteAppDay();
    review.notePurchaseUi();
    expect(request).not.toHaveBeenCalled();
    expect(JSON.parse(window.localStorage.getItem("snakkespil-review")!)).toEqual({ ...EMPTY_REVIEW_STATE, decksCompleted: 9 });
  });

  it("is not called in a native build that is not the apps' build either (the browser, even with the bridge)", async () => {
    vi.stubEnv("APP_BUILD", "");
    isNative.mockReturnValue(true);
    const review = await load();
    save({ decksCompleted: 9 });
    const request = vi.fn();
    expect(await review.maybeAskReview(NOW, request)).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it("asks in the app when the rules allow it, reports anmeldelse_spurgt, and remembers the day", async () => {
    vi.stubEnv("APP_BUILD", "1");
    isNative.mockReturnValue(true);
    const track = vi.fn();
    (window as unknown as { umami: { track: typeof track } }).umami = { track };
    const review = await load();
    save({ decksCompleted: 3 });
    const request = vi.fn(async () => {});
    expect(await review.maybeAskReview(NOW, request)).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
    expect(track.mock.calls.map((c) => c[0])).toEqual(["anmeldelse_spurgt"]);
    expect(JSON.parse(window.localStorage.getItem("snakkespil-review")!).lastAskedAt).toBe(NOW);
    // 59 days later: not again
    expect(await review.maybeAskReview(NOW + 59 * DAY, request)).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledTimes(1);
    delete (window as { umami?: unknown }).umami;
  });

  it("does not ask right after the purchase screen was shown or a purchase made", async () => {
    vi.stubEnv("APP_BUILD", "1");
    isNative.mockReturnValue(true);
    const review = await load();
    save({ decksCompleted: 3 });
    review.notePurchaseUi(NOW - 60_000);
    const request = vi.fn(async () => {});
    expect(await review.maybeAskReview(NOW, request)).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it("counts days of use and decks played through in the app", async () => {
    vi.stubEnv("APP_BUILD", "1");
    isNative.mockReturnValue(true);
    vi.useFakeTimers();
    const review = await load();
    review.noteAppDay(new Date(2027, 1, 1));
    review.noteAppDay(new Date(2027, 1, 1));
    review.noteAppDay(new Date(2027, 1, 2));
    review.noteDeckCompleted(60_000);
    const state = JSON.parse(window.localStorage.getItem("snakkespil-review")!);
    expect(state.daysUsed).toEqual(["2027-02-01", "2027-02-02"]);
    expect(state.decksCompleted).toBe(1);
    vi.clearAllTimers();
    vi.useRealTimers();
  });
});
