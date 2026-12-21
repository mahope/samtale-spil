"use client";

import { useSyncExternalStore } from "react";
import type { StoreTexts } from "./StoreButtons";
import { storeUrl, type Store, type StorePlacement } from "@/config/stores";
import { track } from "@/utils/track";
import { BADGE_LANG, StoreBadge } from "./StoreBadge";

type StoreDevice = "ios" | "android" | "desktop";

export function detectStoreDevice(userAgent: string, maxTouchPoints: number): StoreDevice {
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh|MacIntel/i.test(userAgent) && maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "desktop";
}

const subscribeNever = () => () => {};
const serverDevice = (): StoreDevice => "desktop";
const clientDevice = () => detectStoreDevice(navigator.userAgent, navigator.maxTouchPoints);

/** The quiet text link to the other store under the badge on a phone */
const OTHER_STORE: Record<"da" | "en", Record<Store, string>> = {
  da: { ios: "Har du iPhone? Hent i App Store", android: "Har du Android? Hent i Google Play" },
  en: { ios: "On iPhone? Get it on the App Store", android: "On Android? Get it on Google Play" },
};

/**
 * The official badge for the visitor's phone (Android: Google Play, iPhone and iPad: App Store), with a
 * small text link to the other store; both badges on a computer or an unknown device. Hydration starts
 * with the same desktop fallback as the static export.
 */
export function DeviceStoreButtons({ links, placement, height = 44 }: {
  /** The texts are the badges' own words (alt text); kept for the callers, the badge files carry them */
  texts?: StoreTexts;
  tone?: "papir" | "filt";
  links: { ios: string | null; android: string | null };
  placement: StorePlacement;
  height?: number;
}) {
  const device = useSyncExternalStore(subscribeNever, clientDevice, serverDevice);
  const live = (["ios", "android"] as Store[]).flatMap((store) =>
    links[store] ? [{ store, href: storeUrl(links[store] as string, store, placement) }] : []
  );
  if (live.length === 0) return null;
  const mine = device === "desktop" ? null : live.find((s) => s.store === device);
  const badges = mine ? [mine] : live;
  const other = mine ? live.find((s) => s.store !== device) : undefined;
  const click = (store: Store) => () => track("app_butik_klik", { butik: store, placering: placement });

  return (
    <div>
      <ul className="flex flex-wrap items-center gap-3">
        {badges.map((s) => (
          <li key={s.store}>
            <a
              href={s.href}
              onClick={click(s.store)}
              className="inline-block rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blaek"
            >
              <StoreBadge store={s.store} height={height} />
            </a>
          </li>
        ))}
      </ul>
      {other && (
        <a href={other.href} onClick={click(other.store)} className="mt-2 inline-flex min-h-8 items-center text-sm text-blaek-2 underline hover:text-blaek">
          {OTHER_STORE[BADGE_LANG][other.store]}
        </a>
      )}
    </div>
  );
}
