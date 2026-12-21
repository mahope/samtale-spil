"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { APP_STORE_LINKS, SHOW_APP_PROMO, storeUrl, type Store } from "@/config/stores";
import { site } from "@/locale/site";
import { track } from "@/utils/track";
import { BANNER_KEY, BANNER_PAUSE_MS, isPaused, pause } from "@/lib/appPromo";
import { detectStoreDevice } from "./DeviceStoreButtons";
import { StoreBadge } from "./StoreBadge";

const subscribeNever = () => () => {};
/** Server and first client render: nothing, so the page never shifts and hydration matches */
const hiddenOnServer = () => false;
const shouldShow = () => {
  // iPhone and iPad have Safari's own banner (the apple-itunes-app tag); the app build never gets here
  if (detectStoreDevice(navigator.userAgent, navigator.maxTouchPoints) === "ios") return false;
  return !isPaused(BANNER_KEY, BANNER_PAUSE_MS);
};

/**
 * A compact smart banner at the bottom edge for Android and desktop, on one row: the app icon, the name
 * and one line of text (both cut with an ellipsis, never wrapped), the official store badge and a close
 * button. It is fixed, and a spacer of the same height at the end of the footer keeps the page's last
 * lines clear of it; it sits in the footer of the content pages only, never on the game screens.
 * Android gets the Google Play badge, desktop both badges; the icon and text open /app/.
 */
export function AppBanner() {
  const texts = site.promo;
  const pathname = usePathname() ?? "";
  const eligible = useSyncExternalStore(subscribeNever, shouldShow, hiddenOnServer);
  const [closed, setClosed] = useState(false);
  const visible = SHOW_APP_PROMO && !!texts && eligible && !closed && !/^\/app\/?$/.test(pathname);
  useEffect(() => {
    if (visible) track("app_banner_vist", { placering: "banner" });
  }, [visible]);
  if (!visible || !texts) return null;

  const android = detectStoreDevice(navigator.userAgent, navigator.maxTouchPoints) === "android";
  const stores = (android ? (["android"] as Store[]) : (["ios", "android"] as Store[])).filter((s) => APP_STORE_LINKS[s]);
  const close = () => {
    pause(BANNER_KEY);
    setClosed(true);
  };

  return (
    <>
    {/* the bar is fixed: this keeps the last lines of the footer clear of it (same height, plus the safe area) */}
    <div aria-hidden="true" className="h-[calc(4rem+env(safe-area-inset-bottom))]" />
    <aside
      aria-label={texts.bannerTitle}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-streg bg-flade pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_12px_rgba(0,0,0,0.06)]"
    >
      <div className="mx-auto flex h-16 max-w-3xl items-center gap-2.5 pl-3 pr-1 sm:pl-6 sm:pr-4">
        <a href="/app/?ref=banner" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blaek">
          {/* eslint-disable-next-line @next/next/no-img-element -- the app icon from public/, static export */}
          <img src="/icons/icon-192.png" alt="" width={40} height={40} className="size-10 shrink-0 rounded-[10px]" />
          <span className="min-w-0">
            <span className="block overflow-hidden text-ellipsis whitespace-nowrap text-[0.95rem] font-bold leading-snug">{site.name}</span>
            <span className="block overflow-hidden text-ellipsis whitespace-nowrap text-sm leading-snug text-blaek-2">{texts.bannerText}</span>
          </span>
        </a>
        {stores.map((s) => (
          <a
            key={s}
            href={storeUrl(APP_STORE_LINKS[s] as string, s, "banner")}
            onClick={() => track("app_butik_klik", { butik: s, placering: "banner" })}
            className="shrink-0 rounded-[8px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blaek"
          >
            <StoreBadge store={s} height={40} />
          </a>
        ))}
        <button
          type="button"
          onClick={close}
          aria-label={texts.close}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-blaek-2 hover:bg-streg hover:text-blaek focus-visible:outline-2 focus-visible:outline-blaek"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </aside>
    </>
  );
}
