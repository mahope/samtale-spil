import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CustomerInfoLike, PackageLike, RevenueCatSdk } from "@/purchases/revenuecat";

/** The real getWorkPackStore() on a fake SDK: the one place that ties the pack to its own product */
const info = (...ids: string[]): CustomerInfoLike => ({
  entitlements: { active: Object.fromEntries(ids.map((id) => [id, {}])) },
  originalApplicationVersion: null,
});
let owned: CustomerInfoLike;
const getPackage = vi.fn(async (offeringId: string, packageId: string): Promise<PackageLike> => ({ identifier: `${offeringId}/${packageId}`, product: { priceString: "49,00 kr." } }));
const purchasePackage = vi.fn(async (pkg: PackageLike) => ({ customerInfo: info(pkg.identifier === "arbejdsplads/$rc_lifetime" ? "arbejdsplads" : "alle") }));
const sdk: RevenueCatSdk = {
  configure: async () => {},
  getPackage,
  purchasePackage,
  restorePurchases: async () => owned,
  getCustomerInfo: async () => owned,
  addCustomerInfoListener: async () => () => {},
  errorCodes: { cancelled: "c", pending: "p" },
};

/** WORK_PACK_LIVE as the tests see it */
const live = vi.hoisted(() => ({ on: true }));
vi.mock("@/purchases/products", async (original) => {
  const real = await original<typeof import("@/purchases/products")>();
  return { ...real, get WORK_PACK_LIVE() { return live.on; } };
});
vi.mock("@/purchases/sdk", () => ({ revenueCatSdk: sdk }));
vi.mock("@capacitor/core", async (original) => {
  const real = await original<typeof import("@capacitor/core")>();
  return { ...real, Capacitor: { ...real.Capacitor, getPlatform: () => "ios", isNativePlatform: () => true } };
});

async function startedStore() {
  const store = (await import("@/purchases/workPackAccess")).getWorkPackStore()!;
  await store.start();
  return store;
}

beforeEach(() => {
  // The build flag and the key are read when the modules load, so every test loads them afresh
  vi.resetModules();
  vi.stubEnv("APP_BUILD", "1");
  vi.stubEnv("NEXT_PUBLIC_REVENUECAT_IOS_KEY", "appl_x");
  live.on = true;
  localStorage.clear();
  getPackage.mockClear();
  purchasePackage.mockClear();
  owned = info();
});
afterEach(() => vi.unstubAllEnvs());

describe("the app's workplace pack store is tied to the pack's own product", () => {
  it("stays locked for someone who owns Alle bunker only", async () => {
    owned = info("alle");
    const store = await startedStore();
    expect(store.getState()).toMatchObject({ selling: true, active: false });
  });

  it("opens with the entitlement arbejdsplads", async () => {
    owned = info("arbejdsplads");
    expect((await startedStore()).getState().active).toBe(true);
  });

  it("prices and buys the pack, not Alle bunker", async () => {
    const store = await startedStore();
    await store.buy();
    expect(getPackage.mock.calls.every(([offering, pkg]) => offering === "arbejdsplads" && pkg === "$rc_lifetime")).toBe(true);
    expect(purchasePackage).toHaveBeenCalledTimes(1);
    expect(store.getState()).toMatchObject({ active: true, notice: "purchased" });
  });
});

describe("while the pack is switched off", () => {
  it("is off in the code", async () => {
    const real = await vi.importActual<typeof import("@/purchases/products")>("@/purchases/products");
    expect(real.WORK_PACK_LIVE).toBe(false);
  });

  it("has no store, so the app never asks RevenueCat about it, also in a build with a key", async () => {
    live.on = false;
    owned = info("arbejdsplads");
    localStorage.setItem("snakkespil-iap-arbejdsplads", "1");
    expect((await import("@/purchases/workPackAccess")).getWorkPackStore()).toBeNull();
    expect(getPackage).not.toHaveBeenCalled();
  });

  it("leaves Alle bunker as it was: its own product, price and purchase", async () => {
    live.on = false;
    const store = (await import("@/purchases/runtime")).getPurchaseStore()!;
    await store.start();
    expect(store.getState()).toMatchObject({ selling: true, owned: false });
    expect(store.isDeckLocked("intimitet")).toBe(true);
    await store.loadPrice();
    await store.buy();
    expect(getPackage.mock.calls).toEqual([["default", "$rc_lifetime"], ["default", "$rc_lifetime"]]);
    expect(store.getState()).toMatchObject({ owned: true, notice: "purchased", price: "49,00 kr." });
  });

  it("keeps Alle bunker open for someone who already owns it", async () => {
    live.on = false;
    owned = info("alle");
    const store = (await import("@/purchases/runtime")).getPurchaseStore()!;
    await store.start();
    expect(store.getState()).toMatchObject({ selling: true, owned: true });
    expect(store.isDeckLocked("intimitet")).toBe(false);
  });
});
