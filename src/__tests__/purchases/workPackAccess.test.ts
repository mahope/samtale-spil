import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CustomerInfoLike, PackageLike, RevenueCatSdk } from "@/purchases/revenuecat";

/** The real getWorkPackStore() on a fake SDK: the one place that ties the pack to its own product */
const info = (...ids: string[]): CustomerInfoLike => ({
  entitlements: { active: Object.fromEntries(ids.map((id) => [id, {}])) },
  originalApplicationVersion: null,
});
let owned: CustomerInfoLike;
const getPackage = vi.fn(async (offeringId: string, packageId: string): Promise<PackageLike> => ({ identifier: `${offeringId}/${packageId}`, product: { priceString: "299,00 kr." } }));
const purchasePackage = vi.fn(async (pkg: PackageLike) => ({ customerInfo: info(pkg.identifier === "arbejdsplads/$rc_annual" ? "arbejdsplads" : "alle") }));
const sdk: RevenueCatSdk = {
  configure: async () => {},
  getPackage,
  purchasePackage,
  restorePurchases: async () => owned,
  getCustomerInfo: async () => owned,
  addCustomerInfoListener: async () => () => {},
  errorCodes: { cancelled: "c", pending: "p" },
};

vi.mock("@/purchases/sdk", () => ({ revenueCatSdk: sdk }));
vi.mock("@capacitor/core", async (original) => {
  const real = await original<typeof import("@capacitor/core")>();
  return { ...real, Capacitor: { ...real.Capacitor, getPlatform: () => "ios" } };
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

  it("prices and buys the yearly subscription, not Alle bunker", async () => {
    const store = await startedStore();
    await store.buy();
    expect(getPackage.mock.calls.every(([offering, pkg]) => offering === "arbejdsplads" && pkg === "$rc_annual")).toBe(true);
    expect(purchasePackage).toHaveBeenCalledTimes(1);
    expect(store.getState()).toMatchObject({ active: true, notice: "purchased" });
  });
});
