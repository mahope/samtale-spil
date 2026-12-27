import type { Metadata } from "next";
import { appScreenMetadata } from "@/config/site";
import { closingCards, deckCards } from "@/data/deckCards";
import { TRAPPEN_DECKS } from "./grupper";
import { TrappenLoader } from "./TrappenLoader";

export const metadata: Metadata = appScreenMetadata(
  "Trappen: 12 kort fra let til dyb",
  "Fire lette, fire personlige og fire dybe spørgsmål i rækkefølge, som i Arthur Arons 36 spørgsmål."
);

export default function TrappenPage() {
  return <TrappenLoader decks={deckCards(TRAPPEN_DECKS)} closing={closingCards()} />;
}
