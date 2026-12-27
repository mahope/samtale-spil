import { describe, it, expect, vi } from "vitest";
import { APP_LOCALE_CODES } from "@/locales/appLocales";

// Capture the card builder that scheduleDailyQuestion hands to scheduleReminders
const builders: Array<(at: Date) => { title: string }> = [];
vi.mock("@/lib/reminderSchedule", () => ({
  scheduleReminders: vi.fn(async (_r: unknown, build: (at: Date) => { title: string }) => {
    builders.push(build);
    return true;
  }),
  cancelReminders: vi.fn(),
}));

const { scheduleDailyQuestion } = await import("@/lib/native");
await scheduleDailyQuestion({ hour: 19, frequency: "dag", weekday: 0 });
const danishCard = builders[0];

describe("the 24 December reminder", () => {
  it("is a Christmas greeting in Danish, and the usual title the days around it", () => {
    expect(danishCard(new Date("2026-12-24T12:00:00Z")).title).toBe("Glædelig jul");
    expect(danishCard(new Date("2026-12-23T12:00:00Z")).title).toBe("Dagens spørgsmål");
    expect(danishCard(new Date("2026-12-25T12:00:00Z")).title).not.toBe("Glædelig jul");
  });

  it("has its own greeting in every other app language", async () => {
    const codes = APP_LOCALE_CODES.filter((c) => c !== "da");
    expect(codes.length).toBeGreaterThanOrEqual(7);
    for (const code of codes) {
      const { screens } = await import(`../locales/${code}/screens.ts`);
      const t = screens.reminders;
      expect(t.christmasEve, code).toBeTruthy();
      expect(t.christmasEve, code).not.toBe(t.daily);
      expect(t.christmasEve, code).not.toBe(t.newYearsEve);
    }
  });
});
