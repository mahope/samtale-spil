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
export const STORE_PLACEMENTS = ["banner", "footer", "app-side", "efter-10-kort", "quiz", "36", "arbejdsplads"] as const;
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

/**
 * The Snakkespil app in the two stores (issue #126): the only place the App Store id and the
 * Play package are written down. The 18+ app (dk.snakkespil.voksen) has no store page here.
 *
 * Never point at a store page that is not live: that gives the recipient a 404. Old package
 * names (dk.snakkespil.app on Play, which stays the iOS bundle id) must never be a Play link.
 */
export const APP_STORE_ID = "6825365746";
export const PLAY_PACKAGE = "dk.mahoje.snakkespil";

export type StorePlatform = Store;

/** The store page; `country` ("dk") pins an App Store storefront, otherwise Apple picks the reader's own. */
export function storePageUrl(platform: StorePlatform, country?: string): string {
  return platform === "ios"
    ? `https://apps.apple.com/${country ? `${country}/` : ""}app/id${APP_STORE_ID}`
    : `https://play.google.com/store/apps/details?id=${PLAY_PACKAGE}`;
}

/**
 * Where "Bedøm appen" goes: the App Store's write-a-review sheet, or the Play listing (the Play
 * Store app claims play.google.com links, and a phone without it opens the page in the browser).
 */
export function reviewUrl(platform: StorePlatform): string {
  return platform === "ios"
    ? `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`
    : storePageUrl("android");
}

/** The live store page for the platform the app runs on, or null (web, or a store not live yet) */
export function liveStorePage(platform: string, country?: string): string | null {
  if (platform !== "ios" && platform !== "android") return null;
  return STORES_LIVE[platform] ? storePageUrl(platform, country) : null;
}
