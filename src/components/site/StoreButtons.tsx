import { DeviceStoreButtons } from "./DeviceStoreButtons";
import { APP_STORE_LINKS, SHOW_APP_PROMO } from "@/config/stores";
import type { StorePlacement } from "@/config/stores";

export type StoreTexts = { ios: string; android: string };

export const STORE_TEXTS_DA: StoreTexts = {
  ios: "Hent i App Store",
  android: "Hent på Google Play",
};

/** Store promotion is omitted entirely from the native app build. */
export function StoreButtons({ texts = STORE_TEXTS_DA, tone = "papir", placement }: {
  texts?: StoreTexts;
  tone?: "papir" | "filt";
  placement: StorePlacement;
}) {
  if (!SHOW_APP_PROMO) return null;
  return <DeviceStoreButtons texts={texts} tone={tone} links={APP_STORE_LINKS} placement={placement} />;
}
