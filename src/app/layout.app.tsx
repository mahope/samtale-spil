import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import "@/components/app/app-shell.css";
import { NativeBoot } from "@/components/NativeBoot";
import { NativeReminders } from "@/components/NativeReminders";
import { AppShell } from "@/components/app/AppShell";
import { SNAKKESPIL_TABS } from "@/components/app/tabs";
import { appPlatformScript, themeInitScript, UMAMI_HOST, UMAMI_SRC, UMAMI_BEFORE_SEND, umamiBeforeSendScript, umamiAutoEventsScript } from "@/config/headScripts";
import { site } from "@/locale/site";
import { stripIndexScript } from "@/lib/appLang";
import { SITE_NAME } from "@/config/site";
import { legeSider } from "@/data/lege";

// The Snakkespil app (APP_BUILD=1, see next.config.ts): an app shell with tabs, not the website.
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"], axes: ["opsz", "wdth"] });
const body = Atkinson_Hyperlegible_Next({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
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
const fullscreen = ["/spil/", "/multiplayer/", ...legeSider.map((s) => `/lege/${s.slug}/kort/`)];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="da" data-shell="app" suppressHydrationWarning className={`${display.variable} ${body.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: stripIndexScript }} />
        <script dangerouslySetInnerHTML={{ __html: appPlatformScript }} />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: umamiBeforeSendScript }} />
        <script dangerouslySetInnerHTML={{ __html: umamiAutoEventsScript }} />
        <script defer src={UMAMI_SRC} data-website-id={site.umamiId} data-host-url={UMAMI_HOST} data-before-send={UMAMI_BEFORE_SEND} />
      </head>
      <body>
        <a href="#main-content" className="skip-link">
          Spring til indholdet
        </a>
        <AppShell tabs={SNAKKESPIL_TABS} fullscreen={fullscreen}>
          {children}
        </AppShell>
        <NativeBoot />
        <NativeReminders />
      </body>
    </html>
  );
}
