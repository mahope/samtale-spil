/** What the purchase screen shows of the locked decks: names, card counts and a few example cards, all taken from the data */
export interface PaywallDeck {
  id: string;
  name: string;
  count: number;
}

export interface PaywallSample {
  deck: string;
  text: string;
}

interface DeckLike {
  id: string;
  name: string;
  questions: { id: string; text: string; type?: string; depth?: string }[];
}

/** The locked decks in the order given, with how many cards each has */
export function paywallDecks(decks: readonly DeckLike[], lockedIds: ReadonlySet<string>): PaywallDeck[] {
  return decks.filter((d) => lockedIds.has(d.id)).map((d) => ({ id: d.id, name: d.name, count: d.questions.length }));
}

/**
 * Up to `n` example cards, one each from decks spread evenly over the locked list, so the screen shows
 * different kinds of decks. The same cards every time (the app is a static export, so the choice is
 * made at build time): the first light plain question of each chosen deck.
 */
export function paywallSamples(decks: readonly DeckLike[], lockedIds: ReadonlySet<string>, n = 3): PaywallSample[] {
  const locked = decks.filter((d) => lockedIds.has(d.id) && d.questions.some((q) => !q.type || q.type === "spoergsmaal"));
  if (locked.length === 0) return [];
  const take = Math.min(n, locked.length);
  const picks = Array.from({ length: take }, (_, i) => locked[Math.floor((i * locked.length) / take + locked.length / (take * 2))]);
  return picks.map((d) => {
    const plain = d.questions.filter((q) => !q.type || q.type === "spoergsmaal");
    return { deck: d.name, text: (plain.find((q) => q.depth === "let") ?? plain[0]).text };
  });
}
