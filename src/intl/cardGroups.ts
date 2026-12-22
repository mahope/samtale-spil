import type { IntlGame } from "@/intl/games";
import type { Question } from "@/types";

export interface CardGroup {
  /** Undefined for a page without sections: one list under "The cards" */
  heading?: string;
  intro?: string;
  cards: Question[];
  /** Ideas listed after the cards; they are not in the deck */
  more: string[];
  /** Cards and ideas before this group, so the numbering runs on from one section to the next */
  offset: number;
}

/** The cards of a /games/ page in the order the page shows them: its sections, or all cards in one list */
export function cardGroups(game: Pick<IntlGame, "cards" | "sections">): CardGroup[] {
  if (!game.sections) return [{ cards: game.cards, more: [], offset: 0 }];
  const byId = new Map(game.cards.map((c) => [c.id, c]));
  let offset = 0;
  return game.sections.map((s) => {
    const cards = s.cardIds.flatMap((id) => byId.get(id) ?? []);
    const more = s.more ?? [];
    const group = { heading: s.heading, intro: s.intro, cards, more, offset };
    offset += cards.length + more.length;
    return group;
  });
}
