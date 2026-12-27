/**
 * The words of the one-time purchase ("Alle bunker") in the apps, one file per language in
 * src/locales/<code>/iap.ts. Same keys in every language (src/__tests__/appLocales.test.ts).
 * No prices here: the price comes from the store.
 */
export interface IapTexts {
  /** The product's name, as in the store ("Alle bunker") */
  name: string;
  /** Screen-reader word for the lock on a deck */
  lockedMark: string;
  /** Label of a locked deck on the shelf */
  lockedDeck: (deck: string) => string;
  /** Lead of the purchase window; the number is how many decks the purchase opens */
  lead: (decks: number) => string;
  /** Heading over the list of the decks the purchase opens */
  listTitle: string;
  /** What stays free; the number is the free decks */
  free: (decks: number) => string;
  once: string;
  /** Heading over the example cards from the locked decks */
  sampleTitle: string;
  /** "34 kort": the number of cards in a deck */
  deckCount: (n: number) => string;
  /**
   * The New Year note, shown through 6 January 2027 (src/purchases/offer.ts). Never a price, never a
   * "normal" or "before" price: the price has always been the same.
   */
  newYear: string;
  /** Under the card in a locked deck: how many of the three trial cards are left (1..3) */
  trialLeft: (left: number) => string;
  /** When the three trial cards are used up: the next card opens the purchase */
  trialDone: string;
  buy: string;
  buyFor: (price: string) => string;
  restore: string;
  close: string;
  working: string;
  priceMissing: string;
  notSold: string;
  ownedTitle: string;
  ownedText: string;
  legacyTitle: string;
  legacyText: string;
  notices: {
    purchased: string;
    cancelled: string;
    pending: string;
    failed: string;
    unavailable: string;
    restored: string;
    nothingToRestore: string;
    restoreFailed: string;
  };
  /** The rows on the More tab */
  more: { section: string; unlock: string; unlockDetail: string; restore: string; restoreDetail: string };
  /** A paid deck opened by a link or a reminder without the purchase */
  locked: { title: (deck: string) => string; text: string; cta: string; back: string };
}
