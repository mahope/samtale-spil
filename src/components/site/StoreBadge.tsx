import type { Store } from "@/config/stores";
import { site } from "@/locale/site";

/**
 * The official store badges, unchanged, as files in public/badges/: Apple's "Download on the App Store"
 * SVG (Apple marketing tools) and Google's "Get it on Google Play" PNG (play.google.com/intl/<locale>/badges),
 * the Google one trimmed of its transparent margin only, so both badges have the same visible height.
 * Rules: never recolour, crop or restyle them; keep at least a quarter of the height free around them;
 * 40 px is the smallest height on screen. The alt text is the badge's own text.
 */
const BADGES: Record<Store, Record<BadgeLang, { src: string; w: number; h: number }>> = {
  ios: {
    da: { src: "/badges/app-store-da.svg", w: 119.664, h: 40 },
    en: { src: "/badges/app-store-en.svg", w: 119.664, h: 40 },
  },
  android: {
    da: { src: "/badges/google-play-da.png", w: 646, h: 192 },
    en: { src: "/badges/google-play-en.png", w: 564, h: 168 },
  },
};

export type BadgeLang = "da" | "en";

/** The badge language of the website: Danish on snakkespil.dk, English everywhere else */
export const BADGE_LANG: BadgeLang = site.lang === "da" ? "da" : "en";

/** The text printed on each badge, used as alt text (the link's accessible name) */
export const BADGE_TEXT: Record<BadgeLang, Record<Store, string>> = {
  da: { ios: "Hent i App Store", android: "Hent i Google Play" },
  en: { ios: "Download on the App Store", android: "Get it on Google Play" },
};

export function StoreBadge({ store, height = 44, lang = BADGE_LANG }: { store: Store; height?: number; lang?: BadgeLang }) {
  const b = BADGES[store][lang];
  const width = Math.round((b.w * height) / b.h);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a fixed badge file in a static export, no optimisation wanted
    <img src={b.src} alt={BADGE_TEXT[lang][store]} width={width} height={height} className="block max-w-none" style={{ width, height }} />
  );
}
