"use client";

import Link from "next/link";
import { ui } from "@/locale/ui";
import { useSearchParams } from "next/navigation";
import { useFeed, useFeedReady } from "@/feed/useFeed";
import CategoryPlayClient from "../[categoryId]/CategoryPlayClient";

export function FeedGame() {
  const id = useSearchParams().get("id") ?? "";
  const deck = useFeed().get(id);
  // Before the saved feed is read, a deck it added is not missing, only not loaded yet
  if (!useFeedReady()) return <div className="filt min-h-dvh" />;
  return deck ? (
    <CategoryPlayClient key={id} categoryId={id} />
  ) : (
    <Link className="block p-6" href="/">
      {ui.play.back}
    </Link>
  );
}
