import type { Leg } from "@/data/lege";

/** A /lege/ page in another language: same games and card ids, its own words (issue #73) */
export interface LocaleGamePage {
  slug: string;
  seoTitle: string;
  metaDescription: string;
  /** "Name: subtitle" */
  h1: string;
  intro: string;
  lege: Leg[];
  /** Danish card id -> text */
  kort: Record<string, string>;
  /**
   * Website only: group the cards under their own H2s, each matching a search. Together the sections
   * must hold every card of the page exactly once (tested). Without it the page has one list.
   */
  sections?: { heading: string; intro: string; cardIds: string[]; more?: string[] }[];
  /** Website only: replaces these texts where the page lists more ideas than the deck has cards */
  web?: { seoTitle: string; metaDescription: string; h1: string; intro: string };
  faq: { q: string; a: string }[];
}

/** One deck as an international site shows it: the Danish deck's structure, its own words (issue #30) */
export interface LocaleDeck {
  /** URL slug under /questions/ and /play/ */
  slug: string;
  name: string;
  /** <= 90 characters */
  description: string;
  /** 1-2 letters on the card back */
  mark: string;
  /** <= 60 characters; the number is the card count */
  seoTitle: string;
  metaDescription: string;
  intro: string;
  fitsFor: string;
  tips: string[];
  /** Danish card id -> text in this language */
  cards: Record<string, string>;
}

/**
 * A deck in an app-only language (src/locales/appLocales.ts, web: false): only what the app shows,
 * none of the website's SEO texts. The slug is the English one, so the app's routes (/sv/play/<slug>/)
 * and shared links (goodtalkcards.com/questions/<slug>/) are Goodtalk's.
 */
export type AppLocaleDeck = Pick<LocaleDeck, "slug" | "name" | "description" | "mark" | "cards">;

/** A party-game page in an app-only language: what the app's Party games screens show (slug as in English) */
export type AppLocaleGamePage = Pick<LocaleGamePage, "slug" | "h1" | "intro" | "lege" | "kort">;

/** Texts of the website's app promotion (AppPromo, AppBanner, AppNudge); the websites only, so the app-only languages have none */
export interface PromoTexts {
  /** AppPromo box */
  title: string;
  text: string;
  more: string;
  /** Banner for Android and desktop */
  bannerTitle: string;
  bannerText: string;
  close: string;
  /** The box after ten cards */
  nudgeTitle: string;
  nudgePerks: string[];
  /** The offer after three cards to save the website on the home screen (InstallTilbud) */
  installTitle: string;
  /** How to do it in Safari on iPhone and iPad; the menu item is named as Apple names it */
  installIos: string;
  installButton: string;
  installLater: string;
  /** Store buttons */
  ios: string;
  android: string;
}

/** Brand and address of a site: src/locales/<code>/site.ts (issue #30) */
export interface SiteConfig {
  url: string;
  name: string;
  lang: string;
  ogLocale: string;
  report: boolean;
  favorites: boolean;
  ogTagline: string;
  /** Store pages of the app, without tracking parameters (src/config/stores.ts adds those) */
  apps: { ios: string | null; android: string | null };
  umamiId: string;
  promo?: PromoTexts;
}
