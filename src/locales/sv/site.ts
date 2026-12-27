import type { SiteConfig } from "../types";

/**
 * Pratspel exists in the Snakkespil app only (no website, src/locales/appLocales.ts); shared links
 * and card reports go to Goodtalk's site, and visits are counted with Goodtalk's analytics ids under /sv/.
 */
export const site: SiteConfig = {
  url: "https://goodtalkcards.com",
  name: "Pratspel",
  lang: "sv",
  ogLocale: "sv_SE",
  report: true,
  favorites: true,
  ogTagline: "Gratis samtalskort i Pratspel-appen",
  apps: {
    ios: "https://apps.apple.com/app/id6825365746",
    android: "https://play.google.com/store/apps/details?id=dk.mahoje.snakkespil",
  },
  umamiId: "07eee0ac-ee63-44b5-a850-6f36a089dd5e",
};
