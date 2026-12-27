/**
 * The app's one purchase store, reachable from plain functions too (pools, reminders). No hooks and no
 * "use client" here, so server code (the build, the websites) can import it: there it is simply "all open".
 * Importing this module takes the grandfather data snapshot (before the app writes anything), so
 * NativeBoot imports it first. On the websites `selling` is false: nothing is ever locked.
 */
import { Capacitor } from "@capacitor/core";
import { ALL_OPEN, type Unlocks } from "./entitlements";
import { ALLE } from "./products";
import { takeDataSnapshot } from "./grandfather";
import { notePurchaseUi } from "@/lib/review";
import { track } from "@/utils/track";
import { PURCHASE_EVENTS } from "./events";
import { createGateway, ENV_KEYS, storeKeyFor } from "./index";
import { createPurchaseStore, type AsyncKeyValue, type PurchaseStore, type SyncKeyValue } from "./store";

/** True only in the native apps' build (APP_BUILD=1); empty for websites and the 18+ app, so the rest is dead code there */
export const IS_APP_BUILD = process.env.APP_BUILD === "1";

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// Taken at module load: ahead of hydration, so before 2.2.0 writes a single key itself.
const DATA_SNAPSHOT = IS_APP_BUILD && typeof window !== "undefined" ? takeDataSnapshot(safeStorage()) : "error";

const localKv: SyncKeyValue = {
  get: (key) => window.localStorage.getItem(key),
  set: (key, value) => window.localStorage.setItem(key, value),
};

const prefsKv: AsyncKeyValue = {
  get: async (key) => (await (await import("@capacitor/preferences")).Preferences.get({ key })).value,
  set: async (key, value) => {
    await (await import("@capacitor/preferences")).Preferences.set({ key, value });
  },
};

let store: PurchaseStore | null = null;

/** The store, created on first use in the browser; null on the server and on websites */
export function getPurchaseStore(): PurchaseStore | null {
  // Written out so the bundler sees the constant: on websites everything below is dead code
  if (process.env.APP_BUILD !== "1") return null;
  if (typeof window === "undefined") return null;
  if (!store) {
    const platform = Capacitor.getPlatform();
    const native = Capacitor.isNativePlatform();
    store = createPurchaseStore({
      selling: native && storeKeyFor(platform, ENV_KEYS) !== null,
      platform,
      local: localKv,
      prefs: native ? prefsKv : null,
      data: DATA_SNAPSHOT,
      createGateway: () => createGateway(platform, ALLE),
      onEvent: (event, props) => {
        track(event, props);
        // No review request right after the purchase screen or a purchase (src/lib/review.ts)
        if (event === PURCHASE_EVENTS.bought) notePurchaseUi();
      },
    });
  }
  return store;
}

/** What is unlocked right now, for plain functions. Not reactive: components use useUnlocks(). */
export function currentUnlocks(): Unlocks {
  const s = getPurchaseStore();
  if (!s) return ALL_OPEN;
  const { selling, owned, legacy } = s.getState();
  return selling ? { selling, owned, legacy } : ALL_OPEN;
}

/** Start-up (NativeBoot): asks the store. Does nothing on websites. */
export function startPurchases() {
  void getPurchaseStore()?.start();
}
