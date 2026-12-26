import { AppScreen } from "@/components/app/AppScreen";
import { AppRow, AppSection } from "@/components/app/AppList";
import { DeckBack } from "@/components/deck/DeckParts";
import { GroupedDecks } from "@/components/deck/GroupedDecks";
import { NytaarSpotlight } from "@/components/NytaarSpotlight";
import { JulSpotlightDa } from "@/components/JulSpotlightDa";
import { danishDateKey } from "@/lib/dagDato";
import { AppChooserTools } from "./spil/AppChooserTools";
import { WorkPackRow } from "./arbejdsplads/WorkPackRow";
import { modes } from "./spil/modes";

/** The Spil tab: every deck on shelves by audience, and the other ways to play. */
export default function SpilTab() {
  return (
    <AppScreen title="Spil" route="forside">
      <JulSpotlightDa variant="app" />
      <NytaarSpotlight
          buildKey={danishDateKey(new Date())}
          href="/spil/nytaar/"
          title="Nytårsaften"
          text="En bunke til årsskiftet: kig tilbage på året, kig frem og tal rundt om bordet."
          play="Spil Nytår"
          variant="app"
        />
      <NytaarSpotlight
          buildKey={danishDateKey(new Date())}
          href="/nytaarsquiz/"
          title="Nytårsquiz"
          text="Tre spor: året 2026, børn og par. Med pointtavle."
          play="Spil nytårsquizzen"
          variant="app"
        />
      <AppChooserTools />
      <div className="mt-6">
        <GroupedDecks variant="app" />
      </div>
      <div className="mt-4">
        <AppSection title="Andre måder at spille på">
          {modes.map((m) => (
            <AppRow
              key={m.href}
              href={m.href}
              label={<span className="font-semibold">{m.title}</span>}
              detail={m.href === "/spil/shuffle-all/" ? "Alle de bunker, du har åbnet, blandet i én bunke." : m.text}
              media={<DeckBack categoryId={m.deck} className="h-[52px] w-[38px] rounded-md ring-1 ring-black/10" />}
            />
          ))}
        </AppSection>
        <WorkPackRow />
      </div>
    </AppScreen>
  );
}
