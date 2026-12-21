/**
 * The New Year dates (J1, 2.3.0). No card data here, so shared client code can import it.
 * Keys are Danish calendar days as YYYY-MM-DD (src/lib/dagDato.ts), and the window repeats every year.
 * - The spotlight on the front pages and the Spil/Play tab runs 26 December to 6 January.
 * - "Dagens spørgsmål" draws from the "Nytår" deck 26 December to 1 January.
 * - The reminder on 31 December gets a New Year title.
 */
import { erJulDeck, erJulekort } from "@/lib/jul";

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
 * The cards "Dagens spørgsmål" may draw from on a day: only the New Year deck on the New Year days, only the two
 * Juleaften decks on 24 December (also 25 December where `intl` is true, src/lib/jul.ts), and never those decks
 * otherwise. Falls back to the whole pool when a pool has no such cards (a language without the decks).
 */
export function dagensPulje<T>(key: string, pool: T[], deckOf: (item: T) => string, intl = false): T[] {
  const nytaar = erNytaarsKort(key);
  const jul = erJulekort(key, intl);
  const picked = pool.filter((item) => {
    const deck = deckOf(item);
    const seasonal = deck === NYTAAR_DECK || erJulDeck(deck);
    if (!nytaar && !jul) return !seasonal;
    return (nytaar && deck === NYTAAR_DECK) || (jul && erJulDeck(deck));
  });
  return picked.length > 0 ? picked : pool;
}
