import { notFound } from "next/navigation";
import { workDeckById, workDecks } from "@/data/questions/arbejdsplads";
import { WorkDeckLoader } from "./WorkDeckLoader";

interface Props {
  params: Promise<{ bunke: string }>;
}

export function generateStaticParams() {
  return workDecks.map((d) => ({ bunke: d.id }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: Props) {
  return { title: workDeckById.get((await params).bunke)?.name ?? "Spil" };
}

/** A deck of the workplace pack on the felt. Locked without the subscription (WorkDeck). */
export default async function ArbejdspladsBunke({ params }: Props) {
  const deck = workDeckById.get((await params).bunke);
  if (!deck) notFound();
  return <WorkDeckLoader deckId={deck.id} name={deck.name} questions={deck.questions} />;
}
