import { NUDGE_AFTER_CARDS, isPaused, pause } from "@/lib/appPromo";
import { isNative } from "@/lib/platform";

/**
 * Rules for the small "save to home screen" card on the websites' game screens (issue #96).
 * It belongs to cards three to nine of a session: from the tenth card the store box (AppNudge) has
 * the turn, so the two are never on the screen together.
 */
export const INSTALL_KEY = "samtale-spil-install-dismissed";
export const INSTALL_PAUSE_MS = 30 * 24 * 60 * 60 * 1000;
export const INSTALL_AFTER_CARDS = 3;

export interface InstallContext {
  /** Cards turned in this session, in any game */
  cards: number;
  standalone: boolean;
  native: boolean;
  /** An app shell, also the 18+ app, which is built without APP_BUILD */
  appShell: boolean;
  /** Dismissed less than 30 days ago */
  paused: boolean;
  /** The browser has handed over a beforeinstallprompt event (Android) */
  hasPrompt: boolean;
}

/**
 * Whether to show the card. Android only: Safari on iPhone and iPad has no install event, and its own
 * Smart App Banner already points to the app there.
 */
export function installOffer(c: InstallContext): boolean {
  if (c.standalone || c.native || c.appShell || c.paused || !c.hasPrompt) return false;
  return c.cards >= INSTALL_AFTER_CARDS && c.cards < NUDGE_AFTER_CARDS;
}

/** The same decision, read from the browser */
export function currentInstallOffer(cards: number, hasPrompt: boolean, now = Date.now()): boolean {
  if (typeof window === "undefined") return false;
  return installOffer({
    cards,
    standalone: window.matchMedia("(display-mode: standalone)").matches,
    native: isNative(),
    appShell: document.documentElement.dataset.shell === "app",
    paused: isPaused(INSTALL_KEY, INSTALL_PAUSE_MS, now),
    hasPrompt,
  });
}

export const pauseInstallOffer = (now = Date.now()) => pause(INSTALL_KEY, now);
