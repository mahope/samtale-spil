"use client";

import Link from "next/link";
import { ui } from "@/locale/ui";
import { useSearchParams } from "next/navigation";
import { useFeed } from "@/feed/useFeed";
import CategoryPlayClient from "../[categoryId]/CategoryPlayClient";

export function FeedGame() {
  const id = useSearchParams().get("id") ?? "";
  const deck = useFeed().get(id);
  return deck ? (
    <CategoryPlayClient key={id} categoryId={id} />
  ) : (
    <Link className="block p-6" href="/">
      {ui.play.back}
    </Link>
  );
}
