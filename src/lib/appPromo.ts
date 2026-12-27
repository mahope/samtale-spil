/**
 * State behind the website's two app prompts (AppBanner, AppNudge), kept in plain functions so the
 * rules are testable. Websites only: the app build never shows them (SHOW_APP_PROMO).
 */

/** Closing the banner: do not show it again for 30 days */
export const BANNER_KEY = "samtale-spil-app-banner";
export const BANNER_PAUSE_MS = 30 * 24 * 60 * 60 * 1000;

/** The box after ten cards: when it was last shown (localStorage) and how many cards this session has turned (sessionStorage) */
export const NUDGE_KEY = "samtale-spil-app-nudge";
export const NUDGE_COUNT_KEY = "samtale-spil-app-nudge-kort";
export const NUDGE_AFTER_CARDS = 10;
export const NUDGE_PAUSE_MS = 7 * 24 * 60 * 60 * 1000;
/** Window event: the tenth card was turned and the box may be shown */
export const NUDGE_EVENT = "samtale-spil-app-nudge";

type Store = Pick<Storage, "getItem" | "setItem">;

function read(store: Store | null, key: string): string | null {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(store: Store | null, key: string, value: string): void {
  try {
    store?.setItem(key, value);
  } catch {
    // private mode or full storage: the prompt then simply comes back next time
  }
}

/** True while `key` holds a timestamp younger than `pauseMs` */
export function isPaused(key: string, pauseMs: number, now = Date.now(), store: Store | null = safeLocal()): boolean {
  const at = Number(read(store, key));
  return Number.isFinite(at) && at > 0 && now - at < pauseMs;
}

export function pause(key: string, now = Date.now(), store: Store | null = safeLocal()): void {
  write(store, key, String(now));
}

function safeLocal(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function safeSession(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Counts one turned card. Returns true exactly once: on the tenth card of the session, if the box has
 * not been shown in the last 7 days. The time is stored when the box is shown, so closing it is not needed
 * for the pause.
 */
export function registerCardTurn(now = Date.now(), session: Store | null = safeSession(), local: Store | null = safeLocal()): boolean {
  const count = cardsTurned(session) + 1;
  write(session, NUDGE_COUNT_KEY, String(count));
  if (count !== NUDGE_AFTER_CARDS) return false;
  if (isPaused(NUDGE_KEY, NUDGE_PAUSE_MS, now, local)) return false;
  pause(NUDGE_KEY, now, local);
  return true;
}

const turnListeners = new Set<() => void>();

/** Cards turned in this session, in any game */
export function cardsTurned(session: Store | null = safeSession()): number {
  return Number(read(session, NUDGE_COUNT_KEY)) || 0;
}

export function subscribeCardTurns(listener: () => void): () => void {
  turnListeners.add(listener);
  return () => void turnListeners.delete(listener);
}

/** Called when a card is turned for the first time: tells AppNudge to show itself on the tenth. */
export function cardTurned(): void {
  if (typeof window === "undefined") return;
  if (registerCardTurn()) window.dispatchEvent(new Event(NUDGE_EVENT));
  turnListeners.forEach((l) => l());
}
