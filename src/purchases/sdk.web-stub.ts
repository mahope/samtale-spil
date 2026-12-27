import type { RevenueCatSdk } from "./revenuecat";

/**
 * Stands in for src/purchases/sdk.ts in the websites' and the 18+ app's build (next.config.ts aliases
 * "@/purchases/sdk" here), so the store SDK and its adapter never end up in those exports. Nothing there
 * calls it: the store exists in the Snakkespil apps only (src/purchases/runtime.ts).
 */
const unavailable = () => Promise.reject(new Error("the store exists in the apps only"));

export const revenueCatSdk: RevenueCatSdk = {
  configure: unavailable,
  getPackage: unavailable,
  purchasePackage: unavailable,
  restorePurchases: unavailable,
  getCustomerInfo: unavailable,
  addCustomerInfoListener: unavailable,
  errorCodes: { cancelled: "web-stub", pending: "web-stub" },
};
