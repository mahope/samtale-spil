"use client";

import { useFeed, useFeedReady } from "@/feed/useFeed";
import { useEffect } from "react";
import { isNative } from "@/lib/platform";
import { readReminder } from "@/lib/reminder";

/**
 * Keeps the reminder window rolling in the app's international languages, in the language (Danish has
 * src/components/NativeReminders.tsx). The setting is shared, so switching language reschedules.
 */
export function NativeReminders() {
  const feed = useFeed();
  const ready = useFeedReady();
  useEffect(() => {
    if (!ready || !isNative()) return;
    const reminder = readReminder();
    if (!reminder.enabled) return;
    import("./reminders").then(({ scheduleDailyQuestion }) => scheduleDailyQuestion(reminder, { ask: false })).catch(() => {});
  }, [ready, feed]);
  return null;
}
