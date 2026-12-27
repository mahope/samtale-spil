/**
 * When the app may ask for a store review (the native in-app review sheet). Pure rules; the native
 * call and the saved state are in src/lib/review.ts. Asked at a good moment only: after the 3rd deck
 * played through, or on the 5th day of use. At most once every 60 days, and never right after the
 * purchase screen or a purchase.
 */
export const REVIEW_MIN_GAP_DAYS = 60;
export const REVIEW_AFTER_DECKS = 3;
export const REVIEW_AFTER_DAYS = 5;
/** Quiet time after the purchase screen was shown or a purchase made */
export const REVIEW_QUIET_AFTER_PURCHASE_HOURS = 48;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export interface ReviewState {
  /** When the sheet was last requested (ms since epoch), null = never */
  lastAskedAt: number | null;
  /** Decks played all the way through */
  decksCompleted: number;
  /** The distinct days (YYYY-MM-DD) the app was opened */
  daysUsed: string[];
  /** When the purchase screen was last shown or a purchase made, null = never */
  lastPurchaseUiAt: number | null;
}

export const EMPTY_REVIEW_STATE: ReviewState = { lastAskedAt: null, decksCompleted: 0, daysUsed: [], lastPurchaseUiAt: null };

export function shouldAskReview(state: ReviewState, now: number, native: boolean): boolean {
  if (!native) return false;
  if (state.lastAskedAt !== null && now - state.lastAskedAt < REVIEW_MIN_GAP_DAYS * DAY) return false;
  if (state.lastPurchaseUiAt !== null && now - state.lastPurchaseUiAt < REVIEW_QUIET_AFTER_PURCHASE_HOURS * HOUR) return false;
  return state.decksCompleted >= REVIEW_AFTER_DECKS || state.daysUsed.length >= REVIEW_AFTER_DAYS;
}

/** Reads the saved state; anything unreadable gives the empty state */
export function parseReviewState(raw: string | null): ReviewState {
  if (!raw) return { ...EMPTY_REVIEW_STATE, daysUsed: [] };
  try {
    const v = JSON.parse(raw) as Partial<ReviewState> | null;
    const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);
    return {
      lastAskedAt: num(v?.lastAskedAt),
      decksCompleted: Math.max(0, num(v?.decksCompleted) ?? 0),
      daysUsed: Array.isArray(v?.daysUsed) ? v.daysUsed.filter((d): d is string => typeof d === "string").slice(-30) : [],
      lastPurchaseUiAt: num(v?.lastPurchaseUiAt),
    };
  } catch {
    return { ...EMPTY_REVIEW_STATE, daysUsed: [] };
  }
}

/** YYYY-MM-DD in the phone's own time zone */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function withDayUsed(state: ReviewState, day: string): ReviewState {
  return state.daysUsed.includes(day) ? state : { ...state, daysUsed: [...state.daysUsed, day].slice(-30) };
}
