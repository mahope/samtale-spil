import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

// The English half of the app resolves @/locale/* to src/locales/en (next.config.ts); the tests default to Danish
vi.mock("@/locale/decks", () => import("@/locales/en/decks"));
vi.mock("@/locale/games", () => import("@/locales/en/games"));

const { englishReminderCard } = await import("@/intl/app/reminders");
const { dailyPool } = await import("@/intl/daily");
const { DailyCard } = await import("@/app/daily-question/DailyCard");
const { danishDateKey, vaelgForDato } = await import("@/lib/dagDato");
const { dagensPulje } = await import("@/lib/nytaar");

// What /en/reminder-cards.json carries: id, text and the deck of every card
const pool = dailyPool.map(({ q }) => ({ id: q.id, text: q.text, deck: q.categoryId }));
const at = (day: string) => new Date(`${day}T10:00:00+01:00`);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the reminder at New Year, in the app's international languages", () => {
  it("carries a New Year card from 26/12 to 1/1, and none on other days", () => {
    for (const day of ["2026-12-26", "2026-12-28", "2026-12-31", "2027-01-01"]) expect(englishReminderCard(at(day), "dag", pool).url, day).toContain("card=nytaar-");
    for (const day of ["2026-12-25", "2027-01-02", "2027-01-06", "2027-03-01"]) expect(englishReminderCard(at(day), "dag", pool).url, day).not.toContain("card=nytaar-");
  });

  it("has the New Year title on 31/12 only", () => {
    expect(englishReminderCard(at("2026-12-31"), "dag", pool).title).toBe("Happy New Year");
    expect(englishReminderCard(at("2026-12-30"), "dag", pool).title).toBe("Question of the day");
    expect(englishReminderCard(at("2027-01-01"), "dag", pool).title).toBe("Question of the day");
    // the weekly reminder gets it too: it is the one on 31/12 that matters
    expect(englishReminderCard(at("2026-12-31"), "uge", pool).title).toBe("Happy New Year");
  });
});

describe("the card of the day at New Year, in the app's international languages", () => {
  it("shows a New Year card on 28/12 and a card from the usual decks on 3/1", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    for (const [day, newYear] of [["2026-12-28", true], ["2027-01-03", false]] as const) {
      vi.setSystemTime(at(day));
      const { container, unmount } = render(<DailyCard buildKey={day} pool={dailyPool} app />);
      const expected = vaelgForDato(day, dagensPulje(day, dailyPool, (p) => p.q.categoryId));
      expect(expected.q.categoryId === "nytaar", day).toBe(newYear);
      expect(container.querySelector("[data-kort]")?.textContent, day).toContain(expected.q.text);
      unmount();
    }
    expect(danishDateKey(at("2026-12-28"))).toBe("2026-12-28");
  });
});
