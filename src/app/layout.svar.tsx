import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import "@/svar/screens/svar.css";

// "Svar hver for sig" (SVAR_BUILD=1) on an address of its own. Links here carry secrets after #, so the page has
// no statistics, no error reports and no code from anyone else. src/svar/__tests__/private.test.ts keeps it that way.
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"], axes: ["opsz", "wdth"] });
const body = Atkinson_Hyperlegible_Next({ variable: "--font-body", subsets: ["latin"] });

// The preview in a message app shows this: never a name or a question
export const metadata: Metadata = {
  title: "Svar hver for sig",
  description: "Svar på et spørgsmål til jer to, når du har tid.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#1d4a38", width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light" };

export default function SvarLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="da" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
