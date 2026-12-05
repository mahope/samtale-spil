/**
 * Grandfathering: everyone who had 2.1.x installed keeps every deck, for good ("behold det du har").
 * 2.1.x left no install or version marker, so three signals are combined:
 *
 * (a) Data signal: any `samtale-spil-*` key in localStorage when 2.2.0 starts for the first time, read
 *     BEFORE 2.2.0 writes anything (takeDataSnapshot() runs when the module loads, ahead of hydration).
 *     Hole: someone who never drew a card has no keys; they have lost nothing.
 * (b) Native marker: the result is saved once in localStorage AND @capacitor/preferences, so a WebView
 *     clean-up does not take it away. `false` is never written over `true`.
 * (c) iOS only: RevenueCat's customerInfo.originalApplicationVersion (StoreKit's "original app
 *     version", the build number the user first got). An integer <= LAST_FREE_IOS_BUILD is a 2.1.x user.
 *     Android has no counterpart, so there (a) and (b) are all there is.
 *
 * Once a result has been saved, the data signal is ignored: 2.2.0 writes samtale-spil-* keys itself,
 * so on later starts they prove nothing. Only (c) can still turn `false` into `true`.
 *
 * Read errors: a doubtful result is not saved, the next start tries again, and meanwhile the person is
 * treated as legacy (we would rather unlock an old user for a moment than lock them out).
 */

/**
 * The highest iOS build that was released while everything was free: 2.1.2 is build 1369 (iOS build
 * number = 1000 + CI run, see .forgejo/workflows/ios.yml; checked in App Store Connect by the main
 * session). Every later build (1370 and up) is first released with the purchase.
 */
export const LAST_FREE_IOS_BUILD = 1369;

/** Everything 2.1.x stored lives under this prefix (src/constants/storage.ts and the games' own keys) */
export const DATA_PREFIX = "samtale-spil-";

export type DataSignal = "yes" | "no" | "error";

/** Minimal slice of window.localStorage */
export interface KeyListStorage {
  readonly length: number;
  key(index: number): string | null;
}

/** Looks for 2.1.x data. Call this before the app writes anything. */
export function takeDataSnapshot(storage: KeyListStorage | null): DataSignal {
  if (!storage) return "error";
  try {
    for (let i = 0; i < storage.length; i++) {
      if (storage.key(i)?.startsWith(DATA_PREFIX)) return "yes";
    }
    return "no";
  } catch {
    return "error";
  }
}

/** The build number from StoreKit as a whole number ("1369"), or null for anything else (sandbox says "1.0") */
export function iosBuildNumber(originalApplicationVersion: string | null | undefined): number | null {
  if (!originalApplicationVersion || !/^\d+$/.test(originalApplicationVersion.trim())) return null;
  return Number(originalApplicationVersion.trim());
}

export function isLegacyIosBuild(originalApplicationVersion: string | null | undefined): boolean {
  const build = iosBuildNumber(originalApplicationVersion);
  return build !== null && build <= LAST_FREE_IOS_BUILD;
}

/** A saved flag: true (legacy), false (checked, not legacy) or null (never checked or unreadable) */
export type StoredFlag = boolean | null;

/** Combines what several places have saved: true wins, then false, else null */
export function combineStored(flags: StoredFlag[]): StoredFlag {
  if (flags.includes(true)) return true;
  if (flags.includes(false)) return false;
  return null;
}

export interface LegacyDecision {
  legacy: boolean;
  /** Save `true`/`false` now (only when the result is certain and not already saved) */
  persist: boolean;
}

export function decideLegacy(input: { stored: StoredFlag; data: DataSignal; iosLegacy: boolean }): LegacyDecision {
  const { stored, data, iosLegacy } = input;
  if (stored === true) return { legacy: true, persist: false };
  if (stored === false) return iosLegacy ? { legacy: true, persist: true } : { legacy: false, persist: false };
  // Never checked: this is the first start of 2.2.0 (or the saved flag was lost)
  if (data === "yes" || iosLegacy) return { legacy: true, persist: true };
  if (data === "error") return { legacy: true, persist: false };
  return { legacy: false, persist: true };
}
