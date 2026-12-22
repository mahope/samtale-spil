import { describe, expect, it, vi } from "vitest";
import { createRevenueCatGateway, type CustomerInfoLike, type PackageLike, type RevenueCatSdk } from "@/purchases/revenuecat";
import { createGateway, storeKeyFor } from "@/purchases";
import { ALLE } from "@/purchases/products";
import { ALLE_ENTITLEMENT_ID, ALLE_OFFERING_ID, ALLE_PACKAGE_ID, ALLE_PRODUCT_ID } from "@/purchases/products";

const CANCELLED = Symbol("cancelled");
const PENDING = Symbol("pending");
const PACKAGE: PackageLike = { identifier: ALLE_PACKAGE_ID, product: { priceString: "19,00 kr." } };

const info = (owned: boolean, originalApplicationVersion: string | null = null): CustomerInfoLike => ({
  entitlements: { active: owned ? { [ALLE_ENTITLEMENT_ID]: {} } : {} },
  originalApplicationVersion,
});

function fakeSdk(over: Partial<RevenueCatSdk> = {}): RevenueCatSdk & { configure: ReturnType<typeof vi.fn> } {
  return {
    configure: vi.fn(async () => {}),
    getPackage: async () => PACKAGE,
    purchasePackage: async () => ({ customerInfo: info(true) }),
    restorePurchases: async () => info(false),
    getCustomerInfo: async () => info(false, "1369"),
    addCustomerInfoListener: async () => () => {},
    errorCodes: { cancelled: CANCELLED, pending: PENDING },
    ...over,
  } as RevenueCatSdk & { configure: ReturnType<typeof vi.fn> };
}

describe("the product ids live in one place", () => {
  it("are the ones the stores and RevenueCat are set up with (docs/iap.md)", () => {
    expect(ALLE_PRODUCT_ID).toBe("snakkespil_alle");
    expect(ALLE_ENTITLEMENT_ID).toBe("alle");
    expect(ALLE_OFFERING_ID).toBe("default");
    expect(ALLE_PACKAGE_ID).toBe("$rc_lifetime");
  });
});

describe("the RevenueCat adapter", () => {
  it("reads the price from the store package", async () => {
    expect(await createRevenueCatGateway(fakeSdk(), ALLE).getPrice()).toBe("19,00 kr.");
    expect(await createRevenueCatGateway(fakeSdk({ getPackage: async () => null }), ALLE).getPrice()).toBeNull();
  });

  it("buys: purchased when the entitlement is active", async () => {
    expect(await createRevenueCatGateway(fakeSdk(), ALLE).purchase()).toBe("purchased");
  });

  it("buys: failed when the store answers without the entitlement", async () => {
    const sdk = fakeSdk({ purchasePackage: async () => ({ customerInfo: info(false) }) });
    expect(await createRevenueCatGateway(sdk, ALLE).purchase()).toBe("failed");
  });

  it("maps a cancelled purchase, a pending one and any other error", async () => {
    const reject = (error: unknown) => fakeSdk({ purchasePackage: async () => Promise.reject(error) });
    expect(await createRevenueCatGateway(reject({ code: CANCELLED }), ALLE).purchase()).toBe("cancelled");
    expect(await createRevenueCatGateway(reject({ code: PENDING }), ALLE).purchase()).toBe("pending");
    expect(await createRevenueCatGateway(reject({ code: "something else" }), ALLE).purchase()).toBe("failed");
    expect(await createRevenueCatGateway(reject(new Error("no code")), ALLE).purchase()).toBe("failed");
    expect(await createRevenueCatGateway(reject(null), ALLE).purchase()).toBe("failed");
  });

  it("is unavailable when the offering has no package", async () => {
    expect(await createRevenueCatGateway(fakeSdk({ getPackage: async () => null }), ALLE).purchase()).toBe("unavailable");
  });

  it("restores: true when the entitlement is back, false when not, and rejects on a store error", async () => {
    expect(await createRevenueCatGateway(fakeSdk({ restorePurchases: async () => info(true) }), ALLE).restore()).toBe(true);
    expect(await createRevenueCatGateway(fakeSdk(), ALLE).restore()).toBe(false);
    const broken = fakeSdk({ restorePurchases: async () => Promise.reject(new Error("offline")) });
    await expect(createRevenueCatGateway(broken, ALLE).restore()).rejects.toThrow("offline");
  });

  it("reports ownership and the original app version, and null when the store cannot be reached", async () => {
    expect(await createRevenueCatGateway(fakeSdk(), ALLE).ownership()).toEqual({ owned: false, originalAppVersion: "1369" });
    const owned = fakeSdk({ getCustomerInfo: async () => info(true, null) });
    expect(await createRevenueCatGateway(owned, ALLE).ownership()).toEqual({ owned: true, originalAppVersion: null });
    const broken = fakeSdk({ getCustomerInfo: async () => Promise.reject(new Error("offline")) });
    expect(await createRevenueCatGateway(broken, ALLE).ownership()).toBeNull();
  });

  it("tells the app when ownership changes later, and stops when asked", async () => {
    let push: (i: CustomerInfoLike) => void = () => {};
    const off = vi.fn();
    const sdk = fakeSdk({
      addCustomerInfoListener: async (listener) => {
        push = listener;
        return off;
      },
    });
    const seen: boolean[] = [];
    const stop = createRevenueCatGateway(sdk, ALLE).onEntitlementChange!((owned) => seen.push(owned));
    await Promise.resolve();
    push(info(true));
    push(info(false));
    expect(seen).toEqual([true, false]);
    stop();
    expect(off).toHaveBeenCalled();
  });
});

describe("choosing the backend", () => {
  it("reads the key for the platform and ignores blank ones", () => {
    expect(storeKeyFor("ios", { ios: " appl_x ", android: "goog_y" })).toBe("appl_x");
    expect(storeKeyFor("android", { ios: "appl_x", android: "goog_y" })).toBe("goog_y");
    expect(storeKeyFor("ios", { ios: "  " })).toBeNull();
    expect(storeKeyFor("android", { ios: "appl_x" })).toBeNull();
    expect(storeKeyFor("web", { ios: "a", android: "b" })).toBeNull();
  });

  it("without a key: no sales and the native module is never loaded", async () => {
    const load = vi.fn(async () => fakeSdk());
    const gateway = await createGateway("ios", ALLE, {}, load);
    expect(gateway.kind).toBe("unavailable");
    expect(load).not.toHaveBeenCalled();
    expect(await gateway.purchase()).toBe("unavailable");
    expect(await gateway.restore()).toBe(false);
  });

  it("with a key: configures the SDK with it and sells through the store", async () => {
    const sdk = fakeSdk();
    const gateway = await createGateway("android", ALLE, { android: "goog_key" }, async () => sdk);
    expect(gateway.kind).toBe("store");
    expect(sdk.configure).toHaveBeenCalledWith("goog_key");
  });

  it("falls back to no sales when the native module breaks", async () => {
    const broken = await createGateway("ios", ALLE, { ios: "appl_key" }, async () => {
      throw new Error("plugin not implemented");
    });
    expect(broken.kind).toBe("unavailable");
    const badConfigure = await createGateway("ios", ALLE, { ios: "appl_key" }, async () => fakeSdk({ configure: vi.fn(async () => Promise.reject(new Error("bad key"))) }));
    expect(badConfigure.kind).toBe("unavailable");
  });
});
