import { createRevenueCatGateway, type RevenueCatSdk } from "./revenuecat";
import type { StoreProduct } from "./products";
import { unavailableGateway, type PurchaseGateway } from "./gateway";

export interface StoreKeys {
  ios?: string;
  android?: string;
}

/**
 * RevenueCat's public SDK keys. Next inlines NEXT_PUBLIC_* only for literal `process.env.NAME`
 * references, so each key is read by name. They are not in the source (docs/iap.md); the release
 * workflows refuse a build without them. Websites never read them (APP_BUILD is empty there).
 */
export const ENV_KEYS: StoreKeys =
  process.env.APP_BUILD === "1"
    ? { ios: process.env.NEXT_PUBLIC_REVENUECAT_IOS_KEY, android: process.env.NEXT_PUBLIC_REVENUECAT_ANDROID_KEY }
    : {};

export function storeKeyFor(platform: string, keys: StoreKeys): string | null {
  const key = platform === "ios" ? keys.ios : platform === "android" ? keys.android : undefined;
  return key?.trim() ? key.trim() : null;
}

async function loadSdk(): Promise<RevenueCatSdk> {
  // Imported lazily so builds and tests without a store key never touch the native module.
  // The check is written out so the websites drop the import (and the SDK chunk) at build time.
  if (process.env.APP_BUILD !== "1") throw new Error("the store exists in the apps only");
  return (await import("@/purchases/sdk")).revenueCatSdk;
}

/**
 * Picks the purchase backend: the real store (RevenueCat) when this platform has a key, otherwise no
 * sales (everything open, offer hidden). A broken native module must not take the app down, so any
 * failure ends in the no-store path. The product has no default: a forgotten one would sell the wrong thing.
 */
export async function createGateway(
  platform: string,
  product: StoreProduct,
  keys: StoreKeys = ENV_KEYS,
  sdk: () => Promise<RevenueCatSdk> = loadSdk
): Promise<PurchaseGateway> {
  const key = storeKeyFor(platform, keys);
  if (!key) return unavailableGateway;
  try {
    const loaded = await sdk();
    await loaded.configure(key);
    return createRevenueCatGateway(loaded, product);
  } catch {
    return unavailableGateway;
  }
}
