/** When two people get their next daily question. Pure, like round.ts. */
import { danishDateKey } from "@/lib/dagDato";
import { closesAt, type Round, type Seat } from "./round.ts";

/** Two daily questions in a row without an answer from the same person, and new ones wait for both */
export const UNANSWERED_BEFORE_PAUSE = 2;

export type NextDaily =
  | { start: true; questionId: string }
  | { start: false; reason: "already-today" | "waiting-for-answers" | "paused" | "not-confirmed" | "no-questions" };

function unansweredInARow(rounds: Round[], seat: Seat) {
  const newestFirst = [...rounds].sort((a, b) => b.startedAt - a.startedAt);
  const n = newestFirst.findIndex((r) => r.answers[seat]?.state === "arrived" || r.finished[seat]);
  return n === -1 ? rounds.length : n;
}

export function nextDaily(rounds: Round[], questionIds: readonly string[], now: number, paused: Partial<Record<Seat, boolean>> = {}): NextDaily {
  if (paused.host || paused.guest) return { start: false, reason: "paused" };
  if (rounds.length && !rounds.some((r) => r.confirmed)) return { start: false, reason: "not-confirmed" };
  const today = danishDateKey(new Date(now));
  if (rounds.some((r) => danishDateKey(new Date(r.startedAt)) === today)) return { start: false, reason: "already-today" };
  // Waits for both, so nobody answers into the air. An answer to any open question starts it again. When all
  // windows have closed there is nothing left to answer, so one new question comes instead of a dead end
  const someOpen = rounds.some((r) => now < closesAt(r));
  if (someOpen && (["host", "guest"] as const).some((seat) => unansweredInARow(rounds, seat) >= UNANSWERED_BEFORE_PAUSE)) {
    return { start: false, reason: "waiting-for-answers" };
  }
  const used = new Set(rounds.map((r) => r.question.id));
  const questionId = questionIds.find((id) => !used.has(id));
  return questionId ? { start: true, questionId } : { start: false, reason: "no-questions" };
}
