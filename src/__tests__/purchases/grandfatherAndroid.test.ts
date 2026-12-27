import { describe, expect, it } from "vitest";
import { createPurchaseStore, type AsyncKeyValue, type StoreDeps, type SyncKeyValue } from "@/purchases/store";
import { canOffer, LOCKED_DECK_IDS } from "@/purchases/entitlements";
import { IAP_LEGACY_KEY } from "@/purchases/products";
import { decideLegacy, isLegacyIosBuild, takeDataSnapshot, type DataSignal } from "@/purchases/grandfather";
import type { PurchaseGateway } from "@/purchases/gateway";

/**
 * Android users upgrade from 2.1.2 straight to 2.3.0 (2.2.0 was never uploaded to Play), so the first
 * start of the new version is the one that must see the old data. Android has no StoreKit signal:
 * the data signal and the saved marker are all there is.
 */
function memory(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  const kv: SyncKeyValue & { map: Map<string, string> } = { map, get: (k) => map.get(k) ?? null, set: (k, v) => void map.set(k, v) };
  return kv;
}
function prefsMemory(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  const kv: AsyncKeyValue & { map: Map<string, string> } = { map, get: async (k) => map.get(k) ?? null, set: async (k, v) => void map.set(k, v) };
  return kv;
}

// What a Play-Billing customer looks like to the adapter: no original app version
const androidGateway: PurchaseGateway = {
  kind: "store",
  getPrice: async () => "19,00 kr.",
  purchase: async () => "purchased",
  restore: async () => false,
  ownership: async () => ({ owned: false, originalAppVersion: null }),
};

function android(data: DataSignal, over: Partial<StoreDeps> = {}) {
  const local = memory();
  const prefs = prefsMemory();
  const store = createPurchaseStore({ selling: true, platform: "android", local, prefs, data, createGateway: async () => androidGateway, ...over });
  return { store, local, prefs };
}

describe("grandfathering on Android (2.1.2 installed, first start of 2.3.0)", () => {
  it("opens every deck from the first frame for someone who has 2.1.2's data", async () => {
    const { store, local, prefs } = android("yes");
    expect(store.getState().legacy).toBe(true);
    expect(LOCKED_DECK_IDS.every((id) => !store.isDeckLocked(id))).toBe(true);
    expect(canOffer(store.getState())).toBe(false);
    await store.start();
    expect(store.getState().legacy).toBe(true);
    expect(local.map.get(IAP_LEGACY_KEY)).toBe("1");
    expect(prefs.map.get(IAP_LEGACY_KEY)).toBe("1");
  });

  it("keeps them open on later starts, when the data signal is no longer proof", async () => {
    const first = android("yes");
    await first.store.start();
    const again = createPurchaseStore({ selling: true, platform: "android", local: first.local, prefs: first.prefs, data: "no", createGateway: async () => androidGateway });
    expect(again.getState().legacy).toBe(true);
    await again.start();
    expect(again.getState().legacy).toBe(true);
    expect(LOCKED_DECK_IDS.every((id) => !again.isDeckLocked(id))).toBe(true);
  });

  it("survives a WebView clean-up through the Preferences copy", async () => {
    const { store } = android("no", { prefs: prefsMemory({ [IAP_LEGACY_KEY]: "1" }) });
    await store.start();
    expect(store.getState().legacy).toBe(true);
  });

  it("locks the paid decks for a brand-new Android user, and never reads an iOS build signal", async () => {
    const { store } = android("no");
    await store.start();
    expect(store.getState().legacy).toBe(false);
    expect(LOCKED_DECK_IDS.every((id) => store.isDeckLocked(id))).toBe(true);
    // An Android gateway that (wrongly) reports a low "original app version" must not make anyone legacy
    const odd = createPurchaseStore({
      selling: true,
      platform: "android",
      local: memory(),
      prefs: null,
      data: "no",
      createGateway: async () => ({ ...androidGateway, ownership: async () => ({ owned: false, originalAppVersion: "1" }) }),
    });
    await odd.start();
    expect(odd.getState().legacy).toBe(false);
  });

  it("treats an unreadable start as legacy for now without saving the doubt", async () => {
    const { store, local } = android("error");
    expect(store.getState().legacy).toBe(true);
    await store.start();
    expect(local.map.has(IAP_LEGACY_KEY)).toBe(false);
  });

  it("decides the same on Android as the plain rule: stored flag, data signal, and no iOS help", () => {
    expect(decideLegacy({ stored: null, data: "yes", iosLegacy: false })).toEqual({ legacy: true, persist: true });
    expect(decideLegacy({ stored: null, data: "no", iosLegacy: false })).toEqual({ legacy: false, persist: true });
    expect(decideLegacy({ stored: false, data: "yes", iosLegacy: false })).toEqual({ legacy: false, persist: false });
  });
});

describe("grandfathering on iOS is unchanged", () => {
  it("still uses the build number: 1369 and below is a 2.1.x user", () => {
    expect(isLegacyIosBuild("1369")).toBe(true);
    expect(isLegacyIosBuild("1370")).toBe(false);
  });

  it("finds 2.1.x data by the samtale-spil- prefix", () => {
    const keys = ["samtale-spil-favorites"];
    expect(takeDataSnapshot({ length: keys.length, key: (i) => keys[i] ?? null })).toBe("yes");
    expect(takeDataSnapshot({ length: 1, key: () => "snakkespil-iap-trial" })).toBe("no");
  });
});
