"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { AppRow } from "./AppList";
import { IconDel, IconStjerne } from "./icons";
import { appVersion, nativePlatform, openExternal, shareText, tap } from "@/lib/platform";
import { liveStorePage, reviewUrl, STORE_PAGE_LIVE } from "@/config/stores";

const noSubscribe = () => () => {};

/**
 * "Del appen": the share sheet in the app, Web Share or the clipboard in a browser. With `store`,
 * the app shares its store page on the platform it runs on (App Store on iOS, Play on Android),
 * and `url` (the website) where that store page is not live yet. `store.country` pins the App
 * Store storefront ("dk" for the Danish half); without it Apple shows the reader's own.
 */
export function AppShareRow({
  label,
  text,
  url,
  copied,
  store,
}: {
  label: string;
  text: string;
  url: string;
  copied: string;
  store?: { country?: string };
}) {
  const [status, setStatus] = useState<string | null>(null);
  return (
    <AppRow
      label={label}
      detail={status ?? undefined}
      icon={<IconDel className="h-[19px] w-[19px]" />}
      tone="#b9831c"
      onClick={async () => {
        const link = (store && liveStorePage(nativePlatform(), store.country)) || url;
        const result = await shareText(text, link);
        setStatus(result === "kopieret" ? copied : null);
      }}
    />
  );
}

/**
 * "Bedøm appen": opens the store's review page (the App Store's write-a-review sheet, the Play
 * listing). A row the player taps, never a pop-up. Only inside the app and only where the store
 * page is live, so a browser or Android before Google's approval shows nothing.
 */
export function AppRateRow({ label }: { label: string }) {
  // The static export renders "web"; the app's own platform comes in after hydration
  const platform = useSyncExternalStore(noSubscribe, nativePlatform, () => "web" as const);
  if (platform === "web" || !STORE_PAGE_LIVE[platform]) return null;
  const url = reviewUrl(platform);
  return (
    <AppRow
      label={label}
      icon={<IconStjerne className="h-[19px] w-[19px]" />}
      tone="#4f5fae"
      onClick={() => {
        tap();
        openExternal(url);
      }}
    />
  );
}

/** The installed app's version and build; the package version in a browser preview */
export function AppVersion({ name, fallback }: { name: string; fallback: string }) {
  const [version, setVersion] = useState(fallback);
  useEffect(() => {
    appVersion().then((v) => v && setVersion(v));
  }, []);
  return (
    <>
      {name} {version}
    </>
  );
}
