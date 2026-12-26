import type { Entry, FeedDeck } from "./schema";

function makeSnapshot(decks: FeedDeck[], entries: Entry[]) {
  return Object.assign(new Map(decks.map((d) => [d.id, d])), {
    dates: new Map(entries.map((d) => [d.id, d.addedAt])),
  });
}

const initial = makeSnapshot([], []);
let active = initial;
export const localFeedReady = () => active !== initial;
const listeners = new Set<() => void>();
export const snapshot = () => active;
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function publish(decks: FeedDeck[], entries: Entry[] = decks) {
  active = makeSnapshot(decks, entries);
  listeners.forEach((listener) => listener());
}
