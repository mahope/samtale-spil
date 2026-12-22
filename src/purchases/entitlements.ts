import { snapshot } from "@/feed/store";
/**
 * What is free and what is paid in the apps. This is the one place that says so; everything else asks
 * isDeckLocked(). The websites are free and never call a lock: there `selling` is false.
 *
 * Free core: 16 decks ("Nytår" and the two "Juleaften" decks among them), every game mode, favourites, streak, reminders, sharing, all 8 languages, and
 * "Dagens spørgsmål"/"Ugens kort" (drawn from free decks only for someone who has not bought).
 * Paid, "Alle bunker": the 22 decks below ("36 spørgsmål" is one of them; "Nytår" and "Juleaften" stay free). All cards are in the bundle, so the lock is only UI (19 kr.).
 */
export const FREE_DECK_IDS = [
  "parforhold",
  "foerste-date",
  "kend-din-partner",
  "familie",
  "boern",
  "barndom",
  "venner",
  "sjove",
  "dilemmaer",
  "dybe",
  "filosofiske",
  "droemme",
  "fremtid",
  "nytaar",
  "juleaften-boern",
  "juleaften-uden-boern",
] as const;

export const LOCKED_DECK_IDS = [
  "intimitet",
  "fortid",
  "selvindsigt",
  "tak",
  "gode-nyheder",
  "nyt-og-ukendt",
  "svaere-samtaler",
  "familiehistorier",
  "kollegaer",
  "hoejtider",
  "foelelseskort",
  "nye-foraeldre",
  "foraeldre-igen",
  "studieliv",
  "gymnasiet",
  "efterskolen",
  "indskolingen",
  "mellemtrinnet",
  "udskolingen",
  "spejder",
  "gilwell",
  "36-spoergsmaal",
] as const;

const LOCKED = new Set<string>(LOCKED_DECK_IDS);
const FREE = new Set<string>(FREE_DECK_IDS);

/**
 * Why paid decks may be open.
 * - selling: this build sells (a native app with a store key). false = websites, dev, builds without a
 *   key: nothing is locked and no offer is shown, so such a build can never shut anyone out.
 * - owned: bought, or restored.
 * - legacy: had the app before the purchase existed, keeps every deck (src/purchases/grandfather.ts).
 */
export interface Unlocks {
  selling: boolean;
  owned: boolean;
  legacy: boolean;
}

/** Everything open: the websites and builds without a store key */
export const ALL_OPEN: Unlocks = { selling: false, owned: false, legacy: false };

/**
 * True when the deck is paid and this person has not unlocked it. The lists above decide for every deck
 * the app ships with, whatever the card feed says, so the feed can neither open a paid deck nor lock a
 * free one. The feed's `access` only decides for the decks it adds.
 */
export function isDeckLocked(deckId: string, unlocks: Unlocks, feed = snapshot()): boolean {
  const paid = LOCKED.has(deckId) || (!FREE.has(deckId) && feed.get(deckId)?.access === "alle");
  return paid && canOffer(unlocks);
}

/** True when the offer ("Alle bunker") may be shown at all */
export function canOffer(unlocks: Unlocks): boolean {
  return unlocks.selling && !unlocks.owned && !unlocks.legacy;
}

/** Keeps the items whose deck is open. `deckOf` gives an item's deck id. */
export function openOnly<T>(items: readonly T[], deckOf: (item: T) => string, unlocks: Unlocks): T[] {
  return items.filter((item) => !isDeckLocked(deckOf(item), unlocks));
}
