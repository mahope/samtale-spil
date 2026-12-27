import { describe, expect, it, vi } from "vitest";

// The English sitemap resolves @/locale/* to src/locales/en (next.config.ts); the tests default to Danish
vi.mock("@/locale/decks", () => import("@/locales/en/decks"));
vi.mock("@/locale/games", () => import("@/locales/en/games"));
vi.mock("@/locale/guides", () => import("@/locales/en/guides"));

const { default: sitemap } = await import("@/app/sitemap");
const { GET } = await import("@/app/sitemap.xml/route.intl");
const { legeSider } = await import("@/data/lege");
const { localeGames } = await import("@/locales/en/games");

describe("party game pages in the sitemaps", () => {
  it("lists every /lege/ page once on the Danish site", () => {
    const paths = sitemap().map((e) => new URL(e.url).pathname);
    for (const s of legeSider) expect(paths.filter((p) => p === `/lege/${s.slug}/`), s.slug).toHaveLength(1);
  });

  it("lists the English version of every /lege/ page once on Goodtalk", async () => {
    const xml = await GET().text();
    const paths = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    for (const s of legeSider) expect(paths.filter((p) => p === `/games/${localeGames[s.slug]?.slug}/`), s.slug).toHaveLength(1);
  });
});
