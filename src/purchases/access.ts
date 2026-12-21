"use client";

/** React hooks over the purchase store (src/purchases/runtime.ts). On websites and without a store key everything is open. */
import { useFeed } from "@/feed/useFeed";
import { useCallback, useSyncExternalStore } from "react";
import { ALL_OPEN, isDeckLocked, type Unlocks } from "./entitlements";
import { getPurchaseStore } from "./runtime";
import { INITIAL_STATE, type PurchaseState } from "./store";

export { currentUnlocks, getPurchaseStore, startPurchases } from "./runtime";

const SERVER_STATE: PurchaseState = { ...INITIAL_STATE };
const noSubscribe = () => () => {};

export function usePurchaseState(): PurchaseState {
  const s = getPurchaseStore();
  return useSyncExternalStore(s ? s.subscribe : noSubscribe, s ? s.getState : () => SERVER_STATE, () => SERVER_STATE);
}

/** What is unlocked right now */
export function useUnlocks(): Unlocks {
  const { selling, owned, legacy } = usePurchaseState();
  return stableUnlocks(selling, owned, legacy);
}

const cache = new Map<string, Unlocks>();
function stableUnlocks(selling: boolean, owned: boolean, legacy: boolean): Unlocks {
  if (!selling) return ALL_OPEN;
  const key = `${owned ? 1 : 0}${legacy ? 1 : 0}`;
  let u = cache.get(key);
  if (!u) {
    u = { selling: true, owned, legacy };
    cache.set(key, u);
  }
  return u;
}

/** The lock check for one deck, re-evaluated when the purchase state changes */
export function useIsDeckLocked(): (deckId: string) => boolean {
  const unlocks = useUnlocks();
  const feed = useFeed();
  return useCallback((deckId: string) => isDeckLocked(deckId, unlocks, feed), [unlocks, feed]);
}
