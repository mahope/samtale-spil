"use client";

import Link from "next/link";
import { ui } from "@/locale/ui";
import { useSearchParams } from "next/navigation";
import { useFeed, useFeedReady } from "@/feed/useFeed";
import { PlayDeckLoader } from "@/intl/PlayDeckLoader";

export function FeedGame() {
  const id = useSearchParams().get("id") ?? "";
  const deck = useFeed().get(id);
  // Before the saved feed is read, a deck it added is not missing, only not loaded yet
  if (!useFeedReady()) return <div className="filt min-h-dvh" />;
  return deck ? (
    <PlayDeckLoader key={id} deckId={id} name={deck.name} questions={deck.questions} sharePath="/" />
  ) : (
    <Link className="block p-6" href="/">
      {ui.play.back}
    </Link>
  );
}
