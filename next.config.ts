import type { NextConfig } from "next";
import bundleAnalyzer from '@next/bundle-analyzer';
import { assertBuildLocale, WEB_LOCALE_CODES } from './src/locales/appLocales.ts';

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

const isProd = process.env.NODE_ENV === 'production';

// The native apps (APP_BUILD=1) ship without the 18+ deck, so they can be rated 12+ (issue #54)
const isAppBuild = process.env.APP_BUILD === '1';
// Any SITE_LOCALE other than "da" builds an international site (Goodtalk on goodtalkcards.com for "en")
// from the shared *.intl.tsx route tree (issue #30), or with APP_BUILD=1 that language's half of the
// app. The languages live in src/locales/appLocales.ts. Unknown values fail the build, so a typo can
// never turn snakkespil.dk into the international site, and app-only languages (Swedish, ...) fail
// without APP_BUILD, so they never become a website.
const locale = process.env.SITE_LOCALE || 'da';
assertBuildLocale(locale, isAppBuild);
const isWebLocale = WEB_LOCALE_CODES.includes(locale);
const isIntl = locale !== 'da';
// APP_VARIANT=voksen builds the separate 18+ app (issue #57) from the *.voksen.tsx route tree:
// only adult and couple decks, behind an age gate. It needs the adult deck, so not with APP_BUILD.
const VARIANTS = ['', 'voksen'];
const variant = process.env.APP_VARIANT || '';
if (!VARIANTS.includes(variant)) throw new Error(`APP_VARIANT must be empty or "voksen", got "${variant}"`);
if (variant === 'voksen' && (isIntl || isAppBuild)) throw new Error('APP_VARIANT=voksen needs SITE_LOCALE=da and no APP_BUILD');
// SVAR_BUILD=1 builds the page where two people answer the same question apart (src/svar), from the
// *.svar.tsx route tree and for an address of its own. Off by default: no other build has a route to it.
const isSvar = process.env.SVAR_BUILD === '1';
if (isSvar && (isIntl || isAppBuild || variant)) throw new Error('SVAR_BUILD needs SITE_LOCALE=da and no APP_BUILD or APP_VARIANT');
const adultAlias = { '@/data/questions/voksne': './src/data/questions/voksne.app.ts' };
// Every app is its own app shell (src/components/app), not the website in a frame: a tab bar and
// native navigation from a route tree of its own. Snakkespil (APP_BUILD=1, Danish) builds
// *.app.tsx, Goodtalk (APP_BUILD=1 with SITE_LOCALE=en) *.intlapp.tsx, and the 18+ app *.voksen.tsx.
// The websites (no APP_BUILD) keep page.tsx and *.intl.tsx.
const isAppShell = isAppBuild && !isIntl && variant === '';
const isIntlApp = isAppBuild && isIntl;
// In the apps the games go back to the first tab ("/"), which is where /spil/ or /play/ lives on the site
const appShellAlias = { '@/locale/ui': `./src/locales/${locale}/ui.app.ts` };
// The app's international languages have a Favorites tab, so their cards get the heart the English website leaves out
const intlAppAlias = { '@/locale/site': `./src/locales/${locale}/site.app.ts` };
const hasShell = isAppShell || isIntlApp || variant === 'voksen';
// The Snakkespil app holds all its languages (Goodtalk became its English half after Apple's 4.3
// rejection, 10/11-26): scripts/build-app.sh exports each language under /<code> (/da, /en, /sv ...),
// next to an out/index.html that picks one (src/lib/appLang.ts). The websites and the 18+ app
// keep their root.
const basePath = isAppShell || isIntlApp ? `/${locale}` : '';
// "@/locale/*" points at src/locales/<locale>/ (tsconfig maps it to Danish for type checks)
const localeAlias = {
  '@/locale/ui': `./src/locales/${locale}/ui.ts`,
  '@/locale/site': `./src/locales/${locale}/site.ts`,
  '@/locale/decks': locale === 'da' ? './src/locales/da/decks.ts' : `./src/locales/${locale}/decks/index.ts`,
  '@/locale/marks': `./src/locales/${locale}/marks.ts`,
  '@/locale/iap': `./src/locales/${locale}/iap.ts`,
  '@/locale/games': `./src/locales/${locale}/games.ts`,
  '@/locale/nytaarsquiz': `./src/locales/${locale}/nytaarsquiz.ts`,
  // The guides are website pages; app-only languages have none
  ...(isWebLocale && { '@/locale/guides': `./src/locales/${locale}/guides.ts` }),
  // Texts of the international screens (src/intl, *.intl.tsx, *.intlapp.tsx); Danish uses its own pages
  ...(isIntl && {
    '@/data/followUps': `./src/locales/${locale}/followUps.ts`,
    '@/locale/screens': `./src/locales/${locale}/screens.ts`,
    '@/locale/content': `./src/locales/${locale}/content.tsx`,
    '@/locale/aaret': `./src/locales/${locale}/aaret.ts`,
  }),
};

// The websites never sell anything: the store SDK adapter is swapped for an empty stand-in so it stays out of the web export
const webStubAlias: Record<string, string> = isAppBuild ? {} : { '@/purchases/sdk': './src/purchases/sdk.web-stub.ts' };
// The two websites (not the 18+ app) leave out the native bridge and the app shell as well (issue #100)
const appOnlyStub = './src/components/app/web-stub.tsx';
const siteStubAlias: Record<string, string> = hasShell
  ? {}
  : {
      '@capacitor/core': './src/lib/capacitor.web-stub.ts',
      '@/components/app/AppList': appOnlyStub,
      '@/components/app/AppScreen': appOnlyStub,
      '@/components/app/AppShelves': appOnlyStub,
    };

const nextConfig: NextConfig = {
  output: 'export',
  ...(basePath && { basePath }),
  // APP_BASE_PATH: read by src/lib/appLang.ts, which needs the base path outside the router (window.location).
  // APP_BUILD: inlined so the purchase code (src/purchases) is dead code on the websites.
  env: { APP_BASE_PATH: basePath, APP_BUILD: isAppBuild ? "1" : "" },
  ...(isIntl && !isAppBuild && { pageExtensions: ['intl.tsx', 'intl.ts'] }),
  ...(isIntlApp && { pageExtensions: ['intlapp.tsx', 'intlapp.ts'] }),
  ...(variant === 'voksen' && { pageExtensions: ['voksen.tsx', 'voksen.ts'] }),
  ...(isSvar && { pageExtensions: ['svar.tsx', 'svar.ts'] }),
  ...(isAppShell && { pageExtensions: ['app.tsx', 'app.ts'] }),
  turbopack: {
    resolveAlias: { ...localeAlias, ...webStubAlias, ...siteStubAlias, ...(isAppBuild ? adultAlias : {}), ...(hasShell ? appShellAlias : {}), ...(isIntlApp ? intlAppAlias : {}) },
  },
  images: {
    unoptimized: true
  },
  // Every route exports as <route>/index.html, so nginx serves it without rewrites
  trailingSlash: true,
  
  // Performance optimizations
  experimental: {
    // Enable optimized package imports for motion
    optimizePackageImports: ['motion'],
  },
  
  // Compiler optimizations
  compiler: {
    // Remove console.log in production
    removeConsole: isProd ? {
      exclude: ['error', 'warn'],
    } : false,
  },
  
  // Enable gzip compression
  compress: true,
  
  // Optimize powered by header
  poweredByHeader: false,
  
  // Strict mode for better debugging
  reactStrictMode: true,
};

export default withBundleAnalyzer(nextConfig);
