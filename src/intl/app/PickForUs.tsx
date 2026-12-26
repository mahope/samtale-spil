"use client";

import { useFeed } from "@/feed/useFeed";
import { useRouter } from "next/navigation";
import { IconTerning } from "@/components/app/icons";
import { tap } from "@/lib/platform";
import { screens } from "@/locale/screens";
import { useIsDeckLocked } from "@/purchases/access";

/** The Play tab's quick choice: open a deck picked at random */
export function PickForUs({ decks }: { decks: { id: string; slug: string }[] }) {
  const router = useRouter();
  const feed = useFeed();
  const isLocked = useIsDeckLocked();
  return (
    <div className="px-4">
      <button
        type="button"
        data-ripple
        onClick={() => {
          tap();
          // Never a paid deck without the purchase
          const paths = new Map(decks.map(d => [d.id, `/play/${d.slug}/`]));
          for (const id of feed.keys()) if (!paths.has(id)) paths.set(id, `/play/new/?id=${id}`);
          const open = [...paths].filter(([id]) => !isLocked(id));
          if (open.length) router.push(open[Math.floor(Math.random() * open.length)][1]);
        }}
        className="app-press inline-flex min-h-9 items-center gap-1.5 rounded-full bg-flade px-3.5 text-[15px] font-semibold ring-1 ring-streg android:min-h-8 android:rounded-lg android:bg-transparent android:px-3 android:text-sm android:font-medium android:ring-blaek-2/50"
      >
        <IconTerning className="h-[1.1rem] w-[1.1rem]" />
        {screens.play.pickForUs}
      </button>
    </div>
  );
}
