import { intlDeckById } from "@/intl/data";
import { DAILY_DECKS } from "@/lib/dagensKort";
import { JUL_DECKS } from "@/lib/jul";
import { NYTAAR_DECK } from "@/lib/nytaar";
import type { DailyPick } from "@/app/daily-question/DailyCard";

// The same decks and card ids as Snakkespil's "Dagens spørgsmål", so both sites share the card of the day
// (plus the New Year deck, which DailyCard only draws from 26 December to 1 January, src/lib/nytaar.ts, and the two Juleaften decks, 24 and 25 December, src/lib/jul.ts)
export const dailyPool: DailyPick[] = [...DAILY_DECKS, NYTAAR_DECK, ...JUL_DECKS].flatMap((id) => {
  const deck = intlDeckById.get(id);
  return deck ? deck.questions.filter((q) => q.depth !== "dyb").map((q) => ({ q, deck: { name: deck.name, slug: deck.slug } })) : [];
});
