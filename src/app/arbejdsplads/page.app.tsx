import { AppScreen } from "@/components/app/AppScreen";
import { workDecks, workDeckHref } from "@/data/questions/arbejdsplads";
import { WorkPackScreen } from "./WorkPackScreen";

export const metadata = { title: "Arbejdspladspakken" };

/** The workplace pack in the Snakkespil app: the decks for a subscriber, the subscription for everyone else */
export default function ArbejdspladsSkaerm() {
  return (
    <AppScreen title="Arbejdspladspakken" back={{ href: "/", label: "Spil" }}>
      <WorkPackScreen
        decks={workDecks.map((d) => ({
          id: d.id,
          name: d.name,
          description: d.description,
          count: d.questions.length,
          href: workDeckHref(d.id),
          sample: d.questions[0].text,
        }))}
      />
    </AppScreen>
  );
}
