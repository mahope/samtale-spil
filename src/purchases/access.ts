"use client";

/** React hooks over the purchase store (src/purchases/runtime.ts). On websites and without a store key everything is open. */
import { useFeed } from "@/feed/useFeed";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { track } from "@/utils/track";
import { ALL_OPEN, isDeckLocked, type Unlocks } from "./entitlements";
import { PURCHASE_EVENTS } from "./events";
import { getPurchaseStore } from "./runtime";
import { INITIAL_STATE, type PurchaseState } from "./store";
import { trialAllows, trialExhausted, trialLeft, trialUsed } from "./trial";
import { getTrial, recordTrialCard, serverTrial, subscribeTrial } from "./trialStore";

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

/**
 * The free trial cards of one locked deck ("Prøv tre kort"). `record(cardId)` is called when a card is
 * turned face up in a deck that is locked; `exhausted` means the next card needs the purchase.
 */
export function useDeckTrial(deckId: string) {
  const map = useSyncExternalStore(subscribeTrial, getTrial, serverTrial);
  const record = useCallback(
    (cardId: string) => {
      const nr = recordTrialCard(deckId, cardId);
      if (nr !== null) track(PURCHASE_EVENTS.trialCard, { bunke: deckId, nr });
    },
    [deckId]
  );
  return useMemo(
    () => ({
      used: trialUsed(map, deckId),
      left: trialLeft(map, deckId),
      exhausted: trialExhausted(map, deckId),
      canTurn: (cardId: string) => trialAllows(map, deckId, cardId),
      record,
    }),
    [map, deckId, record]
  );
}

/** Reports that a locked deck was opened (its trial cards or the lock screen), once per opening */
export function useLockedDeckOpened(deckId: string, locked: boolean) {
  useEffect(() => {
    if (locked) track(PURCHASE_EVENTS.lockedDeckOpened, { bunke: deckId });
  }, [deckId, locked]);
}

/** The lock check for one deck, re-evaluated when the purchase state changes */
export function useIsDeckLocked(): (deckId: string) => boolean {
  const unlocks = useUnlocks();
  const feed = useFeed();
  return useCallback((deckId: string) => isDeckLocked(deckId, unlocks, feed), [unlocks, feed]);
}
