import { site } from "@/locale/site";

/** Store availability is independent for each platform (both live since 9/11-2026 and the Play release). */
export const STORES_LIVE = { ios: true, android: true };

/** Store links to show on the website: null for a store that is not live (yet). */
export const APP_STORE_LINKS = {
  ios: STORES_LIVE.ios ? site.apps.ios : null,
  android: STORES_LIVE.android ? site.apps.android : null,
};

/** The app's own build (APP_BUILD=1) should not advertise the app or link to /app/ */
export const SHOW_APP_PROMO = process.env.APP_BUILD !== "1";

/** Where on the website a store link sits: the `placement` property of the click event and the campaign in the store URL. */
export const STORE_PLACEMENTS = ["banner", "footer", "app-side", "efter-10-kort", "quiz", "36"] as const;
export type StorePlacement = (typeof STORE_PLACEMENTS)[number];
export type Store = "ios" | "android";

/** Apple's provider token (`pt`) is not in the repo: set it here when it is known (App Store Connect). */
export const APPLE_PROVIDER_TOKEN: string | null = null;

/** Campaign parameters for one store link: App Store `ct` (+ `pt`), Play `referrer` with UTM values. */
export function storeUrl(base: string, store: Store, placement: StorePlacement, host = new URL(site.url).hostname): string {
  const url = new URL(base);
  if (store === "ios") {
    if (APPLE_PROVIDER_TOKEN) url.searchParams.set("pt", APPLE_PROVIDER_TOKEN);
    url.searchParams.set("ct", placement);
    return url.toString();
  }
  // Play wants the referrer percent-encoded once: URLSearchParams encodes "=" and "&" for us
  url.searchParams.set("referrer", `utm_source=${host}&utm_medium=web&utm_campaign=${placement}`);
  return url.toString();
}
