import { OUTCOME_WORD, WORK_EVENTS, type PurchaseEventSink } from "./events";
import { reconcileOwned, type PurchaseGateway } from "./gateway";
import { IAP_WORK_KEY } from "./products";
import type { PurchaseNotice, SyncKeyValue } from "./store";

/**
 * The state of "Arbejdspladspakken", the yearly subscription. Smaller than the store of "Alle bunker" and
 * stricter: no trial cards and no grandfathering (the pack is new, so nobody has had it for free), and it is
 * locked until the store says the entitlement is active, also in builds that cannot sell.
 */
export interface WorkPackState {
  /** The entitlement `arbejdsplads` is active. The only thing that opens the decks. */
  active: boolean;
  /** This build can reach a store */
  selling: boolean;
  /** False once the store has answered that the subscription is not set up: the app then hides the pack */
  offered: boolean;
  ready: boolean;
  /** The store's own price, never a number from the code */
  price: string | null;
  busy: "none" | "buying" | "restoring";
  notice: PurchaseNotice | null;
}

export const INITIAL_WORK_STATE: WorkPackState = { active: false, selling: false, offered: true, ready: false, price: null, busy: "none", notice: null };

export interface WorkPackDeps {
  local: SyncKeyValue;
  createGateway: () => Promise<PurchaseGateway>;
  onEvent?: PurchaseEventSink;
}

export function createWorkPackStore(deps: WorkPackDeps) {
  const listeners = new Set<() => void>();
  let started = false;
  let gateway: PurchaseGateway | null = null;

  const cached = () => {
    try {
      return deps.local.get(IAP_WORK_KEY) === "1";
    } catch {
      return false;
    }
  };
  let state: WorkPackState = { ...INITIAL_WORK_STATE, active: cached() };

  const set = (patch: Partial<WorkPackState>) => {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  };

  const emit: PurchaseEventSink = (event, props) => {
    try {
      deps.onEvent?.(event, props);
    } catch {
      // analytics must never break a purchase
    }
  };

  function setActive(active: boolean) {
    try {
      deps.local.set(IAP_WORK_KEY, active ? "1" : "0");
    } catch {
      // the cache only spares a subscriber the lock while the app starts or is offline
    }
    if (active !== state.active) set({ active });
  }

  /** null = the package does not exist; a rejection (offline) leaves everything as it was */
  async function loadPrice() {
    if (!gateway || state.price) return;
    try {
      const price = await gateway.getPrice();
      set(price ? { price, offered: true } : { offered: false });
    } catch {
      // tried again when the screen opens
    }
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** Asks the store whether the subscription is active, and what it costs. Safe to call twice. */
    async start() {
      if (started) return;
      started = true;
      gateway = await deps.createGateway().catch(() => null);
      if (!gateway || gateway.kind !== "store") {
        gateway = null;
        set({ ready: true });
        return;
      }
      const info = await gateway.ownership().catch(() => null);
      setActive(reconcileOwned(state.active, info ? info.owned : null));
      // Renewed, expired, or bought on another phone while the app is open
      gateway.onEntitlementChange?.((active) => {
        if (active || state.busy === "none") setActive(active);
      });
      set({ selling: true, ready: true });
      await loadPrice();
    },

    loadPrice,

    async buy() {
      if (!gateway || state.busy !== "none") return;
      emit(WORK_EVENTS.buyClick);
      set({ busy: "buying", notice: null });
      const outcome = await gateway.purchase().catch(() => "failed" as const);
      if (outcome === "purchased") {
        setActive(true);
        emit(WORK_EVENTS.bought);
      } else {
        emit(WORK_EVENTS.notBought, { aarsag: OUTCOME_WORD[outcome] });
      }
      set({ busy: "none", notice: outcome });
    },

    async restore() {
      if (!gateway || state.busy !== "none") return;
      set({ busy: "restoring", notice: null });
      try {
        const active = await gateway.restore();
        setActive(active);
        emit(WORK_EVENTS.restored, { resultat: active ? "gendannet" : "intet fundet" });
        set({ busy: "none", notice: active ? "restored" : "nothing-to-restore" });
      } catch {
        emit(WORK_EVENTS.restored, { resultat: "fejlet" });
        set({ busy: "none", notice: "restore-failed" });
      }
    },

    clearNotice() {
      if (state.notice) set({ notice: null });
    },
  };
}

export type WorkPackStore = ReturnType<typeof createWorkPackStore>;
