import type { SiteConfig } from "../types";

/** Brand and address of the Danish site; src/locales/en/site.ts has the same keys (issue #30) */
export const site: SiteConfig = {
  url: "https://snakkespil.dk",
  name: "Snakkespil",
  lang: "da",
  ogLocale: "da_DK",
  /** The report worker (worker/) serves this site under /api */
  report: true,
  /** Favourites page exists (/favoritter/) */
  favorites: true,
  ogTagline: "Gratis samtalekort på snakkespil.dk",
  /** Store pages of the app; shown when the corresponding STORES_LIVE flag in src/config/site.ts is true */
  apps: {
    ios: "https://apps.apple.com/dk/app/id6825365746",
    android: "https://play.google.com/store/apps/details?id=dk.mahoje.snakkespil",
  },
  /** Umami website id (stats.mahoje.dk) */
  umamiId: "27ffe2b6-3ebf-40a4-8d0f-2cb1761f67db",
  promo: {
    title: "Snakkespil som app",
    text: "Gratis til iPhone og Android. Virker uden internet, og du behøver ingen konto.",
    more: "Læs om appen",
    bannerTitle: "Snakkespil som app",
    bannerText: "Gratis app, også uden internet",
    close: "Luk",
    nudgeTitle: "Få kortene i appen",
    nudgePerks: ["Gem favoritterne på telefonen", "Få en påmindelse med dagens spørgsmål", "Spil uden internet"],
    installTitle: "Gem Snakkespil på hjemmeskærmen",
    installIos: "Åbn delemenuen i Safari, og vælg Føj til hjemmeskærm.",
    installButton: "Gem",
    installLater: "Ikke nu",
    ios: "Hent i App Store",
    android: "Hent i Google Play",
  },
};
