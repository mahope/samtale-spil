"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { AppRow, AppSection } from "@/components/app/AppList";
import { DeckBack } from "@/components/deck/DeckParts";
import { PLAY_PACKAGE } from "@/config/stores";
import { nativePlatform, openExternal, tap } from "@/lib/platform";
import { notePurchaseUi } from "@/lib/review";
import { WORK_EVENTS } from "@/purchases/events";
import { WORK_PRODUCT_ID } from "@/purchases/products";
import type { PurchaseNotice } from "@/purchases/store";
import { getWorkPackStore, useWorkPack } from "@/purchases/workPackAccess";
import { track } from "@/utils/track";

export interface WorkPackDeck {
  id: string;
  name: string;
  description: string;
  count: number;
  href: string;
  /** One card, so people can see what they pay for */
  sample: string;
}

const NOTICE: Record<PurchaseNotice, string> = {
  purchased: "Tak. Arbejdspladspakken er åben.",
  cancelled: "Købet blev afbrudt. Du er ikke blevet trukket.",
  pending: "Købet afventer godkendelse. Bunkerne åbner, når det er gennemført.",
  failed: "Købet lykkedes ikke. Prøv igen om lidt.",
  unavailable: "Abonnementet er ikke tilgængeligt lige nu. Prøv igen senere.",
  restored: "Dit abonnement er fundet. Bunkerne er åbne.",
  "nothing-to-restore": "Vi fandt intet aktivt abonnement på denne konto.",
  "restore-failed": "Det lykkedes ikke at gendanne. Tjek forbindelsen, og prøv igen.",
};

/** Apple's standard licence agreement, which the app uses; Apple requires the link next to a subscription */
const APPLE_TERMS = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";

const manageUrl = () =>
  nativePlatform() === "android"
    ? `https://play.google.com/store/account/subscriptions?sku=${WORK_PRODUCT_ID}&package=${PLAY_PACKAGE}`
    : "https://apps.apple.com/account/subscriptions";

const primary =
  "app-press inline-flex min-h-12 w-full items-center justify-center rounded-full bg-bord px-6 font-bold text-white disabled:opacity-60 dark:bg-kridt dark:text-kridt-blaek android:rounded-lg";
const secondary =
  "app-press inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 font-semibold ring-1 ring-streg disabled:opacity-60 android:rounded-lg android:ring-blaek-2/50";
const textLink = "inline-flex min-h-11 items-center underline underline-offset-4";

export function WorkPackScreen({ decks }: { decks: WorkPackDeck[] }) {
  const state = useWorkPack();
  const store = getWorkPackStore();
  const cards = decks.reduce((sum, d) => sum + d.count, 0);

  useEffect(() => {
    if (state.selling) void store?.loadPrice();
  }, [store, state.selling]);
  useEffect(() => () => store?.clearNotice(), [store]);

  const offer = state.ready && state.selling && !state.active;
  const shown = useRef(false);
  useEffect(() => {
    if (!offer || shown.current) return;
    shown.current = true;
    track(WORK_EVENTS.screenShown);
    notePurchaseUi();
  }, [offer]);

  const busy = state.busy !== "none";
  const notice = state.notice ? NOTICE[state.notice] : null;
  const status = (
    <p role="status" aria-live="polite" className={notice ? "mt-4 text-[15px] leading-snug" : "sr-only"}>
      {notice}
    </p>
  );

  if (state.active) {
    return (
      <div className="pb-8" data-arbejdsplads="aaben">
        <AppSection title="Vælg en bunke til mødet">
          {decks.map((d) => (
            <AppRow
              key={d.id}
              href={d.href}
              label={<span className="font-semibold">{d.name}</span>}
              detail={`${d.description}. ${d.count} kort.`}
              media={<DeckBack categoryId={d.id} className="h-[52px] w-[38px] rounded-md ring-1 ring-black/10" />}
            />
          ))}
        </AppSection>
        <div className="px-4">
          <HowTo />
          {status}
          {state.selling && (
            <button type="button" data-ripple className={`mt-6 ${secondary}`} onClick={() => openExternal(manageUrl())}>
              Administrér abonnementet
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 pb-8" data-arbejdsplads="laast">
      <p className="text-[17px] leading-snug">
        {decks.length} bunker med {cards} kort til teammøder. Den, der holder mødet, har kortene på sin telefon. De andre skal hverken have appen eller en konto.
      </p>

      <ul className="mt-5 space-y-2">
        {decks.map((d) => (
          <li key={d.id} className="flex gap-3 rounded-2xl bg-flade p-3 ring-1 ring-streg">
            <DeckBack categoryId={d.id} className="h-[70px] w-[50px] shrink-0 rounded-md ring-1 ring-black/10" />
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold leading-snug">
                {d.name} <span className="font-sans text-[13px] font-normal text-blaek-2">{d.count} kort</span>
              </h2>
              <p className="mt-1 text-[15px] leading-snug text-blaek-2">»{d.sample}«</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6 space-y-3">
        {state.selling ? (
          <>
            {state.price && (
              <p>
                <span className="block text-2xl font-bold">{state.price} om året</span>
                <span className="mt-1 block text-[15px] leading-snug text-blaek-2">
                  Abonnementet varer et år og fornyes automatisk, indtil du opsiger det. Opsig senest 24 timer før fornyelsen i{" "}
                  {nativePlatform() === "android" ? "Google Play" : "App Store"} under dine abonnementer.
                </span>
              </p>
            )}
            <button
              type="button"
              data-ripple
              className={primary}
              disabled={busy || !state.price}
              onClick={() => {
                tap();
                void store?.buy();
              }}
            >
              {state.busy === "buying" ? "Et øjeblik" : "Start abonnement"}
            </button>
            {!state.price && <p className="text-[15px] text-blaek-2">Prisen kan ikke hentes lige nu. Prøv igen om lidt.</p>}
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
              {state.busy === "restoring" ? "Et øjeblik" : "Gendan køb"}
            </button>
          </>
        ) : (
          state.ready && <p className="text-[15px] leading-snug text-blaek-2">Abonnementet kan ikke købes i denne udgave af appen.</p>
        )}
      </div>
      {status}

      <p className="mt-5 text-[15px] leading-snug text-blaek-2">
        Arbejdspladspakken er et særskilt abonnement og er ikke en del af engangskøbet Alle bunker. Resten af appen er uændret, hvis du ikke køber.
      </p>
      <HowTo />
      <p className="mt-4 flex flex-wrap gap-x-5 text-[15px]">
        <Link href="/privatliv/" className={textLink}>
          Privatliv
        </Link>
        {nativePlatform() !== "android" && (
          <button type="button" className={textLink} onClick={() => openExternal(APPLE_TERMS)}>
            Vilkår for brug
          </button>
        )}
      </p>
    </div>
  );
}

function HowTo() {
  return (
    <section className="mt-7">
      <h2 className="text-lg font-bold">Sådan bruger I kortene</h2>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px] leading-snug">
        <li>Sæt 15 minutter af, og vælg én bunke.</li>
        <li>Træk et kort, læs det højt, og giv alle lidt tid til at tænke.</li>
        <li>Tag en runde. Alle må sige pas uden at forklare hvorfor.</li>
        <li>Slut med at aftale én ting, I gør anderledes.</li>
      </ol>
      <p className="mt-3 text-[15px] leading-snug text-blaek-2">
        Kortene er til samtalen. De erstatter ikke en APV eller hjælp fra ledelsen, arbejdsmiljørepræsentanten eller tillidsrepræsentanten, når noget er alvorligt.
      </p>
    </section>
  );
}
