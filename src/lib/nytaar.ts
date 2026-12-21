/**
 * The New Year dates (J1, 2.3.0). No card data here, so shared client code can import it.
 * Keys are Danish calendar days as YYYY-MM-DD (src/lib/dagDato.ts), and the window repeats every year.
 * - The spotlight on the front pages and the Spil/Play tab runs 26 December to 6 January.
 * - "Dagens spørgsmål" draws from the "Nytår" deck 26 December to 1 January.
 * - The reminder on 31 December gets a New Year title.
 */
export const NYTAAR_DECK = "nytaar";

const monthDay = (key: string): string => key.slice(5, 10);

/** 26 December to 6 January, both included */
export function visNytaar(key: string): boolean {
  const md = monthDay(key);
  return md >= "12-26" || md <= "01-06";
}

/** 26 December to 1 January, both included: the days "Dagens spørgsmål" is a New Year card */
export function erNytaarsKort(key: string): boolean {
  const md = monthDay(key);
  return md >= "12-26" || md === "01-01";
}

/** 31 December: the reminder carries a New Year title */
export function erNytaarsaften(key: string): boolean {
  return monthDay(key) === "12-31";
}

/**
 * The cards "Dagens spørgsmål" may draw from on a day: only the New Year deck on the New Year days, and never
 * that deck otherwise. Falls back to the whole pool when a pool has no such cards (a language without the deck).
 */
export function dagensPulje<T>(key: string, pool: T[], deckOf: (item: T) => string): T[] {
  const nytaar = erNytaarsKort(key);
  const picked = pool.filter((item) => (deckOf(item) === NYTAAR_DECK) === nytaar);
  return picked.length > 0 ? picked : pool;
}
