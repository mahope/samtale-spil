import { categories } from "@/data/categories";
import type { Category, Question } from "@/types";
import { danishDateKey, vaelgForDato, tidligereDatoer } from "@/lib/dagDato";
import { canOffer, isDeckLocked, type Unlocks } from "@/purchases/entitlements";
import { currentUnlocks } from "@/purchases/runtime";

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

const pool: Pick[] = categories
  .filter((c) => DAILY_DECKS.includes(c.id))
  .flatMap((c) => c.questions.filter((q) => q.depth !== "dyb").map((q) => ({ q, c })));

/** What the app draws from for someone who has not bought "Alle bunker" (Dagens spørgsmål stays free) */
const freePool: Pick[] = pool.filter((p) => !isDeckLocked(p.c.id, { selling: true, owned: false, legacy: false }));

export { danishDateKey, vaelgForDato, tidligereDatoer };

/**
 * The card for a Danish date (YYYY-MM-DD). In the apps, without the purchase, only free decks are
 * drawn from; on the websites, and for owners and grandfathered users, every deck in DAILY_DECKS.
 */
export function dagensKortForDato(key: string, unlocks: Unlocks = currentUnlocks()): Pick {
  const locked = canOffer(unlocks);
  return vaelgForDato(key, locked ? freePool : pool);
}

export function dagensKort(date: Date, unlocks?: Unlocks): Pick {
  return dagensKortForDato(danishDateKey(date), unlocks);
}
