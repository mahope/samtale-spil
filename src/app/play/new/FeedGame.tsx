"use client";

import Link from "next/link";
import { ui } from "@/locale/ui";
import { useSearchParams } from "next/navigation";
import { useFeed } from "@/feed/useFeed";
import { PlayDeckLoader } from "@/intl/PlayDeckLoader";

export function FeedGame() {
  const id = useSearchParams().get("id") ?? "";
  const deck = useFeed().get(id);
  return deck ? (
    <PlayDeckLoader key={id} deckId={id} name={deck.name} questions={deck.questions} sharePath="/" />
  ) : (
    <Link className="block p-6" href="/">
      {ui.play.back}
    </Link>
  );
}
