import { JulSpotlight } from "@/components/JulSpotlight";
import { intlDeckById } from "@/intl/data";
import { danishDateKey } from "@/lib/dagDato";
import { JUL_DECKS } from "@/lib/jul";
import { screens } from "@/locale/screens";

/** The Juleaften spotlight (21-25 December) of the international sites and app languages: Goodtalk's front page, /play/ and the Play tab */
export function JulSpotlightIntl({ variant = "site", flush = false }: { variant?: "site" | "app"; flush?: boolean }) {
  const decks = JUL_DECKS.flatMap((id) => {
    const deck = intlDeckById.get(id);
    return deck ? [{ deckId: id, href: `/play/${deck.slug}/`, name: deck.name, text: deck.description, play: screens.christmas.play }] : [];
  });
  if (decks.length === 0) return null;
  return (
    <JulSpotlight
      buildKey={danishDateKey(new Date())}
      title={screens.christmas.title}
      text={screens.christmas.text}
      decks={decks}
      variant={variant}
      flush={flush}
    />
  );
}
