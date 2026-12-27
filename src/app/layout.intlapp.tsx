import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import "@/components/app/app-shell.css";
import { NativeBoot } from "@/components/NativeBoot";
import { NativeReminders } from "@/intl/app/NativeReminders";
import { AppShell } from "@/components/app/AppShell";
import { intlTabs } from "@/components/app/tabs";
import { appPlatformScript, themeInitScript, UMAMI_HOST, UMAMI_SRC, UMAMI_BEFORE_SEND, umamiBeforeSendScript } from "@/config/headScripts";
import { intlGames } from "@/intl/games";
import { site } from "@/locale/site";
import { stripIndexScript } from "@/lib/appLang";
import { ui } from "@/locale/ui";
import { screens } from "@/locale/screens";

// The app's international languages (APP_BUILD=1 with SITE_LOCALE=en, sv, ..., see next.config.ts):
// an app shell with tabs, not the website.
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"], axes: ["opsz", "wdth"] });
const body = Atkinson_Hyperlegible_Next({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: site.name, template: `%s | ${site.name}` },
  robots: { index: false, follow: false },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f4f1" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1a15" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// The table with the card fills the screen: no tab bar there
const fullscreen = ["/play/", ...intlGames.map((g) => `/games/${g.slug}/play/`)];

export default function IntlAppLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={site.lang} data-shell="app" suppressHydrationWarning className={`${display.variable} ${body.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: stripIndexScript }} />
        <script dangerouslySetInnerHTML={{ __html: appPlatformScript }} />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: umamiBeforeSendScript }} />
        <script defer src={UMAMI_SRC} data-website-id={site.umamiId} data-host-url={UMAMI_HOST} data-before-send={UMAMI_BEFORE_SEND} />
      </head>
      <body>
        <a href="#main-content" className="skip-link">
          {ui.shell.skip}
        </a>
        <AppShell tabs={intlTabs(screens.tabs)} fullscreen={fullscreen}>
          {children}
        </AppShell>
        <NativeBoot />
        <NativeReminders />
      </body>
    </html>
  );
}
