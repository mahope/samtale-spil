"use client";

import { useEffect, useState } from "react";
import { SHOW_APP_PROMO } from "@/config/stores";
import { site } from "@/locale/site";
import { NUDGE_EVENT } from "@/lib/appPromo";
import "@/lib/installPrompt"; // catches beforeinstallprompt from the first page on
import { track } from "@/utils/track";
import { StoreButtons } from "./StoreButtons";

/**
 * The quiet box after ten cards turned in a session ("Få kortene i appen"), at most once every 7
 * days (src/lib/appPromo.ts). Mounted once in the root layout of the websites; the card component
 * fires NUDGE_EVENT. It is closable and sits in the corner, not over the card in the middle.
 */
export function AppNudge() {
  const texts = site.promo;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!SHOW_APP_PROMO) return;
    const show = () => {
      setOpen(true);
      track("app_skub_vist");
    };
    window.addEventListener(NUDGE_EVENT, show);
    return () => window.removeEventListener(NUDGE_EVENT, show);
  }, []);

  if (!SHOW_APP_PROMO || !texts || !open) return null;
  return (
    <aside
      aria-label={texts.nudgeTitle}
      className="fixed inset-x-3 bottom-3 z-40 rounded-2xl bg-flade p-4 shadow-lg ring-1 ring-streg pb-safe sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-80"
    >
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label={texts.close}
        className="absolute right-1.5 top-1.5 inline-flex size-11 items-center justify-center rounded-full hover:bg-streg"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <h2 className="pr-10 text-base font-bold">{texts.nudgeTitle}</h2>
      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[0.95rem] text-blaek-2">
        {texts.nudgePerks.map((perk) => (
          <li key={perk}>{perk}</li>
        ))}
      </ul>
      <div className="mt-3 text-[0.95rem]">
        <StoreButtons texts={{ ios: texts.ios, android: texts.android }} placement="efter-10-kort" />
      </div>
    </aside>
  );
}
