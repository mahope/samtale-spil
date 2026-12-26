"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { CardFace } from "@/components/deck/DeckParts";
import { ShareButton } from "@/components/ShareButton";
import { danishDateKey, tidligereDatoer, vaelgForDato } from "@/lib/dagDato";
import { dagensPulje } from "@/lib/nytaar";
import type { Question } from "@/types";
import { screens } from "@/locale/screens";
import { updatedDailyPool } from "@/intl/app/dailyPool";
import { useFeed } from "@/feed/useFeed";
import { useIsDeckLocked } from "@/purchases/access";

const t = screens.today;

export interface DailyPick {
  q: Question;
  deck: { name: string; slug: string };
}

const noSubscribe = () => () => {};
const cardParam = () => new URLSearchParams(window.location.search).get("card");
const noCard = () => null;
const dayText = (key: string) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString(screens.dateLocale, { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

/**
 * Today's card (the same card id as Snakkespil shows that day) and the past week.
 * In the app (app) the past cards open their deck, because the app has no /questions/ pages,
 * and a reminder opens the card it carried (?card=, src/intl/app/reminders.ts) even on a later day.
 */
export function DailyCard({ buildKey, pool: fullPool, app = false }: { buildKey: string; pool: DailyPick[]; app?: boolean }) {
  // Without the purchase the card of the day is drawn from the free decks only (same rule as Snakkespil)
  const isLocked = useIsDeckLocked();
  const feed = useFeed();
  const pool = updatedDailyPool(
    fullPool, p => p.q.categoryId,
    (p, d, q) => ({ q, deck: { ...p.deck, name: d.name } }), feed
  ).filter(p => !isLocked(p.q.categoryId));
  const key = useSyncExternalStore(noSubscribe, () => danishDateKey(new Date()), () => buildKey);
  const cardId = useSyncExternalStore(noSubscribe, app ? cardParam : noCard, noCard);
  if (!pool.length) return null;
  const { q, deck } = pool.find((p) => p.q.id === cardId) ?? vaelgForDato(key, dagensPulje(key, pool, (p) => p.q.categoryId, true));
  return (
    <>
      <section aria-label={t.region} className="mt-8">
        <div className="mx-auto max-w-[21rem] sm:mx-0 sm:max-w-[23rem]" data-kort>
          <CardFace categoryId={q.categoryId} categoryName={deck.name} question={q} className="aspect-[5/7]" />
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href={`/play/${deck.slug}/`} className="inline-flex min-h-12 items-center rounded-full bg-bord px-6 font-bold text-white dark:bg-kridt dark:text-kridt-blaek">
            {t.keepPlaying(deck.name)}
          </Link>
          <span className="rounded-full bg-flade ring-1 ring-streg">
            <ShareButton text={q.text} categoryName={t.shareName} path="/daily-question/" card={{ categoryId: q.categoryId, categoryName: deck.name, type: q.type }} />
          </span>
        </div>
      </section>
      <h2 className="mt-14 text-2xl font-bold sm:text-3xl">{t.pastWeek}</h2>
      <ol className="mt-5 divide-y divide-streg border-y border-streg">
        {tidligereDatoer(key, 7).map((day) => {
          const past = vaelgForDato(day, dagensPulje(day, pool, (p) => p.q.categoryId, true));
          return (
            <li key={day} data-kort className="flex flex-col gap-1 py-3.5 sm:flex-row sm:gap-6">
              <span className="w-48 shrink-0 text-sm font-semibold text-blaek-2">{dayText(day)}</span>
              <span>
                {past.q.text}{" "}
                <Link href={app ? `/play/${past.deck.slug}/` : `/questions/${past.deck.slug}/`} className="text-sm text-blaek-2 underline">{past.deck.name}</Link>
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );
}
