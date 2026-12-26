"use client";

/**
 * The reminder in the app's international languages (English, Swedish ...): the same card id as
 * Snakkespil's "Dagens spørgsmål" that day, in the language. The cards come from
 * /<code>/reminder-cards.json (src/app/reminder-cards.json), because @/intl/daily would pull the
 * Danish cards into the client code.
 */
import { updatedDailyPool } from "./dailyPool";
import { APP_BASE } from "@/lib/appLang";
import { danishDateKey, vaelgForDato } from "@/lib/dagDato";
import { erJuleaften } from "@/lib/jul";
import { dagensPulje, erNytaarsaften } from "@/lib/nytaar";
import type { Reminder } from "@/lib/reminder";
import { cancelReminders, scheduleReminders, type ReminderCard } from "@/lib/reminderSchedule";
import { screens } from "@/locale/screens";
import { isDeckLocked, type Unlocks } from "@/purchases/entitlements";
import { currentUnlocks } from "@/purchases/runtime";

export interface ReminderPoolCard {
  id: string;
  text: string;
  /** The deck the card is from; without the purchase, cards of paid decks are not drawn */
  deck?: string;
}

/**
 * The notification for a day: the card of that day, opening Today on that very card (?card=),
 * so a notification opened the next morning still shows the card it carried
 */
export function englishReminderCard(
  at: Date,
  frequency: Reminder["frequency"],
  pool: ReminderPoolCard[],
  unlocks: Unlocks = currentUnlocks()
): ReminderCard {
  const open = updatedDailyPool(
    pool, c => c.deck, (_, d, q) => ({ id: q.id, text: q.text, deck: d.id })
  ).filter((c) => !c.deck || !isDeckLocked(c.deck, unlocks));
  const key = danishDateKey(at);
  const { q } = vaelgForDato(
    key,
    dagensPulje(key, open, (c) => c.deck ?? "", true).map((q) => ({ q }))
  );
  return {
    title: erNytaarsaften(key)
      ? screens.reminders.newYearsEve
      : erJuleaften(key)
        ? screens.reminders.christmasEve
        : frequency === "uge" ? screens.reminders.weekly : screens.reminders.daily,
    body: q.text,
    url: `${APP_BASE}/daily-question/?card=${encodeURIComponent(q.id)}`,
  };
}

async function loadPool(): Promise<ReminderPoolCard[]> {
  const res = await fetch(`${APP_BASE}/reminder-cards.json`);
  if (!res.ok) throw new Error(`reminder cards: ${res.status}`);
  return res.json();
}

export async function scheduleDailyQuestion(
  reminder: Pick<Reminder, "hour" | "frequency" | "weekday">,
  options: { ask?: boolean } = {}
): Promise<boolean> {
  const pool = await loadPool();
  return scheduleReminders(reminder, (at) => englishReminderCard(at, reminder.frequency, pool), options);
}

export const cancelDailyQuestion = cancelReminders;
