"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { AppRow, AppSection } from "@/components/app/AppList";
import { DeckBack } from "@/components/deck/DeckParts";
import { danishDateKey } from "@/lib/dagDato";
import { visJul } from "@/lib/jul";

const noSubscribe = () => () => {};

export interface JulSpotlightDeck {
  deckId: string;
  /** The deck's play screen */
  href: string;
  /** The deck's name */
  name: string;
  /** One line about the deck */
  text: string;
  /** Label of the button */
  play: string;
}

interface Props {
  /** The day the page was built; the browser follows the Danish date from then on */
  buildKey: string;
  title: string;
  /** Shown above the two decks on the websites */
  text: string;
  decks: JulSpotlightDeck[];
  /** "app" is list rows for the Spil/Play tab, "site" a banner for the websites */
  variant?: "site" | "app";
  /** For tests: the date to use instead of the clock */
  today?: string;
  /** Inside a page that already has its own width and padding */
  flush?: boolean;
}

/**
 * The two Juleaften decks, featured 21 to 25 December (src/lib/jul.ts): at the top of the Spil/Play tab and on
 * the front pages. Renders nothing on the other days; the New Year spotlight takes over 26 December. The static
 * export is built once, so the date is read in the browser (the build day is only what the server markup and the
 * first render show).
 */
export function JulSpotlight({ buildKey, title, text, decks, variant = "site", today, flush = false }: Props) {
  const key = useSyncExternalStore(noSubscribe, () => today ?? danishDateKey(new Date()), () => today ?? buildKey);
  if (!visJul(key)) return null;
  if (variant === "app") {
    return (
      <div data-jul-spotlight>
        <AppSection title={title}>
          {decks.map((d) => (
            <AppRow
              key={d.deckId}
              href={d.href}
              label={<span className="font-semibold">{d.name}</span>}
              detail={d.text}
              media={<DeckBack categoryId={d.deckId} className="h-[52px] w-[38px] rounded-md ring-1 ring-black/10" />}
            />
          ))}
        </AppSection>
      </div>
    );
  }
  return (
    <section aria-label={title} data-jul-spotlight className={flush ? "pt-8" : "mx-auto max-w-6xl px-4 pt-10 sm:px-6"}>
      <div className="rounded-2xl bg-flade p-4 ring-1 ring-streg sm:p-5">
        <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
        <p className="mt-1 max-w-2xl text-blaek-2">{text}</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {decks.map((d) => (
            <li key={d.deckId} className="flex items-center gap-4 rounded-xl bg-white p-3 ring-1 ring-streg dark:bg-flade-2">
              <DeckBack categoryId={d.deckId} className="h-20 w-14 shrink-0 rounded-lg ring-1 ring-black/10" />
              <div className="min-w-0 flex-1">
                <h3 className="font-bold">{d.name}</h3>
                <p className="mt-0.5 text-sm leading-snug text-blaek-2">{d.text}</p>
                <Link
                  href={d.href}
                  className="mt-2 inline-flex min-h-12 items-center rounded-full bg-bord px-5 font-bold text-white dark:bg-kridt dark:text-kridt-blaek"
                >
                  {d.play}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
