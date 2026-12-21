import type { SiteConfig } from "../types";

/**
 * Charlando exists in the Snakkespil app only (no website, src/locales/appLocales.ts); shared links
 * and card reports go to Goodtalk's site, and visits are counted with Goodtalk's analytics ids under /es/.
 */
export const site: SiteConfig = {
  url: "https://goodtalkcards.com",
  name: "Charlando",
  lang: "es",
  ogLocale: "es_ES",
  report: true,
  favorites: true,
  ogTagline: "Cartas de conversación gratis en la aplicación Charlando",
  apps: {
    ios: "https://apps.apple.com/app/id6825365746",
    android: "https://play.google.com/store/apps/details?id=dk.mahoje.snakkespil",
  },
  umamiId: "07eee0ac-ee63-44b5-a850-6f36a089dd5e",
};
