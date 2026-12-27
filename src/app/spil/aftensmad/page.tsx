import type { Metadata } from "next";
import { appScreenMetadata } from "@/config/site";
import { closingCards, deckCards } from "@/data/deckCards";
import { AftensmadLoader } from "./AftensmadLoader";

export const metadata: Metadata = appScreenMetadata("Aftensmad: tre kort til familiebordet");

export default function AftensmadPage() {
  // All three cards are light ones
  return <AftensmadLoader decks={deckCards(["familie", "boern", "barndom"], "let")} closing={closingCards()} />;
}
