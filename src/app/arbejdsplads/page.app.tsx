import { AppScreen } from "@/components/app/AppScreen";
import { MissingScreen } from "@/components/app/MissingScreen";
import { workDecks, workDeckHref } from "@/data/questions/arbejdsplads";
import { WORK_PACK_LIVE } from "@/purchases/products";
import { WorkPackScreen } from "./WorkPackScreen";

export const metadata = { title: WORK_PACK_LIVE ? "Arbejdspladspakken" : "Siden findes ikke" };

/** The workplace pack in the Snakkespil app: the decks for an owner, the purchase for everyone else. Not there while the pack is switched off. */
export default function ArbejdspladsSkaerm() {
  if (!WORK_PACK_LIVE) return <MissingScreen />;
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
