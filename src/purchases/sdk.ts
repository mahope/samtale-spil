import { Purchases, PURCHASES_ERROR_CODE } from "@revenuecat/purchases-capacitor";
import type { RevenueCatSdk } from "./revenuecat";
import { ALLE_OFFERING_ID, ALLE_PACKAGE_ID } from "./products";

/** Binds the adapter to the real SDK. Loaded lazily by createGateway, only in a native build with a store key. */
export const revenueCatSdk: RevenueCatSdk = {
  // No app user id: RevenueCat makes an anonymous one, the app has no accounts
  configure: (apiKey) => Purchases.configure({ apiKey }),
  getPackage: async () => {
    const offerings = await Purchases.getOfferings();
    const offering = offerings.all[ALLE_OFFERING_ID] ?? null;
    return offering?.availablePackages.find((p) => p.identifier === ALLE_PACKAGE_ID) ?? null;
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
