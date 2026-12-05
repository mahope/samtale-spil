/**
 * Stands in for @revenuecat/purchases-capacitor in the websites' build (next.config.ts aliases it there),
 * so the store SDK never ends up in the web export. Nothing in the websites calls it: the store exists in
 * the apps only (src/purchases/runtime.ts). The apps build with the real package.
 */
const unavailable = () => Promise.reject(new Error("the store exists in the apps only"));

export const Purchases = new Proxy({} as Record<string, () => Promise<never>>, { get: () => unavailable });

export const PURCHASES_ERROR_CODE = { PURCHASE_CANCELLED_ERROR: "web-stub", PAYMENT_PENDING_ERROR: "web-stub" } as const;
