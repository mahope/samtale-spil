"use client";

import Link from "next/link";
import { DeckBack } from "@/components/deck/DeckParts";
import { getDeck } from "@/data/decks";
import { ui } from "@/locale/ui";
import { IconLaas } from "./icons";
import { useIsDeckLocked } from "@/purchases/access";
import { iap } from "@/locale/iap";

export interface ShelfDeck {
  id: string;
  name: string;
  count: number;
  href: string;
  familievenlig?: boolean;
}

/**
 * The decks as shelves of card boxes that scroll sideways, one shelf per audience (each app's first tab).
 * A paid deck without the purchase shows a lock mark; it still opens, because three cards can be tried (src/purchases/trial.ts).
 */
export function AppShelves({
  shelves,
}: {
  shelves: { id: string; title: string; decks: ShelfDeck[] }[];
}) {
  const isLocked = useIsDeckLocked();
  return (
    <div className="space-y-6">
      {shelves.map((g) => (
        <section key={g.id} aria-labelledby={`gruppe-${g.id}`} data-bunkegruppe>
          <h2 id={`gruppe-${g.id}`} className="px-4 text-xl font-bold tracking-[-0.015em] android:text-lg android:font-semibold">
            {g.title}
          </h2>
          <div className="app-shelf mt-2.5 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 pt-0.5">
            {g.decks.map((d) => {
              const locked = isLocked(d.id);
              return (
                <DeckBox
                  key={d.id}
                  categoryId={d.id}
                  name={d.name}
                  count={d.count}
                  href={d.href}
                  familievenlig={d.familievenlig}
                  locked={locked}
                  lockedLabel={locked ? iap.lockedDeck(d.name) : undefined}
                />
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/**
 * A deck as a standing card box for the app's shelves: the patterned back with the mark and
 * the count, the name under it. Large tap target, no hover.
 */
function DeckBox({
  categoryId,
  name,
  count,
  href,
  familievenlig,
  locked,
  lockedLabel,
}: {
  categoryId: string;
  name: string;
  count: number;
  href: string;
  familievenlig?: boolean;
  /** A paid deck the person has not unlocked: shows a lock, and href leads to the purchase window */
  locked?: boolean;
  /** Spoken label of a locked deck ("Intimitet, låst. Åbner Alle bunker") */
  lockedLabel?: string;
}) {
  const deck = getDeck(categoryId);
  return (
    <Link
      href={href}
      aria-label={locked ? lockedLabel : undefined}
      data-laast={locked ? "ja" : undefined}
      data-familie={familievenlig === undefined ? undefined : familievenlig ? "ja" : "nej"}
      className="app-press group block w-[7.4rem] shrink-0 snap-start select-none"
    >
      <DeckBack
        categoryId={categoryId}
        className="relative flex aspect-[5/7] flex-col items-start justify-between rounded-[14px] p-3 shadow-[0_1px_0_rgb(0_0_0/0.08),0_6px_14px_-8px_rgb(0_0_0/0.45)] ring-1 ring-black/10 transition-transform duration-150 group-active:scale-[0.96]"
      >
        <span className="font-display text-[2.6rem] font-extrabold leading-none">{deck.mark}</span>
        <span className="self-start rounded-full bg-black/15 px-2 py-0.5 text-[11px] font-bold tabular-nums" style={{ color: deck.ink }}>
          {ui.deck.cards(count)}
        </span>
        {locked && (
          <span
            className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/25"
            style={{ color: deck.ink }}
            aria-hidden="true"
          >
            <IconLaas className="h-3.5 w-3.5" />
          </span>
        )}
      </DeckBack>
      <span className="mt-2 line-clamp-2 block text-[15px] font-semibold leading-tight">{name}</span>
    </Link>
  );
}
