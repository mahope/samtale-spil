import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { APP_LOCALE_CODES, WEB_LOCALE_CODES } from "@/locales/appLocales";
import { PrivatlivIndhold } from "@/app/privatliv/PrivatlivIndhold";

/**
 * The stores link to the website's privacy pages (snakkespil.dk/privatliv/, goodtalkcards.com/privacy/),
 * so those pages must mention the in-app purchase and RevenueCat. Only da and en have a website;
 * the other app languages show their privacy text inside the app. The app screens have their own
 * purchase section; the sentence that says the website itself sells nothing belongs to the website only.
 */
async function websitePrivacyHtml(code: string): Promise<string> {
  if (code === "da") return renderToStaticMarkup(<PrivatlivIndhold />);
  const { PrivacyText } = await import(`@/locales/${code}/content`);
  return renderToStaticMarkup(<PrivacyText />);
}

const WEBSITE_ONLY = { da: /Hjemmesiden har ingen køb/, en: /The website has no purchases/ } as const;

describe("error reports from the app", () => {
  for (const code of APP_LOCALE_CODES) {
    for (const app of [true, false]) {
      it(`${code}: the ${app ? "app" : "website"} text names the server, the 90 days and the IP address`, async () => {
        const { PrivacyText } = code === "da" ? { PrivacyText: PrivatlivIndhold } : await import(`@/locales/${code}/content`);
        const html = renderToStaticMarkup(<PrivacyText app={app} />);
        const section = html.split("<p>").find((paragraph) => paragraph.includes("Hetzner"));
        for (const word of ["Cloudflare", "90 ", "IP"]) expect(section).toContain(word);
      });
    }
  }
});

describe("website privacy pages", () => {
  it("cover every website language", () => {
    expect(WEB_LOCALE_CODES.length).toBeGreaterThan(0);
  });

  for (const code of WEB_LOCALE_CODES) {
    it(`${code}: mention the in-app purchase and RevenueCat`, async () => {
      const html = await websitePrivacyHtml(code);
      expect(html).toContain("RevenueCat");
      expect(html).toMatch(code === "da" ? /Køb i appen/ : /The purchase in the app/);
      expect(html).toMatch(WEBSITE_ONLY[code as "da" | "en"]);
      expect(html).not.toContain("—");
    });
  }

  it("da: the app screen has its own purchase section, not the website one", () => {
    const html = renderToStaticMarkup(<PrivatlivIndhold app />);
    expect(html).toContain("RevenueCat");
    expect(html).toMatch(/Købet i appen/);
    expect(html).not.toMatch(WEBSITE_ONLY.da);
  });

  it("en: the app screen has its own purchase section, not the website one", async () => {
    const { PrivacyText } = await import("@/locales/en/content");
    const html = renderToStaticMarkup(<PrivacyText app />);
    expect(html).toContain("RevenueCat");
    expect(html).not.toMatch(WEBSITE_ONLY.en);
  });
});
