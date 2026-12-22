"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { iap } from "@/locale/iap";
import { tap } from "@/lib/platform";
import { useFeed } from "@/feed/useFeed";
import { notePurchaseUi } from "@/lib/review";
import { track } from "@/utils/track";
import { canOffer } from "@/purchases/entitlements";
import { getPurchaseStore, usePurchaseState } from "@/purchases/access";
import { PURCHASE_EVENTS, sourceFromQuery } from "@/purchases/events";
import { isNewYearOffer } from "@/purchases/offer";
import { paywallWithFeed, type PaywallDeck, type PaywallSample } from "@/purchases/samples";
import type { PurchaseNotice } from "@/purchases/store";

const NOTICE_TEXT: Record<PurchaseNotice, string> = {
  purchased: iap.notices.purchased,
  cancelled: iap.notices.cancelled,
  pending: iap.notices.pending,
  failed: iap.notices.failed,
  unavailable: iap.notices.unavailable,
  restored: iap.notices.restored,
  "nothing-to-restore": iap.notices.nothingToRestore,
  "restore-failed": iap.notices.restoreFailed,
};

const primary =
  "app-press inline-flex min-h-12 w-full items-center justify-center rounded-full bg-bord px-6 font-bold text-white disabled:opacity-60 dark:bg-kridt dark:text-kridt-blaek android:rounded-lg";
const secondary =
  "app-press inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 font-semibold ring-1 ring-streg disabled:opacity-60 android:rounded-lg android:ring-blaek-2/50";

const noSubscribe = () => () => {};

/**
 * The purchase window of "Alle bunker": the decks it opens (names and card counts), a few example
 * cards, the store's price, "one-time purchase, no subscription", Buy and Restore. Honest and short:
 * one product, no pressure. Until 6 January 2027 a note says the price rises afterwards (src/purchases/offer.ts).
 * Shown as a screen of its own (route /laas-op/ and /unlock/); `?kilde=` says where it was opened from.
 */
export function Paywall({ decks: bundledDecks, samples, freeCount: bundledFree, homeHref }: { decks: PaywallDeck[]; samples: PaywallSample[]; freeCount: number; homeHref: string }) {
  // Decks the card feed has added or renamed since the app was built
  const { decks, freeCount } = paywallWithFeed(bundledDecks, bundledFree, useFeed());
  const router = useRouter();
  const state = usePurchaseState();
  const store = getPurchaseStore();
  // Read in the browser only: the exported HTML must not carry the build day's answer
  const newYear = useSyncExternalStore(noSubscribe, () => isNewYearOffer(new Date()), () => false);
  const query = useSyncExternalStore(noSubscribe, () => window.location.search, () => "");
  const source = sourceFromQuery(new URLSearchParams(query).get("kilde"));

  useEffect(() => {
    void store?.loadPrice();
    return () => store?.clearNotice();
  }, [store, state.ready, state.selling]);

  const busy = state.busy !== "none";
  const offer = canOffer(state);

  // One "screen shown" per visit, once the screen really offers the purchase
  const shown = useRef(false);
  useEffect(() => {
    if (!offer || shown.current) return;
    shown.current = true;
    track(PURCHASE_EVENTS.screenShown, { kilde: source });
    notePurchaseUi();
  }, [offer, source]);

  const close = () => {
    tap();
    if (window.history.length > 1) router.back();
    else router.replace(homeHref);
  };

  const notice = state.notice ? NOTICE_TEXT[state.notice] : null;

  return (
    <div className="px-4 pb-8">
      {offer ? (
        <>
          <p className="text-[17px] leading-snug">{iap.lead(decks.length)}</p>

          {samples.length > 0 && (
            <>
              <h2 className="mt-6 text-[13px] font-semibold text-blaek-2">{iap.sampleTitle}</h2>
              <ul className="mt-2 space-y-2">
                {samples.map((s) => (
                  <li key={s.deck} className="rounded-2xl bg-flade px-4 py-3 ring-1 ring-streg">
                    <p className="text-[13px] font-semibold text-blaek-2">{s.deck}</p>
                    <p className="mt-1 text-[17px] leading-snug">{s.text}</p>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h2 className="mt-6 text-[13px] font-semibold text-blaek-2">{iap.listTitle}</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {decks.map((d) => (
              <li key={d.id} className="rounded-full bg-flade px-3 py-1 text-[15px] ring-1 ring-streg">
                {d.name}
                <span className="ml-2 text-[13px] text-blaek-2">{iap.deckCount(d.count)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[15px] leading-snug text-blaek-2">{iap.free(freeCount)}</p>
          <p className="mt-2 text-[15px] font-semibold leading-snug">{iap.once}</p>
          {newYear && <p className="mt-2 text-[15px] leading-snug">{iap.newYear}</p>}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              data-ripple
              className={primary}
              disabled={busy || !state.ready || !state.price}
              onClick={() => {
                tap();
                void store?.buy();
              }}
            >
              {state.busy === "buying" ? iap.working : state.price ? iap.buyFor(state.price) : iap.buy}
            </button>
            {state.ready && !state.price && <p className="text-[15px] text-blaek-2">{iap.priceMissing}</p>}
            <button
              type="button"
              data-ripple
              className={secondary}
              disabled={busy}
              onClick={() => {
                tap();
                void store?.restore();
              }}
            >
              {state.busy === "restoring" ? iap.working : iap.restore}
            </button>
          </div>
        </>
      ) : (
        <div>
          <h2 className="text-xl font-bold">{!state.selling ? iap.name : state.owned ? iap.ownedTitle : iap.legacyTitle}</h2>
          <p className="mt-2 text-[17px] leading-snug">{!state.selling ? iap.notSold : state.owned ? iap.ownedText : iap.legacyText}</p>
        </div>
      )}

      <p role="status" aria-live="polite" className={`mt-4 text-[15px] leading-snug ${notice ? "" : "sr-only"}`}>
        {notice}
      </p>

      <div className="mt-6">
        <button type="button" data-ripple className={offer ? secondary : primary} onClick={close}>
          {iap.close}
        </button>
      </div>
    </div>
  );
}
