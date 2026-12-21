/**
 * The purchase funnel's analytics events (Umami through src/utils/track.ts). Danish names like the
 * rest. Props are ids and fixed words only: never a price, an account, a device id or any text.
 */
export const PURCHASE_EVENTS = {
  /** The purchase screen was shown. kilde = where from */
  screenShown: "Købsskærm vist",
  /** The buy button was pressed */
  buyClick: "Køb klik",
  /** The store confirmed the purchase */
  bought: "Køb gennemført",
  /** The purchase did not go through. resultat = afbrudt | afventer | fejlet | utilgængelig */
  notBought: "Køb afbrudt",
  /** Restore pressed */
  restoreClick: "Gendan klik",
  /** The restore finished. resultat = gendannet | intet fundet | fejlet */
  restored: "Gendan",
  /** A card of a locked deck was turned in the trial. kategori = deck id, nr = 1..3 */
  trialCard: "Prøvekort vendt",
} as const;

/** Where the purchase screen was opened from */
export type PurchaseSource = "fjerde-kort" | "laast-bunke" | "mere";

export const PURCHASE_SOURCES: readonly PurchaseSource[] = ["fjerde-kort", "laast-bunke", "mere"];

/** The `kilde` query word on the purchase screen's address; anything else means the More tab */
export function sourceFromQuery(value: string | null | undefined): PurchaseSource {
  return PURCHASE_SOURCES.find((s) => s === value) ?? "mere";
}

export type PurchaseEventSink = (event: string, props?: Record<string, string | number | boolean>) => void;
