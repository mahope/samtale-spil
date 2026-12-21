/**
 * The New Year note on the purchase screen ("Nytårspris til og med 6. januar. Derefter stiger prisen.").
 * Date-driven: it shows through the last day and disappears by itself the day after. The price is
 * always the store's own (priceString); this note never states a price, and never a "normal" or
 * "before" price, because the price has always been the same.
 */
export const NEW_YEAR_OFFER_LAST_DAY = { year: 2027, month: 1, day: 6 } as const;

/** True through the whole of 6 January 2027 in the phone's own time zone */
export function isNewYearOffer(now: Date): boolean {
  const { year, month, day } = NEW_YEAR_OFFER_LAST_DAY;
  const today = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  return today <= year * 10000 + month * 100 + day;
}
