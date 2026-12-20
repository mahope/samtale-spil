/**
 * The Snakkespil app in the two stores (issue #126): the only place the App Store id and the
 * Play package are written down. The 18+ app (dk.snakkespil.voksen) has no store page here.
 *
 * Never point at a store page that is not live: that gives the recipient a 404. Old package
 * names (dk.snakkespil.app on Play, which stays the iOS bundle id) must never be a Play link.
 */
export const APP_STORE_ID = "6825365746";
export const PLAY_PACKAGE = "dk.mahoje.snakkespil";

/** Which store page is live. Android: flip to true when Google has published dk.mahoje.snakkespil. */
export const STORE_PAGE_LIVE = { ios: true, android: false } as const;

export type StorePlatform = keyof typeof STORE_PAGE_LIVE;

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
  return STORE_PAGE_LIVE[platform] ? storePageUrl(platform, country) : null;
}
