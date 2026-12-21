import { describe, expect, it, vi } from "vitest";
import { createPurchaseStore, type AsyncKeyValue, type StoreDeps, type SyncKeyValue } from "@/purchases/store";
import { canOffer, FREE_DECK_IDS, isDeckLocked, LOCKED_DECK_IDS } from "@/purchases/entitlements";
import { unavailableGateway, type PurchaseGateway, type PurchaseOutcome } from "@/purchases/gateway";
import { IAP_LEGACY_KEY, IAP_OWNED_KEY } from "@/purchases/products";
import { LAST_FREE_IOS_BUILD, type DataSignal } from "@/purchases/grandfather";

/** What 2.1.2 left behind: any samtale-spil- key is in the localStorage the new version starts with */
const UPGRADED_DATA: DataSignal = "yes";

function memory(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  const kv: SyncKeyValue & { map: Map<string, string> } = {
    map,
    get: (k) => map.get(k) ?? null,
    set: (k, v) => void map.set(k, v),
  };
  return kv;
}

function prefsMemory(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  const kv: AsyncKeyValue & { map: Map<string, string> } = {
    map,
    get: async (k) => map.get(k) ?? null,
    set: async (k, v) => void map.set(k, v),
  };
  return kv;
}

function fakeGateway(over: Partial<PurchaseGateway> & { outcome?: PurchaseOutcome } = {}): PurchaseGateway {
  return {
    kind: "store",
    getPrice: async () => "19,00 kr.",
    purchase: async () => over.outcome ?? "purchased",
    restore: async () => false,
    ownership: async () => ({ owned: false, originalAppVersion: null }),
    ...over,
  };
}

function build(over: Partial<StoreDeps> & { local?: ReturnType<typeof memory>; prefs?: ReturnType<typeof prefsMemory> | null } = {}) {
  const local = over.local ?? memory();
  const prefs = over.prefs === undefined ? prefsMemory() : over.prefs;
  const gateway = fakeGateway();
  const store = createPurchaseStore({
    selling: true,
    platform: "ios",
    local,
    prefs,
    data: "no",
    createGateway: async () => gateway,
    ...over,
  });
  return { store, local, prefs, gateway };
}

const lockedNow = (store: ReturnType<typeof createPurchaseStore>) => LOCKED_DECK_IDS.filter((id) => store.isDeckLocked(id));
const openNow = (store: ReturnType<typeof createPurchaseStore>) => FREE_DECK_IDS.filter((id) => !store.isDeckLocked(id));

describe("(a) a new user", () => {
  it("starts with the paid decks locked and the free ones open, before the store has answered", () => {
    const { store } = build();
    expect(lockedNow(store)).toHaveLength(LOCKED_DECK_IDS.length);
    expect(openNow(store)).toHaveLength(FREE_DECK_IDS.length);
    expect(store.getState().legacy).toBe(false);
    expect(canOffer(store.getState())).toBe(true);
  });

  it("stays locked after start-up and saves `not legacy` once, in both places", async () => {
    const { store, local, prefs } = build();
    await store.start();
    expect(lockedNow(store)).toHaveLength(LOCKED_DECK_IDS.length);
    expect(store.getState().ready).toBe(true);
    expect(local.map.get(IAP_LEGACY_KEY)).toBe("0");
    expect(prefs!.map.get(IAP_LEGACY_KEY)).toBe("0");
  });
});

describe("(b) an upgraded user", () => {
  it("has nothing locked from the very first render", () => {
    const { store } = build({ data: UPGRADED_DATA });
    expect(store.getState().legacy).toBe(true);
    expect(lockedNow(store)).toEqual([]);
    expect(canOffer(store.getState())).toBe(false);
  });

  it("saves the flag once, in localStorage and in Preferences", async () => {
    const { store, local, prefs } = build({ data: UPGRADED_DATA });
    await store.start();
    expect(local.map.get(IAP_LEGACY_KEY)).toBe("1");
    expect(prefs!.map.get(IAP_LEGACY_KEY)).toBe("1");
    expect(lockedNow(store)).toEqual([]);
  });

  it("keeps everything open on the next start and after an update, even when the data signal is gone", async () => {
    const first = build({ data: UPGRADED_DATA });
    await first.store.start();
    // Next start: same storage, but 2.2.0 has run, so the snapshot may say anything
    for (const data of ["no", "error"] as const) {
      const again = build({ data, local: first.local, prefs: first.prefs });
      expect(lockedNow(again.store), data).toEqual([]);
      await again.store.start();
      expect(again.local.map.get(IAP_LEGACY_KEY)).toBe("1");
    }
  });

  it("survives a WebView clean-up: localStorage gone, the Preferences copy still says legacy", async () => {
    const prefs = prefsMemory({ [IAP_LEGACY_KEY]: "1" });
    const { store, local } = build({ data: "no", local: memory(), prefs });
    await store.start();
    expect(store.getState().legacy).toBe(true);
    expect(lockedNow(store)).toEqual([]);
    expect(local.map.get(IAP_LEGACY_KEY)).toBeUndefined();
  });

  it("never writes `false` over `true`", async () => {
    const local = memory({ [IAP_LEGACY_KEY]: "1" });
    const prefs = prefsMemory({ [IAP_LEGACY_KEY]: "1" });
    const { store } = build({ data: "no", local, prefs });
    await store.start();
    expect(local.map.get(IAP_LEGACY_KEY)).toBe("1");
    expect(prefs.map.get(IAP_LEGACY_KEY)).toBe("1");
    expect(store.getState().legacy).toBe(true);
  });

  it("does not turn a new user into legacy just because 2.2.0 wrote its own samtale-spil- keys later", async () => {
    const first = build({ data: "no" });
    await first.store.start();
    const later = build({ data: "yes", local: first.local, prefs: first.prefs });
    await later.store.start();
    expect(later.store.getState().legacy).toBe(false);
    expect(lockedNow(later.store)).toHaveLength(LOCKED_DECK_IDS.length);
  });

  it("treats an unreadable store as legacy for now and does not save the doubtful result", async () => {
    const { store, local, prefs } = build({ data: "error" });
    expect(lockedNow(store)).toEqual([]);
    await store.start();
    expect(local.map.has(IAP_LEGACY_KEY)).toBe(false);
    expect(prefs!.map.has(IAP_LEGACY_KEY)).toBe(false);
  });

  it("on iOS, the original app version of an old build opens everything even with no data at all", async () => {
    const gateway = fakeGateway({ ownership: async () => ({ owned: false, originalAppVersion: String(LAST_FREE_IOS_BUILD) }) });
    const { store, local } = build({ data: "no", createGateway: async () => gateway });
    expect(lockedNow(store)).toHaveLength(LOCKED_DECK_IDS.length);
    await store.start();
    expect(store.getState().legacy).toBe(true);
    expect(lockedNow(store)).toEqual([]);
    expect(local.map.get(IAP_LEGACY_KEY)).toBe("1");
  });

  it("on iOS, a build from the purchase version on stays locked", async () => {
    const gateway = fakeGateway({ ownership: async () => ({ owned: false, originalAppVersion: String(LAST_FREE_IOS_BUILD + 1) }) });
    const { store } = build({ data: "no", createGateway: async () => gateway });
    await store.start();
    expect(store.getState().legacy).toBe(false);
  });

  it("on Android the iOS signal is ignored", async () => {
    const gateway = fakeGateway({ ownership: async () => ({ owned: false, originalAppVersion: "57" }) });
    const { store } = build({ data: "no", platform: "android", createGateway: async () => gateway });
    await store.start();
    expect(store.getState().legacy).toBe(false);
  });
});

describe("(c) bought and restored", () => {
  it("opens everything after a purchase and remembers it", async () => {
    const { store, local } = build();
    await store.start();
    await store.buy();
    expect(store.getState().owned).toBe(true);
    expect(store.getState().notice).toBe("purchased");
    expect(lockedNow(store)).toEqual([]);
    expect(local.map.get(IAP_OWNED_KEY)).toBe("1");
  });

  it("opens everything after a restore, and says so", async () => {
    const gateway = fakeGateway({ restore: async () => true });
    const { store } = build({ createGateway: async () => gateway });
    await store.start();
    await store.restore();
    expect(store.getState().owned).toBe(true);
    expect(store.getState().notice).toBe("restored");
    expect(lockedNow(store)).toEqual([]);
  });

  it("says when there is nothing to restore, and stays locked", async () => {
    const { store } = build();
    await store.start();
    await store.restore();
    expect(store.getState().owned).toBe(false);
    expect(store.getState().notice).toBe("nothing-to-restore");
  });

  // RevenueCat knows the original app version only after a purchase or a restore, not at a fresh install's first start
  it.each([
    [LAST_FREE_IOS_BUILD, true, "restored"],
    [LAST_FREE_IOS_BUILD + 1, false, "nothing-to-restore"],
  ])("a restore on a reinstalled iPhone that first got build %i: legacy is %s", async (build_, legacy, notice) => {
    let restored = false;
    const gateway = fakeGateway({
      restore: async () => {
        restored = true;
        return false;
      },
      ownership: async () => ({ owned: false, originalAppVersion: restored ? String(build_) : null }),
    });
    const { store } = build({ createGateway: async () => gateway });
    await store.start();
    expect(lockedNow(store)).toHaveLength(LOCKED_DECK_IDS.length);
    await store.restore();
    expect(store.getState()).toMatchObject({ legacy, notice, busy: "none" });
    expect(lockedNow(store)).toHaveLength(legacy ? 0 : LOCKED_DECK_IDS.length);
  });

  it("says when the restore itself fails", async () => {
    const gateway = fakeGateway({
      restore: async () => {
        throw new Error("offline");
      },
    });
    const { store } = build({ createGateway: async () => gateway });
    await store.start();
    await store.restore();
    expect(store.getState().notice).toBe("restore-failed");
    expect(store.getState().busy).toBe("none");
  });

  it("starts open for someone who bought before (cached) and keeps it offline", async () => {
    const local = memory({ [IAP_OWNED_KEY]: "1" });
    const gateway = fakeGateway({ ownership: async () => null });
    const { store } = build({ local, createGateway: async () => gateway });
    expect(lockedNow(store)).toEqual([]);
    await store.start();
    expect(store.getState().owned).toBe(true);
  });

  it("picks up a purchase that goes through later (Ask to Buy)", async () => {
    let notify: (owned: boolean) => void = () => {};
    const gateway = fakeGateway({
      outcome: "pending",
      onEntitlementChange: (listener) => {
        notify = listener;
        return () => {};
      },
    });
    const { store } = build({ createGateway: async () => gateway });
    await store.start();
    await store.buy();
    expect(store.getState().notice).toBe("pending");
    expect(store.getState().owned).toBe(false);
    notify(true);
    expect(store.getState().owned).toBe(true);
  });

  it.each(["cancelled", "failed", "unavailable"] as const)("a %s purchase changes nothing and says why", async (outcome) => {
    const { store } = build({ createGateway: async () => fakeGateway({ outcome }) });
    await store.start();
    await store.buy();
    expect(store.getState().owned).toBe(false);
    expect(store.getState().notice).toBe(outcome);
    expect(store.getState().busy).toBe("none");
  });

  it("loads the price from the store when the window asks for it", async () => {
    const { store } = build();
    await store.start();
    await store.loadPrice();
    expect(store.getState().price).toBe("19,00 kr.");
  });
});

describe("(d) a build without a store key", () => {
  it("is all open with the offer hidden, and never touches the store", async () => {
    const createGateway = vi.fn(async () => fakeGateway());
    const { store } = build({ selling: false, createGateway });
    expect(lockedNow(store)).toEqual([]);
    expect(canOffer(store.getState())).toBe(false);
    await store.start();
    expect(createGateway).not.toHaveBeenCalled();
    expect(lockedNow(store)).toEqual([]);
    expect(store.getState().selling).toBe(false);
  });

  it("opens everything when the store module fails to load (a broken native plugin must not lock anyone out)", async () => {
    const { store } = build({
      createGateway: async () => {
        throw new Error("native module missing");
      },
    });
    expect(lockedNow(store)).toHaveLength(LOCKED_DECK_IDS.length);
    await store.start();
    expect(store.getState().selling).toBe(false);
    expect(lockedNow(store)).toEqual([]);
    expect(canOffer(store.getState())).toBe(false);
  });

  it("opens everything when the gateway says it is unavailable", async () => {
    const { store } = build({ createGateway: async () => unavailableGateway });
    await store.start();
    expect(lockedNow(store)).toEqual([]);
    expect(isDeckLocked("intimitet", store.getState())).toBe(false);
  });
});
