import { categories } from "@/data/categories";
import { adultQuestions } from "@/data/questions/voksne";

import { site } from "@/locale/site";
import { ui } from "@/locale/ui";

export const SITE_URL = site.url;
export const SITE_NAME = site.name;

/** Next.js merges openGraph shallowly: pages that set openGraph spread this first. */
export const OG_BASE = {
  siteName: SITE_NAME,
  locale: site.ogLocale,
  type: "website" as const,
  // International sites serve their image from /og.png; Danish pages get theirs from opengraph-image.tsx
  ...(site.lang !== "da" && { images: [{ url: "/og.png", width: 1200, height: 630 }] }),
};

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
