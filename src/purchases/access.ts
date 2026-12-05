"use client";

/**
 * The app's one purchase store and how components and plain functions reach it.
 * Importing this module takes the grandfather data snapshot (before the app writes anything), so
 * NativeBoot imports it first. On the websites `selling` is false: no hook ever locks anything.
 */
import { useCallback, useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";
import { ALL_OPEN, isDeckLocked, type Unlocks } from "./entitlements";
import { takeDataSnapshot } from "./grandfather";
import { createGateway, ENV_KEYS, storeKeyFor } from "./index";
import { createPurchaseStore, INITIAL_STATE, type AsyncKeyValue, type PurchaseState, type PurchaseStore, type SyncKeyValue } from "./store";

const IS_APP = process.env.APP_BUILD === "1";

// Taken at module load: ahead of hydration, so before 2.2.0 writes a single key itself.
const DATA_SNAPSHOT = IS_APP && typeof window !== "undefined" ? takeDataSnapshot(safeStorage()) : "error";

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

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

const SERVER_STATE: PurchaseState = { ...INITIAL_STATE };

let store: PurchaseStore | null = null;

/** The store, created on first use in the browser; null on the server and on websites */
export function getPurchaseStore(): PurchaseStore | null {
  if (!IS_APP || typeof window === "undefined") return null;
  if (!store) {
    const platform = Capacitor.getPlatform();
    const native = Capacitor.isNativePlatform();
    store = createPurchaseStore({
      selling: native && storeKeyFor(platform, ENV_KEYS) !== null,
      platform,
      local: localKv,
      prefs: native ? prefsKv : null,
      data: DATA_SNAPSHOT,
      createGateway: () => createGateway(platform),
    });
  }
  return store;
}

const noSubscribe = () => () => {};

export function usePurchaseState(): PurchaseState {
  const s = getPurchaseStore();
  return useSyncExternalStore(s ? s.subscribe : noSubscribe, s ? s.getState : () => SERVER_STATE, () => SERVER_STATE);
}

/** What is unlocked right now. On websites and without a store key everything is open. */
export function useUnlocks(): Unlocks {
  const { selling, owned, legacy } = usePurchaseState();
  return selling ? { selling, owned, legacy } : ALL_OPEN;
}

/** The lock check for one deck, re-evaluated when the purchase state changes */
export function useIsDeckLocked(): (deckId: string) => boolean {
  const unlocks = useUnlocks();
  const { selling, owned, legacy } = unlocks;
  return useCallback((deckId: string) => isDeckLocked(deckId, { selling, owned, legacy }), [selling, owned, legacy]);
}

/** The current unlocks for plain functions (pools, reminders). Not reactive: components use useUnlocks. */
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
