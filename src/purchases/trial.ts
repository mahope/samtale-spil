/**
 * "Prøv tre kort": in the apps a locked deck can be tried before buying. The first TRIAL_CARDS cards
 * turned face up in a deck are free; trying to go on to the next card after that opens the purchase
 * screen. The cards are remembered per deck by id (turning the same card again costs nothing), so the
 * three cards do not come back by leaving and returning. Pure functions here; the storage and the
 * React hook live in trialStore.ts and access.ts. Websites never lock, so none of this runs there.
 */
export const TRIAL_CARDS = 3;

/** Deck id -> ids of the cards turned face up while the deck was locked (at most TRIAL_CARDS each) */
export type TrialMap = Record<string, string[]>;

/** Reads the saved map; anything unreadable counts as nothing tried (the person gets the trial again, never less) */
export function parseTrial(raw: string | null): TrialMap {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: TrialMap = {};
    for (const [deck, ids] of Object.entries(value)) {
      if (Array.isArray(ids)) out[deck] = ids.filter((id): id is string => typeof id === "string").slice(0, TRIAL_CARDS);
    }
    return out;
  } catch {
    return {};
  }
}

export const trialUsed = (map: TrialMap, deckId: string): number => map[deckId]?.length ?? 0;

export const trialLeft = (map: TrialMap, deckId: string): number => Math.max(0, TRIAL_CARDS - trialUsed(map, deckId));

/** True once the free cards are used up: the next card needs the purchase */
export const trialExhausted = (map: TrialMap, deckId: string): boolean => trialUsed(map, deckId) >= TRIAL_CARDS;

/** Whether this card may be turned face up in a locked deck: one of the three already tried, or one of them is left */
export const trialAllows = (map: TrialMap, deckId: string, cardId: string): boolean =>
  !trialExhausted(map, deckId) || map[deckId].includes(cardId);

/** Records a card turned face up. Returns the same map when nothing changes (already seen, or no cards left). */
export function addTrialCard(map: TrialMap, deckId: string, cardId: string): TrialMap {
  const ids = map[deckId] ?? [];
  if (ids.includes(cardId) || ids.length >= TRIAL_CARDS) return map;
  return { ...map, [deckId]: [...ids, cardId] };
}
