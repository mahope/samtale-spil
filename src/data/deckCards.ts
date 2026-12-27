import { getCategory } from "@/data/categories";
import type { Category, Question } from "@/types";

/**
 * Some decks with their cards, for the pages of Trappen, Aftensmad and Året der gik. Import the functions
 * from pages only (server code): in a client component they would pull in every deck (issue #166).
 */
export type DeckCards = Pick<Category, "id" | "name" | "questions">;

/** The decks with these ids; with a depth, only their cards of that depth */
export function deckCards(ids: readonly string[], depth?: Question["depth"]): DeckCards[] {
  return ids.map((id) => {
    const deck = getCategory(id);
    if (!deck) throw new Error(`Unknown deck: ${id}`);
    return { id: deck.id, name: deck.name, questions: depth ? deck.questions.filter((q) => q.depth === depth) : deck.questions };
  });
}

/** The light cards every run ends on (docs/forskning.md 2.5) */
export const closingCards = () => deckCards(["tak"], "let")[0];
