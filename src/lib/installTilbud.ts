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

export type InstallKind = "android" | "ios";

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
  iosSafari: boolean;
}

/** Which version of the card to show, or null for none */
export function installOffer(c: InstallContext): InstallKind | null {
  if (c.standalone || c.native || c.appShell || c.paused) return null;
  if (c.cards < INSTALL_AFTER_CARDS || c.cards >= NUDGE_AFTER_CARDS) return null;
  if (c.hasPrompt) return "android";
  return c.iosSafari ? "ios" : null;
}

/**
 * Safari on iPhone and iPad (iPadOS calls itself a Mac, but has touch). Other iOS browsers and the
 * browsers inside apps have no "Version/", or add their own name.
 */
export function isIosSafari(userAgent: string, maxTouchPoints: number): boolean {
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  return ios && /Version\/.*Safari\//.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|Ddg\//.test(userAgent);
}

/** The same decision, read from the browser */
export function currentInstallOffer(cards: number, hasPrompt: boolean, now = Date.now()): InstallKind | null {
  if (typeof window === "undefined") return null;
  return installOffer({
    cards,
    standalone:
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    native: isNative(),
    appShell: document.documentElement.dataset.shell === "app",
    paused: isPaused(INSTALL_KEY, INSTALL_PAUSE_MS, now),
    hasPrompt,
    iosSafari: isIosSafari(navigator.userAgent, navigator.maxTouchPoints),
  });
}

export const pauseInstallOffer = (now = Date.now()) => pause(INSTALL_KEY, now);
