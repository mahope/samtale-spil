import type { PurchaseGateway, PurchaseOutcome } from "./gateway";
import { ALLE, type StoreProduct } from "./products";

export interface PackageLike {
  identifier: string;
  product: { priceString: string };
}

export interface CustomerInfoLike {
  entitlements: { active: Record<string, unknown> };
  originalApplicationVersion: string | null;
}

/**
 * The slice of @revenuecat/purchases-capacitor the adapter uses. Keeping it this narrow means tests
 * drive the adapter with a fake SDK, and the native module is only loaded in builds with a store key.
 */
export interface RevenueCatSdk {
  configure(apiKey: string): Promise<void>;
  /** One package of one offering, null when it is not set up */
  getPackage(offeringId: string, packageId: string): Promise<PackageLike | null>;
  purchasePackage(pkg: PackageLike): Promise<{ customerInfo: CustomerInfoLike }>;
  restorePurchases(): Promise<CustomerInfoLike>;
  getCustomerInfo(): Promise<CustomerInfoLike>;
  /** Calls back when the store changes the customer's purchases (a deferred or slow payment going through) */
  addCustomerInfoListener(listener: (info: CustomerInfoLike) => void): Promise<() => void>;
  /** Error codes of the SDK, compared against `error.code` */
  errorCodes: { cancelled: unknown; pending: unknown };
}

export function createRevenueCatGateway(sdk: RevenueCatSdk, product: StoreProduct = ALLE): PurchaseGateway {
  const owns = (info: CustomerInfoLike) => product.entitlementId in info.entitlements.active;
  const getPackage = () => sdk.getPackage(product.offeringId, product.packageId);
  return {
    kind: "store",
    getPrice: async () => (await getPackage())?.product.priceString ?? null,
    purchase: async (): Promise<PurchaseOutcome> => {
      try {
        const pkg = await getPackage();
        if (!pkg) return "unavailable";
        const { customerInfo } = await sdk.purchasePackage(pkg);
        return owns(customerInfo) ? "purchased" : "failed";
      } catch (error) {
        const code = (error as { code?: unknown } | null)?.code;
        if (code !== undefined && code === sdk.errorCodes.cancelled) return "cancelled";
        if (code !== undefined && code === sdk.errorCodes.pending) return "pending";
        return "failed";
      }
    },
    restore: async () => owns(await sdk.restorePurchases()),
    ownership: async () => {
      try {
        const info = await sdk.getCustomerInfo();
        return { owned: owns(info), originalAppVersion: info.originalApplicationVersion ?? null };
      } catch {
        return null;
      }
    },
    onEntitlementChange: (listener) => {
      let remove: (() => void) | null = null;
      let stopped = false;
      sdk
        .addCustomerInfoListener((info) => listener(owns(info)))
        .then((off) => {
          if (stopped) off();
          else remove = off;
        })
        .catch(() => {});
      return () => {
        stopped = true;
        remove?.();
      };
    },
  };
}
