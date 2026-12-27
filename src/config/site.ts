import { categories } from "@/data/categories";
import { adultQuestions } from "@/data/questions/voksne";

import { site } from "@/locale/site";
import { ui } from "@/locale/ui";

export const SITE_URL = site.url;
export const SITE_NAME = site.name;

const ogImage = (url: string) => ({ images: [{ url, width: 1200, height: 630 }] });

/**
 * For Danish pages with an opengraph-image.tsx in their own folder: Next.js drops that file when openGraph
 * sets `images`, so this base leaves them out. International sites serve their image from /og.png.
 */
export const OG_BASE_OWN_IMAGE = {
  siteName: SITE_NAME,
  locale: site.ogLocale,
  type: "website" as const,
  ...(site.lang !== "da" && ogImage("/og.png")),
};

/**
 * Next.js merges openGraph shallowly: pages that set openGraph spread this first. Setting openGraph also
 * loses the inherited image, so Danish pages without their own get the site's (app/opengraph-image.tsx).
 */
export const OG_BASE = { ...(site.lang === "da" && ogImage("/opengraph-image")), ...OG_BASE_OWN_IMAGE };

// The store flags live in src/config/stores.ts, which imports no question data: client components
// (AppBanner, AppNudge, StoreButtons) import them from there, or every Danish card ends up in the
// English bundles (CI greps the English builds for Danish cards).
export { STORES_LIVE, APP_STORE_LINKS, SHOW_APP_PROMO } from "./stores";

/** Totals derived from the question data, so copy never drifts from reality. */
export const CATEGORY_COUNT = categories.length;
export const QUESTION_COUNT =
  categories.reduce((sum, c) => sum + c.questions.length, 0) + adultQuestions.length;

/** Rounded down to the nearest hundred, for copy like "1.000+ spørgsmål". */
export const QUESTION_COUNT_LABEL = `${(Math.floor(QUESTION_COUNT / 100) * 100).toLocaleString(ui.numberLocale)}+`;

/** Metadata for screens that are app state, not content: kept out of search results. */
export function appScreenMetadata(title: string, description?: string) {
  return {
    title,
    ...(description ? { description } : {}),
    robots: { index: false, follow: true },
  };
}
