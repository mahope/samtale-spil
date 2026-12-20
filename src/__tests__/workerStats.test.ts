import { describe, expect, it, vi } from "vitest";
import { site as da } from "@/locales/da/site";
import { site as en } from "@/locales/en/site";
import {
  DEFAULT_UMAMI_API_URL,
  fetchUmamiStats,
  lastThirtyDays,
  num,
  UMAMI_WEBSITE_ID,
} from "../../worker/src/umami";

const NOW = new Date("2026-12-20T10:00:00Z");

/** A fake Umami: answers by path, records every call. */
function fakeUmami(answers: Record<string, unknown>) {
  const calls: { url: URL; headers: Record<string, string> }[] = [];
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    const key = url.pathname.replace(/^\/api\/websites\/[^/]+/, "");
    if (!(key in answers)) return new Response("not found", { status: 404 });
    return new Response(JSON.stringify(answers[key]), { status: 200 });
  }) as unknown as typeof fetch;
  return { fetcher, calls };
}

const answers = {
  "/stats": { pageviews: 1200, visitors: { value: 340 }, visits: 400, bounces: 10, totaltime: 99 },
  "/metrics": [
    { x: "Spil startet", y: 70 },
    { x: "Kort vendt", y: 900 },
    { x: "Outbound Link: Click", y: 4 },
  ],
  "/event-data/values": [
    { value: "parforhold", total: 40, grandTotal: 70 },
    { value: "boern", total: 30, grandTotal: 70 },
  ],
  "/events/series": [
    { x: "Spil startet", t: "2026-12-18 00:00:00", y: 5 },
    { x: "Kort vendt", t: "2026-12-18 00:00:00", y: 80 },
    { x: "Spil startet", t: "2026-12-19 00:00:00", y: 9 },
  ],
};

describe("worker stats from Umami", () => {
  it("maps stats, events, props and the per-day series", async () => {
    const { fetcher } = fakeUmami(answers);
    const out = await fetchUmamiStats({ UMAMI_API_KEY: "k" }, UMAMI_WEBSITE_ID.da, NOW, fetcher);
    expect(out.visitors).toBe(340);
    expect(out.pageviews).toBe(1200);
    expect(out.gamesStarted).toBe(70);
    expect(out.cardsFlipped).toBe(900);
    expect(out.perDeck).toEqual([
      { value: "parforhold", count: 40 },
      { value: "boern", count: 30 },
    ]);
    expect(out.perDay).toEqual([
      { date: "2026-12-18", count: 5 },
      { date: "2026-12-19", count: 9 },
    ]);
  });

  it("asks the right website, with the key from the environment and an epoch-ms range", async () => {
    const { fetcher, calls } = fakeUmami(answers);
    await fetchUmamiStats({ UMAMI_API_KEY: "secret-key" }, UMAMI_WEBSITE_ID.en, NOW, fetcher);
    const range = lastThirtyDays(NOW);
    expect(calls).toHaveLength(5);
    for (const c of calls) {
      expect(c.url.origin).toBe(DEFAULT_UMAMI_API_URL);
      expect(c.url.pathname).toContain(`/api/websites/${UMAMI_WEBSITE_ID.en}/`);
      expect(c.url.searchParams.get("startAt")).toBe(String(range.startAt));
      expect(c.url.searchParams.get("endAt")).toBe(String(range.endAt));
      expect(c.headers.Authorization).toBe("Bearer secret-key");
    }
    const props = calls.filter((c) => c.url.pathname.endsWith("/event-data/values")).map((c) => [c.url.searchParams.get("eventName"), c.url.searchParams.get("propertyName")]);
    expect(props).toContainEqual(["Spil startet", "kategori"]);
    expect(props).toContainEqual(["Kort vendt", "kort"]);
    expect(calls.find((c) => c.url.pathname.endsWith("/metrics"))?.url.searchParams.get("type")).toBe("event");
  });

  it("uses UMAMI_API_URL when it is set, without a trailing slash problem", async () => {
    const { fetcher, calls } = fakeUmami(answers);
    await fetchUmamiStats({ UMAMI_API_KEY: "k", UMAMI_API_URL: "https://umami.example/" }, UMAMI_WEBSITE_ID.da, NOW, fetcher);
    expect(calls[0].url.origin).toBe("https://umami.example");
    expect(calls[0].url.pathname.startsWith("/api/websites/")).toBe(true);
  });

  it("rejects when the key is missing or Umami answers with an error", async () => {
    const { fetcher } = fakeUmami(answers);
    await expect(fetchUmamiStats({}, UMAMI_WEBSITE_ID.da, NOW, fetcher)).rejects.toThrow("UMAMI_API_KEY");
    const failing = vi.fn(async () => new Response("no", { status: 401 })) as unknown as typeof fetch;
    await expect(fetchUmamiStats({ UMAMI_API_KEY: "k" }, UMAMI_WEBSITE_ID.da, NOW, failing)).rejects.toThrow("umami 401");
  });

  it("copes with empty answers and numbers as strings", async () => {
    const { fetcher } = fakeUmami({ "/stats": { pageviews: "7", visitors: null }, "/metrics": [], "/event-data/values": [], "/events/series": [] });
    const out = await fetchUmamiStats({ UMAMI_API_KEY: "k" }, UMAMI_WEBSITE_ID.da, NOW, fetcher);
    expect(out).toMatchObject({ visitors: 0, pageviews: 7, gamesStarted: 0, cardsFlipped: 0, perDeck: [], topCards: [], perDay: [] });
    expect(num({ value: "3" })).toBe(3);
    expect(num(NaN)).toBe(0);
  });

  it("covers 30 days including today", () => {
    const { startAt, endAt } = lastThirtyDays(NOW);
    expect(new Date(startAt).toISOString()).toBe("2026-11-21T00:00:00.000Z");
    expect(endAt).toBe(NOW.getTime());
  });

  it("uses the same website ids as the site tags", () => {
    expect(UMAMI_WEBSITE_ID.da).toBe(da.umamiId);
    expect(UMAMI_WEBSITE_ID.en).toBe(en.umamiId);
  });
});
