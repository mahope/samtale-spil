import { Purchases, PURCHASES_ERROR_CODE } from "@revenuecat/purchases-capacitor";
import type { RevenueCatSdk } from "./revenuecat";

// The two products ask for the store separately, but the SDK is configured once per start
let configured: Promise<void> | null = null;

/** Binds the adapter to the real SDK. Loaded lazily by createGateway, only in a native build with a store key. */
export const revenueCatSdk: RevenueCatSdk = {
  // No app user id: RevenueCat makes an anonymous one, the app has no accounts
  configure: (apiKey) => {
    configured ??= Purchases.configure({ apiKey }).catch((error) => {
      configured = null;
      throw error;
    });
    return configured;
  },
  getPackage: async (offeringId, packageId) => {
    const offerings = await Purchases.getOfferings();
    const offering = offerings.all[offeringId] ?? null;
    return offering?.availablePackages.find((p) => p.identifier === packageId) ?? null;
  },
  // The adapter only passes back packages it got from getPackage
  purchasePackage: (pkg) => Purchases.purchasePackage({ aPackage: pkg as Parameters<typeof Purchases.purchasePackage>[0]["aPackage"] }),
  restorePurchases: async () => (await Purchases.restorePurchases()).customerInfo,
  getCustomerInfo: async () => (await Purchases.getCustomerInfo()).customerInfo,
  addCustomerInfoListener: async (listener) => {
    const id = await Purchases.addCustomerInfoUpdateListener(listener);
    return () => {
      Purchases.removeCustomerInfoUpdateListener({ listenerToRemove: id }).catch(() => {});
    };
  },
  errorCodes: {
    cancelled: PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR,
    pending: PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR,
  },
};
