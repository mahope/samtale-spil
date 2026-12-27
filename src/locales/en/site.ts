import type { SiteConfig } from "../types";

/** Goodtalk, the English site (issue #30) */
export const site: SiteConfig = {
  url: "https://goodtalkcards.com",
  name: "Goodtalk",
  lang: "en",
  ogLocale: "en_US",
  report: true,
  favorites: false,
  ogTagline: "Free conversation cards at goodtalkcards.com",
  apps: {
    ios: "https://apps.apple.com/app/id6825365746",
    android: "https://play.google.com/store/apps/details?id=dk.mahoje.snakkespil",
  },
  umamiId: "07eee0ac-ee63-44b5-a850-6f36a089dd5e",
  promo: {
    title: "Goodtalk as an app",
    text: "Free for iPhone and Android. Works offline, and you need no account.",
    more: "About the app",
    bannerTitle: "Goodtalk as an app",
    bannerText: "Free app, also offline",
    close: "Close",
    nudgeTitle: "Get the cards in the app",
    nudgePerks: ["Keep your favorites on your phone", "Get a reminder with the daily question", "Play offline"],
    installTitle: "Save Goodtalk to your home screen",
    installIos: "Open the share menu in Safari and choose Add to Home Screen.",
    installButton: "Save",
    installLater: "Not now",
    ios: "Download on the App Store",
    android: "Get it on Google Play",
  },
};
