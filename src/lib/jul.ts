/**
 * The Christmas Eve dates (J6, 2.3.0). No card data here, so shared client code can import it.
 * Keys are Danish calendar days as YYYY-MM-DD (src/lib/dagDato.ts), and the window repeats every year.
 * - The spotlight on the front pages and the Spil/Play tab runs 21 December to 25 December; "Nytår" takes over 26 December
 *   (src/lib/nytaar.ts).
 * - "Dagens spørgsmål" draws from the two Juleaften decks on 24 December (also 25 December on the international sites).
 * - The reminder on 24 December gets a Christmas greeting.
 */
export const JUL_DECKS = ["juleaften-boern", "juleaften-uden-boern"] as const;

const monthDay = (key: string): string => key.slice(5, 10);

/** 21 to 25 December, both included */
export function visJul(key: string): boolean {
  const md = monthDay(key);
  return md >= "12-21" && md <= "12-25";
}

/** 24 December (and 25 December where `intl` is true): the days "Dagens spørgsmål" is a Christmas card */
export function erJulekort(key: string, intl = false): boolean {
  const md = monthDay(key);
  return md === "12-24" || (intl && md === "12-25");
}

/** 24 December: the reminder carries a Christmas greeting */
export function erJuleaften(key: string): boolean {
  return monthDay(key) === "12-24";
}

export function erJulDeck(id: string): boolean {
  return (JUL_DECKS as readonly string[]).includes(id);
}
