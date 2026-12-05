import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { WEB_LOCALE_CODES } from "@/locales/appLocales";
import { PrivatlivIndhold } from "@/app/privatliv/PrivatlivIndhold";

/**
 * The stores link to the website's privacy pages (snakkespil.dk/privatliv/, goodtalkcards.com/privacy/),
 * so those pages must mention the in-app purchase and RevenueCat. Only da and en have a website;
 * the other app languages show their privacy text inside the app.
 */
async function websitePrivacyHtml(code: string): Promise<string> {
  if (code === "da") return renderToStaticMarkup(<PrivatlivIndhold />);
  const { PrivacyText } = await import(`@/locales/${code}/content`);
  return renderToStaticMarkup(<PrivacyText />);
}

describe("website privacy pages", () => {
  it("cover every website language", () => {
    expect(WEB_LOCALE_CODES.length).toBeGreaterThan(0);
  });

  for (const code of WEB_LOCALE_CODES) {
    it(`${code}: mention the in-app purchase and RevenueCat`, async () => {
      const html = await websitePrivacyHtml(code);
      expect(html).toContain("RevenueCat");
      expect(html).toMatch(code === "da" ? /Køb i appen/ : /The purchase in the app/);
      expect(html).not.toContain("—");
    });
  }

  it("da: the app screen hides the website purchase section", () => {
    const html = renderToStaticMarkup(<PrivatlivIndhold app />);
    expect(html).not.toContain("RevenueCat");
    expect(html).not.toMatch(/Køb i appen/);
  });

  it("en: the app screen hides the website purchase section", async () => {
    const { PrivacyText } = await import("@/locales/en/content");
    const html = renderToStaticMarkup(<PrivacyText app />);
    expect(html).not.toContain("RevenueCat");
  });
});
