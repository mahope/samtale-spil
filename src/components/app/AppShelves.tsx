"use client";

import { useFeed, isNew } from "@/feed/useFeed";
import { dates } from "@/feed/release.json";
import { site } from "@/locale/site";
import { ui } from "@/locale/ui";
import { DeckBox } from "@/components/deck/DeckParts";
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
  const feed = useFeed();
  const existing = new Set(shelves.flatMap((g) => g.decks.map((d) => d.id)));
  const additions = [...feed.values()].filter((d) => !existing.has(d.id));
  function items(group: (typeof shelves)[number]): ShelfDeck[] {
    const extra = additions.filter(
      (d) => d.group === group.id || (group === shelves[0] && !shelves.some((g) => g.id === d.group))
    );
    return [
      ...extra.map((d) => ({
        id: d.id,
        name: d.name,
        count: d.questions.length,
        familievenlig: false,
        href: (site.lang === "da" ? "/spil/ny/?id=" : "/play/new/?id=") + encodeURIComponent(d.id),
      })),
      ...group.decks,
    ];
  }
  return (
    <div className="space-y-6">
      {shelves.map((g) => {
        const decks = items(g);
        return (
          <section key={g.id} aria-labelledby={`gruppe-${g.id}`} data-bunkegruppe>
            <h2
              id={`gruppe-${g.id}`}
              className="px-4 text-xl font-bold tracking-[-0.015em] android:text-lg android:font-semibold"
            >
              {g.title}
            </h2>
            {/* Reset scroll snapping when a new first deck arrives after hydration. */}
            <div
              key={decks[0]?.id}
              className="app-shelf mt-2.5 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 pt-0.5"
            >
              {decks.map((d) => {
                const update = feed.get(d.id);
                const name = update?.name ?? d.name;
                const locked = isLocked(d.id);
                return (
                  <DeckBox
                    key={d.id}
                    categoryId={d.id}
                    name={name}
                    badge={
                      isNew(feed.dates.has(d.id) ? feed.dates.get(d.id) : (dates as Record<string, string | null>)[d.id])
                        ? ui.deck.newBadge
                        : undefined
                    }
                    count={update?.questions.length ?? d.count}
                    href={d.href}
                    familievenlig={d.familievenlig}
                    locked={locked}
                    lockedLabel={locked ? iap.lockedDeck(name) : undefined}
                  />
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
