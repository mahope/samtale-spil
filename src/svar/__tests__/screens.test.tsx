import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SvarApp } from "@/svar/screens/SvarApp";
import { demoLock } from "@/svar/vault";

type Reply = object | { refuse: string };
/** What the made-up server answers, by the name of the call. Everything else is refused */
let server: Record<string, (body: Record<string, unknown>) => Reply>;
let calls: { name: string; body: Record<string, unknown> }[];

const round = (id: string, text: string, more: object = {}) => ({
  id,
  question: { id, text },
  closesAt: 0,
  expiresAt: 0,
  mine: { kind: "text", canReplace: false },
  canAnswer: false,
  otherHasAnswered: true,
  theirs: { kind: "text" },
  locked: null,
  waitingForYes: false,
  ...more,
});
const state = (more: object = {}) => ({ seat: "guest", me: "Emil", partner: "Liva", words: "blå gynge", rounds: [round("r1", "Det første spørgsmål?")], ...more });

beforeEach(() => {
  calls = [];
  server = { state: () => state() };
  vi.stubGlobal("fetch", async (path: string, init: { body: string }) => {
    const name = path.split("/").pop()!;
    const body = JSON.parse(init.body);
    calls.push({ name, body });
    const reply = server[name]?.(body) ?? { refuse: "bad-request" };
    const refused = "refuse" in reply;
    return { ok: !refused, json: async () => (refused ? { reason: reply.refuse } : reply) };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

const open = (hash = "") => {
  history.replaceState(null, "", `/${hash}`);
  render(<SvarApp lock={demoLock} demo />);
};
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const count = (name: string) => calls.filter((c) => c.name === name).length;

describe("the next question", () => {
  const two = () => state({ rounds: [round("r1", "Det første spørgsmål?"), round("r2", "Det andet spørgsmål?", { mine: null, canAnswer: true, otherHasAnswered: false, theirs: null, locked: "answer-first" })] });

  it("is on the table when it has come", async () => {
    server.daily = () => {
      server.state = two;
      return { started: true };
    };
    open();
    await screen.findByRole("heading", { name: "Det første spørgsmål?" });
    press("Næste spørgsmål");
    await screen.findByRole("heading", { name: "Det andet spørgsmål?" });
    expect(screen.getByRole("button", { name: "Svar med video" })).toBeTruthy();
  });

  it("is shown when the other person was the one who drew it", async () => {
    server.daily = () => {
      server.state = two;
      return { started: false, reason: "already-today" };
    };
    open();
    await screen.findByRole("heading", { name: "Det første spørgsmål?" });
    press("Næste spørgsmål");
    await screen.findByRole("heading", { name: "Det andet spørgsmål?" });
    expect(screen.queryByText(/Der kommer et nyt i morgen/)).toBeNull();
  });

  it("says so when there are no more questions", async () => {
    server.daily = () => ({ started: false, reason: "no-questions" });
    open();
    await screen.findByRole("heading", { name: "Det første spørgsmål?" });
    press("Næste spørgsmål");
    expect(await screen.findByText(/ikke flere spørgsmål/)).toBeTruthy();
  });
});

describe("a browser that cannot make a format everyone can play", () => {
  const recording = (types: string[]) => {
    vi.stubGlobal("MediaRecorder", { isTypeSupported: (type: string) => types.includes(type) });
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: vi.fn() }, configurable: true });
    server.state = () => state({ rounds: [round("r1", "Det første spørgsmål?", { mine: null, canAnswer: true, theirs: null, locked: "answer-first" })] });
    open();
    return screen.findByRole("button", { name: "Skriv dit svar" });
  };
  const has = (name: string) => screen.queryByRole("button", { name }) !== null;
  const VIDEO = "video/mp4;codecs=avc1.42E01F,mp4a.40.2";
  const AUDIO = "audio/mp4;codecs=mp4a.40.2";

  it("offers everything when it can", async () => {
    await recording([VIDEO, AUDIO]);
    expect([has("Svar med video"), has("Svar med lyd")]).toEqual([true, true]);
  });

  it("offers sound when only the video is the problem, and says why", async () => {
    await recording([AUDIO, "video/webm"]);
    expect([has("Svar med video"), has("Svar med lyd")]).toEqual([false, true]);
    expect(screen.getByText(/kan ikke lave en video, alle kan se/)).toBeTruthy();
  });

  it("offers text when it only has WebM or Opus, and says why before anything is recorded", async () => {
    await recording(["video/webm", "audio/webm", "video/mp4", "video/mp4;codecs=avc1.42E01F,opus", "audio/mp4;codecs=opus"]);
    expect([has("Svar med video"), has("Svar med lyd")]).toEqual([false, false]);
    expect(screen.getByText(/nogle telefoner ikke kan afspille/)).toBeTruthy();
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
  });
});

describe("a return link", () => {
  const LINK = "#sv_r_made-up-for-a-test";

  it("that is already used leads to the table for the person who is in", async () => {
    server["use-return-link"] = () => ({ refuse: "bad-link" });
    open(LINK);
    await screen.findByRole("heading", { name: "Det første spørgsmål?" });
    expect(location.hash).toBe("");
  });

  it("asks before it takes the place of another conversation in this browser", async () => {
    server["use-return-link"] = (body) => {
      if (!body.replace) return { refuse: "would-replace" };
      server.state = () => state({ partner: "Bo", rounds: [round("r9", "Bos spørgsmål?")] });
      return {};
    };
    open(LINK);
    await screen.findByRole("heading", { name: /allerede en snak/ });
    expect(calls.some((c) => c.body.replace)).toBe(false);
    press("Åbn linket alligevel");
    await screen.findByRole("heading", { name: "Bos spørgsmål?" });
  });
});

describe("an invitation in a browser that is already in use", () => {
  const LINK = "#sv_i_made-up-for-a-test";

  it("tells the host that the link is their own, and offers no form", async () => {
    server.state = () => state({ seat: "host", me: "Liva", partner: null });
    server.peek = () => ({ host: "Liva", expired: false, own: true });
    open(LINK);
    await screen.findByRole("heading", { name: "Det er dit eget link" });
    expect(screen.queryByRole("button", { name: "Se spørgsmålet" })).toBeNull();
    press("Tilbage til jeres spørgsmål");
    await screen.findByRole("heading", { name: "Det første spørgsmål?" });
  });

  it("warns before another conversation is lost, and only then goes on", async () => {
    server.peek = () => ({ host: "Bo", expired: false, own: false });
    server.question = () => ({ text: "Hvad ser du lige nu?" });
    server.join = (body) => (body.replace ? {} : { refuse: "would-replace" });
    open(LINK);
    await screen.findByRole("heading", { name: /allerede en snak med Liva/ });
    expect(screen.getByRole("button", { name: "Gem returlink" })).toBeTruthy();
    press("Åbn linket alligevel");
    await screen.findByRole("heading", { name: /Bo har svaret/ });
    press("Se spørgsmålet");
    fireEvent.change(await screen.findByLabelText("Hvad skal den anden kalde dig?"), { target: { value: "Emil" } });
    fireEvent.click(screen.getByLabelText("18 år eller over"));
    fireEvent.click(screen.getByRole("checkbox"));
    server.state = () => state({ seat: "answering", partner: "Bo", rounds: [round("r7", "Hvad ser du lige nu?", { mine: null, canAnswer: true, theirs: null, locked: "answer-first" })] });
    press("Vælg, hvordan du svarer");
    await screen.findByRole("button", { name: "Svar med video" });
    expect(calls.find((c) => c.name === "join")!.body.replace).toBe(true);
    expect(count("join")).toBe(1);
  });
});
