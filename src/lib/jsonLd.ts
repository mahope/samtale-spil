import { SITE_NAME, SITE_URL } from "@/config/site";

/** Serialises structured data for a <script type="application/ld+json">; "<" is escaped so card texts cannot close the tag */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** The site and its publisher, for the home page of an international site */
export function websiteGraph(inLanguage: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        inLanguage,
        publisher: { "@id": `${SITE_URL}/#org` },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#org`,
        name: "Mahoje",
        url: "https://mahoje.dk",
      },
    ],
  };
}

/** A free browser tool such as the deck chooser or the question generator */
export function webApplication(name: string, path: string, description: string, inLanguage: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name,
    url: `${SITE_URL}${path}`,
    description,
    applicationCategory: "GameApplication",
    operatingSystem: "Any (web browser)",
    inLanguage,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    // free tool: schema.org wants a currency next to price 0, so the value is arbitrary
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
}

/** A hub page listing pages: CollectionPage with an ItemList of links */
export function collectionPage(name: string, path: string, description: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    url: `${SITE_URL}${path}`,
    description,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, url: `${SITE_URL}${it.path}` })),
    },
  };
}
