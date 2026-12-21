"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { iap } from "@/locale/iap";
import { tap } from "@/lib/platform";
import { useFeed } from "@/feed/useFeed";
import { canOffer, isDeckLocked } from "@/purchases/entitlements";
import { getPurchaseStore, usePurchaseState } from "@/purchases/access";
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

/**
 * The purchase window of "Alle bunker": what the purchase opens, the store's price, Buy, Restore and Close.
 * Honest and short: one product, no countdowns, no pressure. Shown as a screen of its own (route /laas-op/ and /unlock/).
 */
export function Paywall({ decks, homeHref }: { decks: { id: string; name: string }[]; homeHref: string }) {
  const feed = useFeed();
  const names = new Map(decks.map(d => [d.id, d.name]));
  for (const d of feed.values()) names.set(d.id, d.name);
  const deckNames = [...names].filter(([id]) => isDeckLocked(id, { selling: true, owned: false, legacy: false }, feed)).map(([,name]) => name);
  const freeCount = names.size - deckNames.length;
  const router = useRouter();
  const state = usePurchaseState();
  const store = getPurchaseStore();

  useEffect(() => {
    void store?.loadPrice();
    return () => store?.clearNotice();
  }, [store, state.ready, state.selling]);

  const close = () => {
    tap();
    if (window.history.length > 1) router.back();
    else router.replace(homeHref);
  };

  const busy = state.busy !== "none";
  const offer = canOffer(state);
  const notice = state.notice ? NOTICE_TEXT[state.notice] : null;

  return (
    <div className="px-4 pb-8">
      {offer ? (
        <>
          <p className="text-[17px] leading-snug">{iap.lead(deckNames.length)}</p>
          <h2 className="mt-6 text-[13px] font-semibold text-blaek-2">{iap.listTitle}</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {deckNames.map((name) => (
              <li key={name} className="rounded-full bg-flade px-3 py-1 text-[15px] ring-1 ring-streg">
                {name}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[15px] leading-snug text-blaek-2">{iap.free(freeCount)}</p>
          <p className="mt-2 text-[15px] leading-snug text-blaek-2">{iap.once}</p>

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
