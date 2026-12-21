import { snapshot } from "@/feed/store";
import { activeCategories } from "@/data/categories";
import type { Category, Question } from "@/types";
import { danishDateKey, vaelgForDato, tidligereDatoer } from "@/lib/dagDato";
import { canOffer, isDeckLocked, type Unlocks } from "@/purchases/entitlements";
import { currentUnlocks } from "@/purchases/runtime";
import { dagensPulje, NYTAAR_DECK } from "@/lib/nytaar";

/**
 * "Dagens spørgsmål": one card per Danish calendar day, the same on the website
 * (/dagens-spoergsmaal/) and in the app's reminders (src/lib/native.ts).
 * Light and medium cards from decks that suit anyone, so a stranger can read it too.
 */
export const DAILY_DECKS = [
  "familie",
  "venner",
  "sjove",
  "dilemmaer",
  "tak",
  "gode-nyheder",
  "fremtid",
  "droemme",
  "filosofiske",
  "barndom",
  "fortid",
  "dybe",
  "selvindsigt",
];

type Pick = { q: Question; c: Category };

// The "Nytår" deck is drawn from only on the New Year days (dagensPulje), never otherwise
const dailyCards = () => activeCategories()
  .filter((c) => DAILY_DECKS.includes(c.id) || c.id === NYTAAR_DECK)
  .flatMap((c) => c.questions.filter((q) => q.depth !== "dyb").map((q) => ({ q, c })));

const bundled = dailyCards();

export { danishDateKey, vaelgForDato, tidligereDatoer };

/**
 * The card for a Danish date (YYYY-MM-DD). In the apps, without the purchase, only free decks are
 * drawn from; on the websites, and for owners and grandfathered users, every deck in DAILY_DECKS.
 */
export function dagensKortForDato(key: string, unlocks: Unlocks = currentUnlocks()): Pick {
  const pool = snapshot().size ? dailyCards() : bundled;
  const locked = canOffer(unlocks);
  const freePool = locked ? pool.filter(p => !isDeckLocked(p.c.id, unlocks)) : pool;
  return vaelgForDato(key, dagensPulje(key, freePool, (p) => p.c.id));
}

export function dagensKort(date: Date, unlocks?: Unlocks): Pick {
  return dagensKortForDato(danishDateKey(date), unlocks);
}
