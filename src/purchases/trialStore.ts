/**
 * The trial cards (src/purchases/trial.ts) saved in localStorage, as a tiny external store so React
 * can subscribe (useSyncExternalStore). No "samtale-spil-" prefix: that prefix is the grandfather signal.
 */
import { IAP_TRIAL_KEY } from "./products";
import { addTrialCard, parseTrial, trialUsed, type TrialMap } from "./trial";

const EMPTY: TrialMap = {};
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cached: TrialMap = EMPTY;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(IAP_TRIAL_KEY);
  } catch {
    return null;
  }
}

export const serverTrial = (): TrialMap => EMPTY;

/** The saved map; the same object until the saved text changes */
export function getTrial(): TrialMap {
  if (typeof window === "undefined") return EMPTY;
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parseTrial(raw);
  }
  return cached;
}

export function subscribeTrial(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Saves a card turned face up in a locked deck. Returns which trial card it was (1..3), or null when
 * it changed nothing (the card was already counted, or the deck's cards are used up).
 */
export function recordTrialCard(deckId: string, cardId: string): number | null {
  const before = getTrial();
  const after = addTrialCard(before, deckId, cardId);
  if (after === before) return null;
  try {
    window.localStorage.setItem(IAP_TRIAL_KEY, JSON.stringify(after));
  } catch {
    // not saved: the person gets the trial again next time, never less
  }
  cachedRaw = undefined;
  listeners.forEach((l) => l());
  return trialUsed(after, deckId);
}
