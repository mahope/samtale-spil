import type { FeedDeck } from "@/feed/schema";
import { snapshot } from "@/feed/store";
import type { Question } from "@/types";

/** Keep the daily deck selection and local slugs, replacing each changed deck exactly once. */
export function updatedDailyPool<T>(
  pool: T[],
  deckOf: (item: T) => string | undefined,
  pick: (item: T, deck: FeedDeck, question: Question) => T,
  feed = snapshot()
): T[] {
  if (!feed.size) return pool;
  const replaced = new Set<string>();
  return pool.flatMap(item => {
    const id = deckOf(item);
    const deck = id && feed.get(id);
    if (!deck) return [item];
    if (replaced.has(deck.id)) return [];
    replaced.add(deck.id);
    return deck.questions.filter(q => q.depth !== "dyb").map(q => pick(item, deck, q));
  });
}
