"use client";

import Link from "next/link";
import { iap } from "@/locale/iap";
import { IconLaas } from "@/components/app/icons";

/**
 * What a paid deck shows when it is opened without the purchase (a deep link, a reminder or a
 * saved favourite): a short explanation and the way to the purchase window. Never a blank screen.
 */
export function LockedDeck({ deckName, unlockHref, backHref }: { deckName: string; unlockHref: string; backHref: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-flade ring-1 ring-streg" aria-hidden="true">
        <IconLaas className="h-6 w-6" />
      </span>
      <h1 className="mt-5 text-2xl font-bold tracking-[-0.015em]">{iap.locked.title(deckName)}</h1>
      <p className="mt-3 text-[17px] leading-snug text-blaek-2">{iap.locked.text}</p>
      <Link
        href={unlockHref}
        className="app-press mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-bord px-6 font-bold text-white dark:bg-kridt dark:text-kridt-blaek"
      >
        {iap.locked.cta}
      </Link>
      <Link href={backHref} className="app-press mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 font-semibold ring-1 ring-streg">
        {iap.locked.back}
      </Link>
    </main>
  );
}
