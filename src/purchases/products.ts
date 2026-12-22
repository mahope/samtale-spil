/**
 * What the app sells. First "Alle bunker", a non-consumable one-time purchase (no subscription).
 * The ids are the same in App Store Connect, Google Play and RevenueCat; this is the only place to
 * change any of them. The price is set in the stores, never in code (docs/iap.md).
 *
 * RevenueCat: entitlement `alle`, offering `default`, package `$rc_lifetime`.
 */
export const ALLE_PRODUCT_ID = "snakkespil_alle";
export const ALLE_ENTITLEMENT_ID = "alle";
export const ALLE_OFFERING_ID = "default";
export const ALLE_PACKAGE_ID = "$rc_lifetime";

/** What the RevenueCat adapter needs to know about one product */
export interface StoreProduct {
  entitlementId: string;
  offeringId: string;
  packageId: string;
}

export const ALLE: StoreProduct = { entitlementId: ALLE_ENTITLEMENT_ID, offeringId: ALLE_OFFERING_ID, packageId: ALLE_PACKAGE_ID };

/**
 * "Arbejdspladspakken" (#148): an auto-renewing yearly subscription with its own entitlement. It is separate
 * from "Alle bunker": neither purchase opens the other. The same product id is used in App Store Connect,
 * Google Play (with one base plan) and RevenueCat (README, "Workplace pack").
 */
export const WORK_PRODUCT_ID = "snakkespil_arbejdsplads_aar";
export const WORK_PLAY_BASE_PLAN_ID = "aarlig";
export const WORK: StoreProduct = { entitlementId: "arbejdsplads", offeringId: "arbejdsplads", packageId: "$rc_annual" };
/**
 * The price Mads decided (#106), in kroner a year: for the website's text and for setting up the stores.
 * The app never shows this number, only the store's own price.
 */
export const WORK_PRICE_KR = 299;
/**
 * Set to true once an app version with the pack is live in both stores. Until then /arbejdsplads/ on the
 * website is noindex and nothing links to it, so nobody is sent to an app that cannot sell the pack.
 */
export const WORK_PACK_LIVE: boolean = false;

/** Local flags (localStorage and, on the phone, @capacitor/preferences). No "samtale-spil-" prefix: that prefix is the grandfather data signal. */
export const IAP_LEGACY_KEY = "snakkespil-iap-legacy";
export const IAP_OWNED_KEY = "snakkespil-iap-owned";
/** The trial cards of the locked decks (src/purchases/trial.ts); no "samtale-spil-" prefix either */
export const IAP_TRIAL_KEY = "snakkespil-iap-trial";
/** The cached answer to "is the workplace pack active?" */
export const IAP_WORK_KEY = "snakkespil-iap-arbejdsplads";
