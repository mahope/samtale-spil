// @vitest-environment node
import { describe, expect, it } from "vitest";
import { nextDaily } from "@/svar/core/daily";
import { TEXT_LIMITS, TIMES, checkMedia, checkText, countCharacters, MAX_BYTES } from "@/svar/core/limits";
import { apply, lockedBecause, newRound, other, viewFor, type Command, type Round, type Seat } from "@/svar/core/round";

const T0 = Date.parse("2026-12-30T18:00:00Z");
const MIN = 60_000;
const DAY = 86_400_000;
const question = { id: "t-1", text: "Hvilken lyd hører til dit hjem lige nu?" };

function must(round: Round, seat: Seat, command: Command, now = T0 + MIN) {
  const result = apply(round, seat, command, now);
  if (!result.ok) throw new Error(result.reason);
  return result.round;
}
const why = (round: Round, seat: Seat, command: Command, now = T0 + MIN) => {
  const result = apply(round, seat, command, now);
  return result.ok ? "ok" : result.reason;
};
const answer = (round: Round, seat: Seat, ref = `${seat}-1`, now = T0 + MIN) => must(must(round, seat, { type: "begin", ref, kind: "video" }, now), seat, { type: "arrive", ref }, now);
const both = () => must(must(answer(answer(newRound(question, T0), "host"), "guest"), "host", { type: "confirm" }), "guest", { type: "confirm" });

describe("you see the other's answer when you have answered", () => {
  it("keeps the host's answer locked until the guest has answered and both have said yes", () => {
    let round = answer(newRound(question, T0), "host");
    expect(lockedBecause(round, "guest", T0 + MIN)).toBe("answer-first");
    expect(why(round, "guest", { type: "open" })).toBe("answer-first");

    round = must(round, "guest", { type: "begin", ref: "g", kind: "text" });
    // half an upload opens nothing
    expect(why(round, "guest", { type: "open" })).toBe("answer-first");
    expect(viewFor(round, "host", T0 + MIN).otherHasAnswered).toBe(false);

    round = must(round, "guest", { type: "arrive", ref: "g" });
    expect(why(round, "guest", { type: "open" })).toBe("not-confirmed");
    expect(why(round, "host", { type: "open" })).toBe("not-confirmed");

    round = must(round, "host", { type: "confirm" });
    expect(viewFor(round, "host", T0 + MIN)).toMatchObject({ waitingForYes: false, locked: "not-confirmed" });
    expect(viewFor(round, "guest", T0 + MIN).waitingForYes).toBe(true);
    expect(why(round, "host", { type: "open" })).toBe("not-confirmed");
    // The same person saying it twice is not two people
    expect(why(must(round, "host", { type: "confirm" }), "host", { type: "open" })).toBe("not-confirmed");

    round = must(round, "guest", { type: "confirm" });
    expect(why(round, "guest", { type: "open" })).toBe("ok");
    expect(why(round, "host", { type: "open" })).toBe("ok");
  });

  it("tells that an answer waits, but not what it is", () => {
    const round = answer(newRound(question, T0, true), "host");
    const view = viewFor(round, "guest", T0 + MIN);
    expect(view).toMatchObject({ otherHasAnswered: true, theirs: null, locked: "answer-first", canAnswer: true });
    expect(JSON.stringify(view)).not.toMatch(/video|host-1|arrivedAt|opened/);
  });

  // Every order of commands up to a depth, checked against the rule in one sentence
  it("never opens an answer to someone without one of their own, whatever the order", () => {
    const commands: [Seat, Command][] = (["host", "guest"] as const).flatMap((seat) => [
      [seat, { type: "begin", ref: `${seat}-x`, kind: "audio" }],
      [seat, { type: "arrive", ref: `${seat}-x` }],
      [seat, { type: "open" }],
      [seat, { type: "delete" }],
      [seat, { type: "confirm" }],
      ...(seat === "host" ? ([[seat, { type: "reject" }], [seat, { type: "stop" }]] as [Seat, Command][]) : []),
    ] as [Seat, Command][]);
    let opened = 0;
    const seen = new Set<string>();
    const walk = (round: Round, depth: number) => {
      const key = `${depth}|${JSON.stringify(round)}`;
      if (!depth || seen.has(key)) return;
      seen.add(key);
      for (const [seat, command] of commands) {
        const result = apply(round, seat, command, T0 + MIN);
        if (!result.ok) continue;
        if (command.type === "open") {
          opened++;
          expect(round.answers[seat]?.state).toBe("arrived");
          expect(round.answers[other(seat)]?.state).toBe("arrived");
          expect(round.confirmed && !round.stopped).toBe(true);
        }
        walk(result.round, depth - 1);
      }
    };
    walk(newRound(question, T0), 9);
    // The walk has to reach open answers, or it proves nothing
    expect(opened).toBeGreaterThan(10);
  });
});

describe("changing your mind", () => {
  it("can answer again until somebody has looked", () => {
    let round = must(both(), "host", { type: "begin", ref: "host-2", kind: "text" });
    // the first answer counts while the new one is on its way
    expect(lockedBecause(round, "guest", T0 + MIN)).toBeNull();
    const result = apply(round, "host", { type: "arrive", ref: "host-2" }, T0 + MIN);
    expect(result).toMatchObject({ ok: true, discard: ["host-1"] });

    round = must(round, "guest", { type: "open" });
    expect(why(round, "host", { type: "arrive", ref: "host-2" })).toBe("already-opened");
    expect(why(round, "guest", { type: "begin", ref: "guest-2", kind: "text" })).toBe("already-opened");
    expect(viewFor(round, "guest", T0 + MIN).mine).toEqual({ kind: "video", canReplace: false });
  });

  it("closes both ways when one deletes, and looking first ends the round for that person", () => {
    const looked = must(both(), "guest", { type: "open" });
    const result = apply(looked, "guest", { type: "delete" }, T0 + MIN);
    expect(result).toMatchObject({ ok: true, discard: ["guest-1"] });
    const round = (result as { round: Round }).round;
    expect(lockedBecause(round, "guest", T0 + MIN)).toBe("answer-first");
    expect(lockedBecause(round, "host", T0 + MIN)).toBe("other-has-not-answered");
    expect(why(round, "guest", { type: "begin", ref: "again", kind: "text" })).toBe("finished");
  });

  it("can delete and answer again when nobody has looked", () => {
    const round = must(both(), "guest", { type: "delete" });
    expect(lockedBecause(answer(round, "guest", "guest-2"), "guest", T0 + MIN)).toBeNull();
  });

  it("forgets a yes when the person it was about has gone", () => {
    const said = must(answer(answer(newRound(question, T0), "host"), "guest"), "host", { type: "confirm" });
    for (const [seat, type] of [["guest", "delete"], ["host", "reject"]] as const) {
      const next = answer(must(said, seat, { type }), "guest", "guest-2");
      expect(viewFor(next, "host", T0 + MIN).waitingForYes).toBe(true);
      expect(why(must(next, "guest", { type: "confirm" }), "guest", { type: "open" })).toBe("not-confirmed");
    }
  });

  it("throws the stranger's answer away when the host says it is somebody else", () => {
    const round = answer(answer(newRound(question, T0), "host"), "guest");
    const result = apply(round, "host", { type: "reject" }, T0 + MIN);
    expect(result).toMatchObject({ ok: true, discard: ["guest-1"] });
    expect(Object.keys((result as { round: Round }).round.answers)).toEqual(["host"]);
    expect(why(both(), "host", { type: "reject" })).toBe("already-opened");
  });
});

describe("time", () => {
  it("closes after seven days, with an hour to finish sending", () => {
    const end = T0 + TIMES.answerWindow;
    const began = must(newRound(question, T0, true), "guest", { type: "begin", ref: "g", kind: "video" }, end - 1);
    expect(why(began, "guest", { type: "arrive", ref: "g" }, end + 59 * MIN)).toBe("ok");
    expect(why(began, "guest", { type: "arrive", ref: "g" }, end + 60 * MIN)).toBe("window-closed");
    expect(why(began, "host", { type: "begin", ref: "h", kind: "video" }, end)).toBe("window-closed");
  });

  it("does not open for the one who never answered when the window closes", () => {
    const round = answer(newRound(question, T0, true), "host");
    expect(lockedBecause(round, "guest", T0 + 8 * DAY)).toBe("answer-first");
    expect(viewFor(round, "host", T0 + 8 * DAY).mine).toEqual({ kind: "video", canReplace: false });
  });

  it("keeps an open round for ninety days and then shows nothing", () => {
    expect(lockedBecause(both(), "host", T0 + 90 * DAY - 1)).toBeNull();
    const view = viewFor(both(), "host", T0 + 90 * DAY);
    expect(view).toMatchObject({ mine: null, theirs: null, otherHasAnswered: false, locked: "expired" });
  });

  it("takes the host's yes for seven days after the guest answered, and not later", () => {
    const round = answer(answer(newRound(question, T0), "host"), "guest", "guest-1", T0 + 3 * DAY);
    expect(viewFor(round, "host", T0 + 10 * DAY - 1).waitingForYes).toBe(true);
    expect(why(round, "host", { type: "confirm" }, T0 + 10 * DAY - 1)).toBe("ok");
    expect(viewFor(round, "host", T0 + 10 * DAY).waitingForYes).toBe(false);
    expect(why(round, "host", { type: "confirm" }, T0 + 10 * DAY)).toBe("expired");
  });

  it("closes both ways at once when somebody stops, and leaves each their own", () => {
    const round = must(both(), "guest", { type: "stop" });
    for (const seat of ["host", "guest"] as const) {
      expect(viewFor(round, seat, T0 + MIN)).toMatchObject({ locked: "stopped", theirs: null, mine: { kind: "video" }, otherHasAnswered: false });
    }
    expect(why(round, "host", { type: "begin", ref: "h", kind: "text" })).toBe("stopped");
  });
});

describe("the daily question", () => {
  const ids = ["a", "b", "c", "d"];
  const day = (n: number, seats: Seat[] = ["host", "guest"]) => {
    let round: Round = newRound({ id: ids[n], text: "" }, T0 + n * DAY, true);
    for (const seat of seats) round = answer(round, seat, `${seat}${n}`, T0 + n * DAY + MIN);
    return round;
  };

  it("comes once a day in Denmark, not every 24 hours", () => {
    expect(nextDaily([day(0)], ids, T0 + 2 * MIN)).toEqual({ start: false, reason: "already-today" });
    // 23.30 UTC is half past midnight in Denmark
    expect(nextDaily([day(0)], ids, Date.parse("2026-12-30T23:30:00Z"))).toEqual({ start: true, questionId: "b" });
  });

  it("waits for both when one has let two in a row pass, and goes on after an answer", () => {
    expect(nextDaily([day(0), day(1, ["host"])], ids, T0 + 2 * DAY)).toEqual({ start: true, questionId: "c" });
    const two = [day(0, ["host"]), day(1, ["host"])];
    expect(nextDaily(two, ids, T0 + 2 * DAY)).toEqual({ start: false, reason: "waiting-for-answers" });
    two[1] = answer(two[1], "guest", "late", T0 + 2 * DAY);
    expect(nextDaily(two, ids, T0 + 2 * DAY)).toEqual({ start: true, questionId: "c" });
  });

  it("is no dead end when every window has closed", () => {
    expect(nextDaily([day(0, []), day(1, [])], ids, T0 + 9 * DAY)).toEqual({ start: true, questionId: "c" });
  });

  it("stops for a pause, a guest without a yes and an empty deck", () => {
    expect(nextDaily([day(0)], ids, T0 + DAY, { guest: true })).toMatchObject({ reason: "paused" });
    expect(nextDaily([newRound(question, T0)], ids, T0 + DAY)).toMatchObject({ reason: "not-confirmed" });
    expect(nextDaily([day(0)], ["a"], T0 + DAY)).toMatchObject({ reason: "no-questions" });
  });
});

describe("limits", () => {
  it("counts an emoji as one character", () => {
    expect(countCharacters("👨‍👩‍👧æøå")).toBe(4);
    expect(checkText("👨‍👩‍👧".repeat(TEXT_LIMITS.max))).toBeNull();
    expect(checkText("a".repeat(TEXT_LIMITS.max + 1))).toBe("too-long");
    expect(checkText("Kort svar")).toBe("too-short");
    expect(checkText("   ")).toBe("empty");
  });

  it("takes media from three seconds to the limit and 80 MB", () => {
    expect(checkMedia("video", 2.9, 1000)).toBe("too-short");
    expect(checkMedia("video", NaN, 1000)).toBe("too-short");
    expect(checkMedia("video", 121, 1000)).toBeNull();
    expect(checkMedia("video", 130, 1000)).toBe("too-long");
    expect(checkMedia("audio", 299, MAX_BYTES)).toBeNull();
    expect(checkMedia("audio", 299, MAX_BYTES + 1)).toBe("too-big");
    expect(checkMedia("audio", 10, 0)).toBe("empty");
  });
});
