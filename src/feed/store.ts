import type { FeedDeck } from "./schema";

let active = new Map<string, FeedDeck>();
const listeners = new Set<() => void>();
export const snapshot = () => active;
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function publish(decks: FeedDeck[]) {
  active = new Map(decks.map((d) => [d.id, d]));
  listeners.forEach((listener) => listener());
}
