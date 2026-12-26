import type { PurchaseOutcome } from "./gateway";

/**
 * The purchase funnel's analytics events (Umami through src/utils/track.ts). The names and props are the
 * locked event contract (snake_case, ASCII): change them only together with the dashboards. Props are
 * ids and fixed words only: never a price, revenue, an account, a device id or any text.
 */
export const PURCHASE_EVENTS = {
  /** A locked deck was opened (its trial cards or the lock screen). bunke = deck id */
  lockedDeckOpened: "laast_bunke_aabnet",
  /** A card of a locked deck was turned in the trial. bunke = deck id, nr = 1..3 */
  trialCard: "proevekort_vendt",
  /** The purchase screen was shown. kilde = where from */
  screenShown: "koebsskaerm_vist",
  /** The buy button was pressed */
  buyClick: "koeb_klik",
  /** The store confirmed the purchase (no revenue) */
  bought: "koeb_gennemfoert",
  /** The purchase did not go through. aarsag = afbrudt | afventer | fejlet | utilgængelig */
  notBought: "koeb_afbrudt",
  /** A restore finished. resultat = gendannet | intet fundet | fejlet */
  restored: "koeb_gendan",
  /** The in-app review sheet was requested */
  reviewAsked: "anmeldelse_spurgt",
} as const;

/** The workplace pack has its own events, so the numbers of "Alle bunker" stay clean. Same rules for the props. */
export const WORK_EVENTS = {
  screenShown: "arbejdsplads_vist",
  buyClick: "arbejdsplads_koeb_klik",
  bought: "arbejdsplads_koeb_gennemfoert",
  /** aarsag = afbrudt | afventer | fejlet | utilgængelig */
  notBought: "arbejdsplads_koeb_afbrudt",
  /** resultat = gendannet | intet fundet | fejlet */
  restored: "arbejdsplads_koeb_gendan",
} as const;

/** The word an outcome gets in the analytics */
export const OUTCOME_WORD: Record<Exclude<PurchaseOutcome, "purchased">, string> = {
  cancelled: "afbrudt",
  pending: "afventer",
  failed: "fejlet",
  unavailable: "utilgængelig",
};

/** Where the purchase screen was opened from */
export type PurchaseSource = "fjerde-kort" | "laast-bunke" | "mere";

export const PURCHASE_SOURCES: readonly PurchaseSource[] = ["fjerde-kort", "laast-bunke", "mere"];

/** The `kilde` query word on the purchase screen's address; anything else means the More tab */
export function sourceFromQuery(value: string | null | undefined): PurchaseSource {
  return PURCHASE_SOURCES.find((s) => s === value) ?? "mere";
}

export type PurchaseEventSink = (event: string, props?: Record<string, string | number | boolean>) => void;
