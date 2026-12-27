export type PurchaseOutcome = "purchased" | "cancelled" | "pending" | "failed" | "unavailable";

/** What the store says about the customer: whether "Alle bunker" is owned and which app version they first got */
export interface OwnershipInfo {
  owned: boolean;
  /** StoreKit's original application version (iOS build number as text), null on Android or when unknown */
  originalAppVersion: string | null;
}

/**
 * The one-time "Alle bunker" purchase behind an interface, so the store SDK stays in one adapter.
 * There is no backend: the stores are the source of truth and the app caches the answer.
 */
export interface PurchaseGateway {
  /** 'store' = real App Store / Google Play via RevenueCat; 'unavailable' = no store here (no key): nothing is sold */
  readonly kind: "store" | "unavailable";
  /** Localised price from the store ("19,00 kr."), null when it cannot be fetched */
  getPrice(): Promise<string | null>;
  purchase(): Promise<PurchaseOutcome>;
  /** Re-checks the store account. Resolves true if "Alle bunker" is owned. Rejects on a network or store error. */
  restore(): Promise<boolean>;
  /** Ownership check at start-up; null when the store cannot be reached (keep the cached value) */
  ownership(): Promise<OwnershipInfo | null>;
  /** Tells the app when the store changes ownership later (Ask to Buy, slow payments). Returns the unsubscribe. */
  onEntitlementChange?(listener: (owned: boolean) => void): () => void;
}

/** A build without a store key: nothing is sold, everything is open and the offer is hidden */
export const unavailableGateway: PurchaseGateway = {
  kind: "unavailable",
  getPrice: async () => null,
  purchase: async () => "unavailable",
  restore: async () => false,
  ownership: async () => null,
};

/**
 * Applies a store answer to the cached ownership. A failed or unknown check never removes it (so it
 * keeps working offline); only an explicit "not owned" from the store does.
 */
export function reconcileOwned(cached: boolean, storeSays: boolean | null): boolean {
  return storeSays === null ? cached : storeSays;
}
