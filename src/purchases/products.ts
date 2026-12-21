/**
 * The one thing the app sells: "Alle bunker", a non-consumable one-time purchase (no subscription).
 * The ids are the same in App Store Connect, Google Play and RevenueCat; this is the only place to
 * change any of them. The price is set in the stores, never in code (docs/iap.md).
 *
 * RevenueCat: entitlement `alle`, offering `default`, package `$rc_lifetime`.
 */
export const ALLE_PRODUCT_ID = "snakkespil_alle";
export const ALLE_ENTITLEMENT_ID = "alle";
export const ALLE_OFFERING_ID = "default";
export const ALLE_PACKAGE_ID = "$rc_lifetime";

/** Local flags (localStorage and, on the phone, @capacitor/preferences). No "samtale-spil-" prefix: that prefix is the grandfather data signal. */
export const IAP_LEGACY_KEY = "snakkespil-iap-legacy";
export const IAP_OWNED_KEY = "snakkespil-iap-owned";
/** The trial cards of the locked decks (src/purchases/trial.ts); no "samtale-spil-" prefix either */
export const IAP_TRIAL_KEY = "snakkespil-iap-trial";
