import { notFound } from "next/navigation";
import { MissingScreen } from "@/components/app/MissingScreen";
import { workDeckById, workDecks } from "@/data/questions/arbejdsplads";
import { WORK_PACK_LIVE } from "@/purchases/products";
import { WorkDeckLoader } from "./WorkDeckLoader";

interface Props {
  params: Promise<{ bunke: string }>;
}

export function generateStaticParams() {
  return workDecks.map((d) => ({ bunke: d.id }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: Props) {
  if (!WORK_PACK_LIVE) return { title: "Siden findes ikke" };
  return { title: workDeckById.get((await params).bunke)?.name ?? "Spil" };
}

/** A deck of the workplace pack on the felt. Locked without the purchase (WorkDeck), and not there while the
 * pack is switched off: website links to /spil/ open the app, so the address can be reached from outside. */
export default async function ArbejdspladsBunke({ params }: Props) {
  if (!WORK_PACK_LIVE) return <MissingScreen />;
  const deck = workDeckById.get((await params).bunke);
  if (!deck) notFound();
  return <WorkDeckLoader deckId={deck.id} name={deck.name} questions={deck.questions} />;
}
