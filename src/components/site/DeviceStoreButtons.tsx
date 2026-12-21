"use client";

import { useSyncExternalStore } from "react";
import type { StoreTexts } from "./StoreButtons";
import { storeUrl, type Store, type StorePlacement } from "@/config/stores";
import { track } from "@/utils/track";

type StoreDevice = "ios" | "android" | "desktop";

export function detectStoreDevice(userAgent: string, maxTouchPoints: number): StoreDevice {
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh|MacIntel/i.test(userAgent) && maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "desktop";
}

const subscribeNever = () => () => {};
const serverDevice = (): StoreDevice => "desktop";
const clientDevice = () => detectStoreDevice(navigator.userAgent, navigator.maxTouchPoints);

/** Hydration starts with the same desktop fallback as the static export. */
export function DeviceStoreButtons({ texts, tone, links, placement }: {
  texts: StoreTexts;
  tone: "papir" | "filt";
  links: { ios: string | null; android: string | null };
  placement: StorePlacement;
}) {
  const device = useSyncExternalStore(subscribeNever, clientDevice, serverDevice);
  const stores = [
    { store: "ios" as Store, base: device !== "android" ? links.ios : null, label: texts.ios },
    { store: "android" as Store, base: device !== "ios" ? links.android : null, label: texts.android },
  ].flatMap((s) => (s.base ? [{ store: s.store, label: s.label, href: storeUrl(s.base, s.store, placement) }] : []));

  if (stores.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-3">
      {stores.map((s) => (
        <li key={s.store}>
          <a
            href={s.href}
            onClick={() => track("app_butik_klik", { butik: s.store, placering: placement })}
            className={`inline-flex min-h-12 items-center gap-2.5 rounded-xl px-5 font-semibold ${
              tone === "filt" ? "bg-white text-bord-dyb hover:bg-white/90" : "bg-blaek text-papir hover:opacity-90"
            }`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
              <path d="M12 7.5v7M9 12l3 3 3-3" />
            </svg>
            {s.label}
          </a>
        </li>
      ))}
    </ul>
  );
}
