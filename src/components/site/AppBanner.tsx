"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { SHOW_APP_PROMO, APP_STORE_LINKS } from "@/config/site";
import { storeUrl } from "@/config/stores";
import { site } from "@/locale/site";
import { track } from "@/utils/track";
import { BANNER_KEY, BANNER_PAUSE_MS, isPaused, pause } from "@/lib/appPromo";
import { detectStoreDevice } from "./DeviceStoreButtons";

const subscribeNever = () => () => {};
/** Server and first client render: nothing, so the page never shifts and hydration matches */
const hiddenOnServer = () => false;
const shouldShow = () => {
  // iPhone and iPad have Safari's own banner (the apple-itunes-app tag); the app build never gets here
  if (detectStoreDevice(navigator.userAgent, navigator.maxTouchPoints) === "ios") return false;
  return !isPaused(BANNER_KEY, BANNER_PAUSE_MS);
};

/**
 * A slim closable banner at the bottom edge for Android and desktop. It is fixed, so it takes no room in
 * the page (no layout shift), and it sits in the footer of the content pages only, never on the game
 * screens, so it cannot cover a card. Android goes straight to Google Play, desktop to /app/ (with the QR code).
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

  const android = detectStoreDevice(navigator.userAgent, navigator.maxTouchPoints) === "android" && APP_STORE_LINKS.android;
  const href = android ? storeUrl(APP_STORE_LINKS.android as string, "android", "banner") : "/app/?ref=banner";
  const close = () => {
    pause(BANNER_KEY);
    setClosed(true);
  };

  return (
    <>
    {/* the bar is fixed: this keeps the last lines of the footer clear of it */}
    <div aria-hidden="true" className="h-[4.5rem]" />
    <aside
      aria-label={texts.bannerTitle}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-streg bg-flade pb-safe shadow-[0_-4px_16px_rgba(0,0,0,0.08)]"
    >
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2.5 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.95rem] font-bold">{texts.bannerTitle}</p>
          <p className="truncate text-sm text-blaek-2">{texts.bannerText}</p>
        </div>
        <a
          href={href}
          onClick={android ? () => track("app_butik_klik", { butik: "android", placering: "banner" }) : undefined}
          className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-blaek px-5 text-[0.95rem] font-semibold text-papir hover:opacity-90"
        >
          {android ? texts.android : texts.more}
        </a>
        <button
          type="button"
          onClick={close}
          aria-label={texts.close}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-streg"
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
