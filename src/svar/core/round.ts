/**
 * One question for two people, answered whenever each of them has time. Pure rules, no clock, storage
 * or network: the server calls them for every request, and a screen only shows what viewFor() returns.
 *
 * The rule everything else serves: you get the other person's answer when you have answered yourself.
 */
import { TIMES, type AnswerKind } from "./limits.ts";

/** "host" made the invitation, "guest" is the one person who answered it */
export type Seat = "host" | "guest";
export const other = (seat: Seat): Seat => (seat === "host" ? "guest" : "host");

export interface Answer {
  /** Names the stored bytes. Never sent to anyone but its owner, and only while it is arriving */
  ref: string;
  kind: AnswerKind;
  /** "arriving" opens nothing: an answer counts when all of it is here */
  state: "arriving" | "arrived";
  startedAt: number;
  arrivedAt?: number;
  /** The other person has fetched it, so it can no longer be replaced */
  opened: boolean;
}

export interface Round {
  question: { id: string; text: string };
  startedAt: number;
  /** Both have said yes to each other */
  confirmed: boolean;
  /** Who has said that the other person is the right one */
  yes: Partial<Record<Seat, true>>;
  stopped: boolean;
  answers: Partial<Record<Seat, Answer>>;
  /** On its way: an answer already here counts until the new one has arrived */
  arriving: Partial<Record<Seat, Answer>>;
  /** Answered, looked and deleted: that seat is done with this round */
  finished: Partial<Record<Seat, true>>;
}

export type Refusal =
  | "expired"
  | "stopped"
  | "window-closed"
  | "already-opened"
  | "finished"
  | "nothing-arriving"
  | "no-answer"
  | "answer-first"
  | "other-has-not-answered"
  | "not-confirmed"
  | "not-host"
  /** Two browsers say that one of the places is theirs (server/service.ts, "isDisputed") */
  | "disputed";

export type Command =
  | { type: "begin"; ref: string; kind: AnswerKind }
  | { type: "arrive"; ref: string }
  | { type: "cancel"; ref: string }
  | { type: "open" }
  | { type: "delete" }
  | { type: "confirm" }
  | { type: "reject" }
  | { type: "stop" };

export type Result =
  /** discard: stored bytes that nobody may reach any more */
  { ok: true; round: Round; discard: string[] } | { ok: false; reason: Refusal };

export const newRound = (question: Round["question"], now: number, confirmed = false): Round => ({
  question,
  startedAt: now,
  confirmed,
  yes: {},
  stopped: false,
  answers: {},
  arriving: {},
  finished: {},
});

export const closesAt = (round: Round) => round.startedAt + TIMES.answerWindow;
export const expiresAt = (round: Round) => round.startedAt + TIMES.keep;
export const isExpired = (round: Round, now: number) => now >= expiresAt(round);
const hasAnswered = (round: Round, seat: Seat) => round.answers[seat]?.state === "arrived";
/** The guest answered and one of them never said yes: the answer goes (server/service.ts, sweep). After a stop each keeps their own */
export const waitedTooLong = (round: Round, now: number) => !round.confirmed && !round.stopped && hasAnswered(round, "guest") && now >= round.answers.guest!.arrivedAt! + TIMES.sayYes;
const anyoneLooked = (round: Round) => Boolean(round.answers.host?.opened || round.answers.guest?.opened);

/** Why this person may not have the other's answer, or null when they may. The only place that decides it */
export function lockedBecause(round: Round, reader: Seat, now: number): Refusal | null {
  if (isExpired(round, now)) return "expired";
  if (round.stopped) return "stopped";
  if (!hasAnswered(round, reader)) return "answer-first";
  if (!hasAnswered(round, other(reader))) return "other-has-not-answered";
  if (!round.confirmed) return "not-confirmed";
  return null;
}

/** Your own answer can be fetched until it is deleted or the round expires, also after a stop */
export const canReadOwn = (round: Round, seat: Seat, now: number) => !isExpired(round, now) && hasAnswered(round, seat);

/** Why this person can no longer begin an answer, or null */
export function closedBecause(round: Round, seat: Seat, now: number): Refusal | null {
  if (isExpired(round, now)) return "expired";
  if (round.stopped) return "stopped";
  if (round.finished[seat]) return "finished";
  if (now >= closesAt(round)) return "window-closed";
  return anyoneLooked(round) ? "already-opened" : null;
}

const no = (reason: Refusal): Result => ({ ok: false, reason });
const refs = (...answers: (Answer | undefined)[]) => answers.flatMap((a) => (a ? [a.ref] : []));
function without<T>(from: Partial<Record<Seat, T>>, seat: Seat): Partial<Record<Seat, T>> {
  const copy = { ...from };
  delete copy[seat];
  return copy;
}

export function apply(round: Round, seat: Seat, command: Command, now: number): Result {
  const yes = (change: Partial<Round>, discard: string[] = []): Result => ({ ok: true, round: { ...round, ...change }, discard });
  if (isExpired(round, now)) return no("expired");

  switch (command.type) {
    case "begin": {
      const closed = closedBecause(round, seat, now);
      if (closed) return no(closed);
      const answer: Answer = { ref: command.ref, kind: command.kind, state: "arriving", startedAt: now, opened: false };
      return yes({ arriving: { ...round.arriving, [seat]: answer } }, refs(round.arriving[seat]));
    }
    case "arrive": {
      const arriving = round.arriving[seat];
      if (arriving?.ref !== command.ref) return no("nothing-arriving");
      if (round.stopped) return no("stopped");
      if (now >= closesAt(round) + TIMES.sendGrace) return no("window-closed");
      // Someone looked while this one was on its way
      if (anyoneLooked(round)) return no("already-opened");
      return yes(
        { answers: { ...round.answers, [seat]: { ...arriving, state: "arrived", arrivedAt: now } }, arriving: without(round.arriving, seat) },
        refs(round.answers[seat])
      );
    }
    case "cancel":
      if (round.arriving[seat]?.ref !== command.ref) return no("nothing-arriving");
      return yes({ arriving: without(round.arriving, seat) }, [command.ref]);
    case "open": {
      const locked = lockedBecause(round, seat, now);
      if (locked) return no(locked);
      const theirs = round.answers[other(seat)]!;
      return yes({ answers: { ...round.answers, [other(seat)]: { ...theirs, opened: true } } });
    }
    case "delete": {
      const mine = refs(round.answers[seat], round.arriving[seat]);
      if (!mine.length) return no("no-answer");
      return yes(
        {
          // Somebody else may answer next, and nobody has said yes to them
          yes: seat === "guest" && !round.confirmed ? {} : round.yes,
          answers: without(round.answers, seat),
          arriving: without(round.arriving, seat),
          // Without this one could answer, look, delete and answer again
          finished: anyoneLooked(round) ? { ...round.finished, [seat]: true } : round.finished,
        },
        mine
      );
    }
    case "confirm":
      if (round.stopped) return no("stopped");
      if (waitedTooLong(round, now)) return no("expired");
      if (!hasAnswered(round, "guest")) return no("other-has-not-answered");
      return yes({ yes: { ...round.yes, [seat]: true }, confirmed: round.confirmed || Boolean(round.yes[other(seat)]) });
    case "reject":
      if (seat !== "host") return no("not-host");
      // After the yes it is no longer about who it is: stop the connection instead
      if (round.confirmed) return no("already-opened");
      return yes({ yes: {}, answers: without(round.answers, "guest"), arriving: without(round.arriving, "guest") }, refs(round.answers.guest, round.arriving.guest));
    case "stop":
      return yes({ stopped: true, arriving: {} }, refs(round.arriving.host, round.arriving.guest));
  }
}

/** Everything one person may know about a round. What is not here must not be sent to them */
export interface RoundView {
  question: Round["question"];
  closesAt: number;
  expiresAt: number;
  mine: { kind: AnswerKind; canReplace: boolean } | null;
  canAnswer: boolean;
  /** Only that the other person has answered, never whether it is video, sound or text */
  otherHasAnswered: boolean;
  /** The kind is told when the answer is open, and not before */
  theirs: { kind: AnswerKind } | null;
  locked: Refusal | null;
  /** This person has to say yes before anything opens */
  waitingForYes: boolean;
}

export function viewFor(round: Round, seat: Seat, now: number): RoundView {
  const gone = isExpired(round, now);
  const open = closedBecause(round, seat, now) === null;
  const mine = canReadOwn(round, seat, now) ? round.answers[seat]! : null;
  const locked = lockedBecause(round, seat, now);
  const live = !gone && !round.stopped;
  return {
    question: round.question,
    closesAt: closesAt(round),
    expiresAt: expiresAt(round),
    mine: mine && { kind: mine.kind, canReplace: open },
    canAnswer: open && !mine,
    otherHasAnswered: live && hasAnswered(round, other(seat)),
    theirs: locked ? null : { kind: round.answers[other(seat)]!.kind },
    locked,
    waitingForYes: live && !round.confirmed && !round.yes[seat] && hasAnswered(round, "guest") && !waitedTooLong(round, now),
  };
}
