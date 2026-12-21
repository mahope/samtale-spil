/**
 * Asks for a store review with the native in-app sheet (@capacitor-community/in-app-review), in the
 * apps only. Websites never reach the plugin: every entry point returns at once unless this is a native
 * app build, and the import is behind that check, so the websites' bundles do not contain it.
 * The rules (when it is allowed) are in src/purchases/reviewRules.ts.
 */
import { isNative } from "@/lib/platform";
import { PURCHASE_EVENTS } from "@/purchases/events";
import { track } from "@/utils/track";
import { dayKey, parseReviewState, shouldAskReview, withDayUsed, type ReviewState } from "@/purchases/reviewRules";

export const REVIEW_KEY = "snakkespil-review";

/** The native call, injectable for tests */
export type RequestReview = () => Promise<void>;

const requestNative: RequestReview = async () => {
  // Written out so the websites drop the import (and the plugin chunk) at build time: on websites
  // APP_BUILD is empty, this branch is dead code and the bundler leaves the plugin out
  if (process.env.APP_BUILD === "1") {
    const { InAppReview } = await import("@capacitor-community/in-app-review");
    await InAppReview.requestReview();
    return;
  }
  throw new Error("the review sheet exists in the apps only");
};

const inApp = () => process.env.APP_BUILD === "1" && isNative();

function load(): ReviewState {
  try {
    return parseReviewState(window.localStorage.getItem(REVIEW_KEY));
  } catch {
    return parseReviewState(null);
  }
}

function save(state: ReviewState) {
  try {
    window.localStorage.setItem(REVIEW_KEY, JSON.stringify(state));
  } catch {
    // a review nudge is a convenience only
  }
}

/** Counts this day as a day of use (app start) */
export function noteAppDay(now: Date = new Date()) {
  if (!inApp()) return;
  save(withDayUsed(load(), dayKey(now)));
}

/** The purchase screen was shown or a purchase made: no review request for a while */
export function notePurchaseUi(now: number = Date.now()) {
  if (!inApp()) return;
  save({ ...load(), lastPurchaseUiAt: now });
}

/** Asks if the rules allow it. Returns whether the sheet was requested. */
export async function maybeAskReview(now: number = Date.now(), request: RequestReview = requestNative): Promise<boolean> {
  if (!inApp()) return false;
  const state = load();
  if (!shouldAskReview(state, now, true)) return false;
  // Saved before the call: if the sheet crashes or is slow, the 60 days still count
  save({ ...state, lastAskedAt: now });
  try {
    await request();
    track(PURCHASE_EVENTS.reviewAsked);
    return true;
  } catch {
    return false;
  }
}

/** A deck was played all the way through: the good moment to ask, a few seconds after the celebration starts */
export function noteDeckCompleted(delayMs = 4000) {
  if (!inApp()) return;
  const state = load();
  save({ ...state, decksCompleted: state.decksCompleted + 1 });
  setTimeout(() => void maybeAskReview(), delayMs);
}
