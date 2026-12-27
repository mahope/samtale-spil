/**
 * Reads the numbers behind GET /api/stats from the self-hosted Umami REST API (https://stats.mahoje.dk).
 * Pure functions on top of fetch, no Worker types, so the mapping is unit-tested in src/__tests__.
 *
 * Umami's own website ids are public (they sit in the page tags); the API key is a Worker secret
 * (UMAMI_API_KEY) and never reaches the browser.
 */

export interface UmamiEnv {
  UMAMI_API_KEY?: string;
  /** Base URL of the Umami instance, no trailing slash needed */
  UMAMI_API_URL?: string;
}

export const DEFAULT_UMAMI_API_URL = "https://stats.mahoje.dk";

/**
 * The Umami website of each host: snakkespil.dk (da) and goodtalkcards.com (en). The same ids stand in
 * src/locales/{da,en}/site.ts (`umamiId`); src/__tests__/workerStats.test.ts checks that they match.
 */
export const UMAMI_WEBSITE_ID = {
  da: "27ffe2b6-3ebf-40a4-8d0f-2cb1761f67db",
  en: "07eee0ac-ee63-44b5-a850-6f36a089dd5e",
} as const;

/** The goals the stats page shows. The names are what src/utils/track.ts sends. */
export const EVENT_GAME_STARTED = "Spil startet";
export const EVENT_CARD_FLIPPED = "Kort vendt";

export interface UmamiStatsData {
  visitors: number;
  pageviews: number;
  /** All "Spil startet" events in the period */
  gamesStarted: number;
  /** All "Kort vendt" events in the period */
  cardsFlipped: number;
  /** "Spil startet" per value of the prop `kategori` */
  perDeck: { value: string; count: number }[];
  /** "Kort vendt" per value of the prop `kort`, most flipped first */
  topCards: { value: string; count: number }[];
  /** "Spil startet" per day, oldest first (date as YYYY-MM-DD) */
  perDay: { date: string; count: number }[];
}

/** Umami returns numbers, numeric strings or `{ value }` objects depending on version. */
export function num(v: unknown): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "string") {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  if (v && typeof v === "object" && "value" in v) return num((v as { value: unknown }).value);
  return 0;
}

const rows = (body: unknown): Record<string, unknown>[] =>
  Array.isArray(body) ? body.filter((r): r is Record<string, unknown> => !!r && typeof r === "object") : [];

/** Last 30 days: from UTC midnight 29 days ago until now (the old Plausible range, today included). */
export function lastThirtyDays(now: Date): { startAt: number; endAt: number } {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return { startAt: midnight - 29 * 86_400_000, endAt: now.getTime() };
}

async function get(env: UmamiEnv, path: string, params: Record<string, string | number>, fetcher: typeof fetch): Promise<unknown> {
  if (!env.UMAMI_API_KEY) throw new Error("umami: UMAMI_API_KEY is not set");
  const base = (env.UMAMI_API_URL || DEFAULT_UMAMI_API_URL).replace(/\/+$/, "");
  const query = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const res = await fetcher(`${base}${path}?${query}`, {
    headers: {
      // The recipe says Bearer; the second header is what an Umami API key (Cloud style) uses. The same key goes in both.
      Authorization: `Bearer ${env.UMAMI_API_KEY}`,
      "x-umami-api-key": env.UMAMI_API_KEY,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`umami ${res.status}`);
  return res.json();
}

/**
 * Everything the stats page needs, five parallel calls:
 * stats (visitors, pageviews), metrics type=event (totals per event), event-data/values (props of the two events),
 * events/series (events per day).
 */
export async function fetchUmamiStats(
  env: UmamiEnv,
  websiteId: string,
  now: Date = new Date(),
  fetcher: typeof fetch = fetch,
): Promise<UmamiStatsData> {
  const { startAt, endAt } = lastThirtyDays(now);
  const base = `/api/websites/${encodeURIComponent(websiteId)}`;
  const range = { startAt, endAt };
  // v3 reads `eventName`, v2 `event`; unknown query params are ignored
  const values = (event: string, propertyName: string) =>
    get(env, `${base}/event-data/values`, { ...range, eventName: event, event, propertyName }, fetcher);

  const [stats, events, perDeck, topCards, series] = await Promise.all([
    get(env, `${base}/stats`, range, fetcher),
    get(env, `${base}/metrics`, { ...range, type: "event", limit: 500 }, fetcher),
    values(EVENT_GAME_STARTED, "kategori"),
    values(EVENT_CARD_FLIPPED, "kort"),
    get(env, `${base}/events/series`, { ...range, unit: "day", timezone: "Europe/Copenhagen" }, fetcher),
  ]);

  const s = (stats ?? {}) as Record<string, unknown>;
  const eventCount = (name: string) =>
    rows(events)
      .filter((r) => r.x === name)
      .reduce((sum, r) => sum + num(r.y), 0);
  const byValue = (body: unknown) =>
    rows(body)
      .map((r) => ({ value: String(r.value ?? ""), count: num(r.total ?? r.count) }))
      .sort((a, b) => b.count - a.count);

  const perDay = new Map<string, number>();
  for (const r of rows(series)) {
    if (r.x !== EVENT_GAME_STARTED) continue;
    const date = String(r.t ?? "").slice(0, 10);
    if (date) perDay.set(date, (perDay.get(date) ?? 0) + num(r.y));
  }

  return {
    visitors: num(s.visitors),
    pageviews: num(s.pageviews),
    gamesStarted: eventCount(EVENT_GAME_STARTED),
    cardsFlipped: eventCount(EVENT_CARD_FLIPPED),
    perDeck: byValue(perDeck),
    topCards: byValue(topCards),
    perDay: [...perDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count })),
  };
}
