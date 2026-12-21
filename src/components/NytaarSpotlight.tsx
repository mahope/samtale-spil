"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { AppRow, AppSection } from "@/components/app/AppList";
import { DeckBack } from "@/components/deck/DeckParts";
import { danishDateKey } from "@/lib/dagDato";
import { NYTAAR_DECK, visNytaar } from "@/lib/nytaar";

const noSubscribe = () => () => {};

interface Props {
  /** The day the page was built; the browser follows the Danish date from then on */
  buildKey: string;
  /** The deck's play screen */
  href: string;
  title: string;
  text: string;
  /** Label of the button */
  play: string;
  /** "app" is a list row for the Spil/Play tab, "site" a banner for the websites */
  variant?: "site" | "app";
  /** For tests: the date to use instead of the clock */
  today?: string;
  /** Inside a page that already has its own width and padding */
  flush?: boolean;
}

/**
 * The New Year deck, featured 26 December to 6 January (src/lib/nytaar.ts): at the top of the Spil/Play
 * tab and on the front pages. Renders nothing on the other days. The static export is built once, so the
 * date is read in the browser (the build day is only what the server markup and the first render show).
 */
export function NytaarSpotlight({ buildKey, href, title, text, play, variant = "site", today, flush = false }: Props) {
  const key = useSyncExternalStore(noSubscribe, () => today ?? danishDateKey(new Date()), () => today ?? buildKey);
  if (!visNytaar(key)) return null;
  if (variant === "app") {
    return (
      <div data-nytaar-spotlight>
        <AppSection>
          <AppRow
            href={href}
            label={<span className="font-semibold">{title}</span>}
            detail={text}
            media={<DeckBack categoryId={NYTAAR_DECK} className="h-[52px] w-[38px] rounded-md ring-1 ring-black/10" />}
          />
        </AppSection>
      </div>
    );
  }
  return (
    <section aria-label={title} data-nytaar-spotlight className={flush ? "pt-8" : "mx-auto max-w-6xl px-4 pt-10 sm:px-6"}>
      <div className="flex flex-wrap items-center gap-5 rounded-2xl bg-flade p-4 ring-1 ring-streg sm:gap-6 sm:p-5">
        <DeckBack categoryId={NYTAAR_DECK} className="h-24 w-[4.2rem] shrink-0 rounded-lg ring-1 ring-black/10" />
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
          <p className="mt-1 text-blaek-2">{text}</p>
        </div>
        <Link href={href} className="inline-flex min-h-12 items-center rounded-full bg-bord px-6 font-bold text-white dark:bg-kridt dark:text-kridt-blaek">
          {play}
        </Link>
      </div>
    </section>
  );
}
