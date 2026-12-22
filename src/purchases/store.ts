import { ALL_OPEN, isDeckLocked, type Unlocks } from "./entitlements";
import { PURCHASE_EVENTS, type PurchaseEventSink } from "./events";
import { reconcileOwned, type PurchaseGateway, type PurchaseOutcome } from "./gateway";
import { combineStored, decideLegacy, isLegacyIosBuild, type DataSignal, type StoredFlag } from "./grandfather";
import { IAP_LEGACY_KEY, IAP_OWNED_KEY } from "./products";

/** What the purchase window tells the person after an attempt. The window turns the code into text in the app's language. */
export type PurchaseNotice = "cancelled" | "pending" | "failed" | "unavailable" | "restored" | "nothing-to-restore" | "restore-failed" | "purchased";

export interface PurchaseState extends Unlocks {
  /** The store has been asked (ownership known); false while the app starts */
  ready: boolean;
  price: string | null;
  busy: "none" | "buying" | "restoring";
  notice: PurchaseNotice | null;
}

export const INITIAL_STATE: PurchaseState = { ...ALL_OPEN, ready: false, price: null, busy: "none", notice: null };

/** Sync key-value storage (localStorage). May throw. */
export interface SyncKeyValue {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

/** Async key-value storage (@capacitor/preferences on the phone). May reject. */
export interface AsyncKeyValue {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export interface StoreDeps {
  /** A native app with a store key for this platform: only then anything is locked */
  selling: boolean;
  platform: string;
  local: SyncKeyValue;
  prefs: AsyncKeyValue | null;
  /** What takeDataSnapshot() saw before the app wrote anything */
  data: DataSignal;
  createGateway: () => Promise<PurchaseGateway>;
  /** Analytics for the purchase funnel (src/purchases/events.ts); optional, tests leave it out */
  onEvent?: PurchaseEventSink;
}

/** The word an outcome gets in the analytics */
const OUTCOME_WORD: Record<Exclude<PurchaseOutcome, "purchased">, string> = {
  cancelled: "afbrudt",
  pending: "afventer",
  failed: "fejlet",
  unavailable: "utilgængelig",
};

const flagOf = (raw: string | null): StoredFlag => (raw === "1" ? true : raw === "0" ? false : null);

function readLocal(local: SyncKeyValue, key: string): string | null {
  try {
    return local.get(key);
  } catch {
    return null;
  }
}

export function createPurchaseStore(deps: StoreDeps) {
  const listeners = new Set<() => void>();
  let started = false;
  let gateway: PurchaseGateway | null = null;

  // The synchronous part: the saved flag, the cached purchase and the data snapshot decide at once, so
  // the first screen is already right for a grandfathered or paying person.
  const localFlag = flagOf(readLocal(deps.local, IAP_LEGACY_KEY));
  let prefsFlag: StoredFlag = null;
  let iosLegacy = false;
  const first = decideLegacy({ stored: combineStored([localFlag]), data: deps.data, iosLegacy });
  let state: PurchaseState = {
    ...INITIAL_STATE,
    selling: deps.selling,
    legacy: first.legacy,
    owned: readLocal(deps.local, IAP_OWNED_KEY) === "1",
  };
  let flagWritten: StoredFlag = combineStored([localFlag]);

  const emit: PurchaseEventSink = (event, props) => {
    try {
      deps.onEvent?.(event, props);
    } catch {
      // analytics must never break a purchase
    }
  };

  const set = (patch: Partial<PurchaseState>) => {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  };

  /** Saves the legacy flag in both places. Never writes `false` over `true`. */
  async function saveFlag(value: boolean) {
    if (flagWritten === true || (flagWritten === false && !value)) return;
    flagWritten = value;
    const raw = value ? "1" : "0";
    try {
      if (!(value === false && readLocal(deps.local, IAP_LEGACY_KEY) === "1")) deps.local.set(IAP_LEGACY_KEY, raw);
    } catch {
      flagWritten = null; // not saved: try again next start
    }
    if (deps.prefs && !(value === false && prefsFlag === true)) {
      try {
        await deps.prefs.set(IAP_LEGACY_KEY, raw);
      } catch {
        // the localStorage copy still holds it
      }
    }
  }

  function applyLegacy() {
    const stored = combineStored([localFlag, prefsFlag, flagWritten]);
    const decision = decideLegacy({ stored, data: deps.data, iosLegacy });
    if (decision.persist) void saveFlag(decision.legacy);
    // Never take legacy away within a session
    if (decision.legacy !== state.legacy && (decision.legacy || !state.legacy)) set({ legacy: decision.legacy });
  }

  /** iOS: someone who first got the app while everything was free keeps every deck */
  function noteOriginalVersion(version: string | null) {
    if (deps.platform !== "ios" || !isLegacyIosBuild(version)) return;
    iosLegacy = true;
    applyLegacy();
  }

  function setOwned(owned: boolean) {
    try {
      deps.local.set(IAP_OWNED_KEY, owned ? "1" : "0");
    } catch {
      // the cache is a convenience only
    }
    if (owned !== state.owned) set({ owned });
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** Start-up: reads the phone-side flag, asks the store who owns what, listens for later changes. Safe to call twice. */
    async start() {
      if (started) return;
      started = true;
      if (deps.prefs) {
        try {
          prefsFlag = flagOf(await deps.prefs.get(IAP_LEGACY_KEY));
        } catch {
          prefsFlag = null;
        }
      }
      applyLegacy();
      if (!deps.selling) {
        set({ ready: true });
        return;
      }
      try {
        gateway = await deps.createGateway();
      } catch {
        gateway = null;
      }
      if (!gateway || gateway.kind !== "store") {
        // No store here: nothing is sold, so nothing is locked
        set({ selling: false, ready: true });
        return;
      }
      const info = await gateway.ownership().catch(() => null);
      if (info) {
        setOwned(reconcileOwned(state.owned, info.owned));
        noteOriginalVersion(info.originalAppVersion);
      }
      gateway.onEntitlementChange?.((owned) => {
        if (owned) setOwned(true);
        else if (state.busy === "none") setOwned(false);
      });
      set({ ready: true });
    },

    /** The store's price, fetched when the purchase window opens */
    async loadPrice() {
      if (!gateway || state.price) return;
      const price = await gateway.getPrice().catch(() => null);
      if (price) set({ price });
    },

    async buy() {
      if (!gateway || state.busy !== "none") return;
      emit(PURCHASE_EVENTS.buyClick);
      set({ busy: "buying", notice: null });
      const outcome = await gateway.purchase().catch(() => "failed" as const);
      if (outcome === "purchased") {
        setOwned(true);
        emit(PURCHASE_EVENTS.bought);
      } else {
        emit(PURCHASE_EVENTS.notBought, { aarsag: OUTCOME_WORD[outcome] });
      }
      set({ busy: "none", notice: outcome === "purchased" ? "purchased" : outcome });
    },

    async restore() {
      if (!gateway || state.busy !== "none") return;
      set({ busy: "restoring", notice: null });
      try {
        const owned = await gateway.restore();
        if (owned) setOwned(true);
        // The store account's original app version is known only after a restore (RevenueCat), so on a
        // reinstalled iPhone this is where a 2.1.x user is recognised
        else noteOriginalVersion((await gateway.ownership().catch(() => null))?.originalAppVersion ?? null);
        const found = owned || state.legacy;
        emit(PURCHASE_EVENTS.restored, { resultat: found ? "gendannet" : "intet fundet" });
        set({ busy: "none", notice: found ? "restored" : "nothing-to-restore" });
      } catch {
        emit(PURCHASE_EVENTS.restored, { resultat: "fejlet" });
        set({ busy: "none", notice: "restore-failed" });
      }
    },

    clearNotice() {
      if (state.notice) set({ notice: null });
    },

    isDeckLocked: (deckId: string) => isDeckLocked(deckId, state),
  };
}

export type PurchaseStore = ReturnType<typeof createPurchaseStore>;
