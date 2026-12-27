"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { site } from "@/locale/site";
import { cardsTurned, subscribeCardTurns } from "@/lib/appPromo";
import { hasInstallPrompt, openInstallPrompt, subscribeInstallPrompt } from "@/lib/installPrompt";
import { currentInstallOffer, pauseInstallOffer } from "@/lib/installTilbud";
import { track } from "@/utils/track";

// Kept for the page load, not per deck: the card is counted once, and closing it holds even if storage fails
let counted = false;
let closed = false;

/**
 * A small card under the game's buttons, offering to save the website on the home screen after three
 * cards. Not a dialog: it takes no focus and covers nothing. Websites only (src/lib/installTilbud.ts).
 */
export function InstallTilbud() {
  if (process.env.APP_BUILD === "1") return null;
  return <Offer />;
}

function Offer() {
  const texts = site.promo;
  const cards = useSyncExternalStore(subscribeCardTurns, cardsTurned, () => 0);
  const hasPrompt = useSyncExternalStore(subscribeInstallPrompt, hasInstallPrompt, () => false);
  const [gone, setGone] = useState(() => closed);
  const card = useRef<HTMLElement>(null);
  const kind = gone || !texts ? null : currentInstallOffer(cards, hasPrompt);

  useEffect(() => {
    if (!kind || counted || !card.current) return;
    const count = () => {
      if (counted) return;
      counted = true;
      track("app_installation_vist", { enhed: kind });
    };
    if (typeof IntersectionObserver === "undefined") return count();
    // On a phone the card can start below the edge of the screen: count it when half of it has been seen
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && count(), { threshold: 0.5 });
    observer.observe(card.current);
    return () => observer.disconnect();
  }, [kind]);

  if (!kind || !texts) return null;

  const close = () => {
    closed = true;
    setGone(true);
  };
  const dismiss = (kilde: "kort" | "browser") => {
    pauseInstallOffer();
    track("app_installation_afvist", { enhed: kind, kilde });
    close();
  };
  const install = async () => {
    track("app_installation_klik", { enhed: kind });
    const outcome = await openInstallPrompt();
    if (outcome === "dismissed") dismiss("browser");
    else close();
  };
  // The game listens for keys on window: there Space turns the card and Escape leaves the deck
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") dismiss("kort");
    if (e.key === "Escape" || e.key === " ") e.stopPropagation();
  };

  return (
    <section
      ref={card}
      aria-label={texts.installTitle}
      onKeyDown={onKeyDown}
      className="mb-6 w-full max-w-[23rem] rounded-2xl bg-white/10 px-4 py-3 text-white ring-1 ring-white/25"
    >
      <p className="font-semibold leading-snug">{texts.installTitle}</p>
      {kind === "ios" && <p className="mt-1 text-sm text-white/85">{texts.installIos}</p>}
      <div className="mt-2 flex items-center gap-2">
        {kind === "android" && (
          <button type="button" onClick={install} className="min-h-11 rounded-full bg-kridt px-5 font-bold text-kridt-blaek">
            {texts.installButton}
          </button>
        )}
        <button
          type="button"
          onClick={() => dismiss("kort")}
          className="min-h-11 min-w-11 rounded px-2 underline decoration-white/40 underline-offset-4 hover:text-white"
        >
          {texts.installLater}
        </button>
      </div>
    </section>
  );
}
