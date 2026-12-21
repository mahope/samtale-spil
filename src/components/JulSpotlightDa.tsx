import { JulSpotlight } from "@/components/JulSpotlight";
import { danishDateKey } from "@/lib/dagDato";

/** The Danish Juleaften spotlight (21-25 December): the website's front page and /spil/, and the app's Spil tab */
export function JulSpotlightDa({ variant = "site", flush = false }: { variant?: "site" | "app"; flush?: boolean }) {
  return (
    <JulSpotlight
      buildKey={danishDateKey(new Date())}
      title="Juleaften"
      text="To gratis bunker til aftenen: en til familier med børn og en til voksne."
      decks={[
        {
          deckId: "juleaften-boern",
          href: "/spil/juleaften-boern/",
          name: "Juleaften med børn",
          text: "Ved middagen, mens I venter, og efter dansen om træet.",
          play: "Spil med børn",
        },
        {
          deckId: "juleaften-uden-boern",
          href: "/spil/juleaften-uden-boern/",
          name: "Juleaften uden børn",
          text: "Traditioner, minder og året der gik. Til par, venner og voksne familier.",
          play: "Spil uden børn",
        },
      ]}
      variant={variant}
      flush={flush}
    />
  );
}
