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

describe("a return link", () => {
  const LINK = "#sv_r_made-up-for-a-test";

  it("that is already used leads to the table for the person who is in", async () => {
    server["use-return-link"] = () => ({ refuse: "already-in" });
    open(LINK);
    await screen.findByRole("heading", { name: "Det første spørgsmål?" });
    expect(location.hash).toBe("");
  });

  it("that is somebody else's or too old says so, and does not show another conversation as if it were the one", async () => {
    server["use-return-link"] = () => ({ refuse: "bad-link" });
    open(LINK);
    await screen.findByRole("heading", { name: "Linket kan ikke bruges" });
    press("Gå til forsiden");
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
    server.peek = () => ({ host: "Liva", expired: false, place: "host" });
    open(LINK);
    await screen.findByRole("heading", { name: "Det er dit eget link" });
    expect(screen.queryByRole("button", { name: "Se spørgsmålet" })).toBeNull();
    press("Tilbage til jeres spørgsmål");
    await screen.findByRole("heading", { name: "Det første spørgsmål?" });
  });

  it("warns before another conversation is lost, and only then goes on", async () => {
    server.peek = () => ({ host: "Bo", expired: false, place: null });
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

describe("two links in one browser", () => {
  const LINK = "#sv_i_made-up-for-a-test";
  /** Emil pressed his way in with Bo's link and has not answered */
  const withBo = () => state({ seat: "answering", partner: "Bo", words: null, rounds: [round("r7", "Bos spørgsmål?", { mine: null, canAnswer: true, theirs: null, locked: "answer-first" })] });

  it("shows the one whose link is open, not the one that was begun", async () => {
    server.state = withBo;
    server.peek = () => ({ host: "Liva", expired: false, place: null });
    open(LINK);
    await screen.findByRole("heading", { name: /Liva har svaret/ });
    expect(screen.queryByText("Bos spørgsmål?")).toBeNull();
  });

  it("goes on with the one that was begun when it is the same link, says who gets the answer and sends the link along", async () => {
    server.state = withBo;
    server.peek = () => ({ host: "Bo", expired: false, place: "answering" });
    server.begin = () => ({ refuse: "wrong-link" });
    open(LINK);
    await screen.findByText("Hvordan vil du svare Bo?");
    press("Skriv dit svar");
    fireEvent.change(await screen.findByLabelText("Dit svar"), { target: { value: "Et svar, der er langt nok til Bo" } });
    press("Send til Bo");
    await screen.findByText(/hører ikke til/);
    expect(calls.find((c) => c.name === "begin")!.body.invitation).toBe(LINK.slice(1));
  });

  it("asks for the link when the page is opened without it, so nobody answers the wrong person", async () => {
    server.state = withBo;
    open();
    await screen.findByRole("heading", { name: "Åbn linket fra Bo igen" });
    expect(screen.queryByRole("button", { name: "Skriv dit svar" })).toBeNull();
    press("Begynd selv en snak");
    await screen.findByRole("heading", { name: /Svar på det samme/ });
  });

  it("asks for the link again when a guest has deleted their answer", async () => {
    server.state = () => state({ rounds: [round("r7", "Bos spørgsmål?", { theirs: null, locked: "not-confirmed" })], partner: "Bo" });
    server.remove = () => {
      server.state = withBo;
      return {};
    };
    open();
    await screen.findByRole("heading", { name: "Bos spørgsmål?" });
    press("Slet mit svar");
    press("Slet svaret");
    await screen.findByRole("heading", { name: "Åbn linket fra Bo igen" });
  });

  it("does not show another conversation when the link was used by somebody else", async () => {
    server.peek = () => ({ refuse: "link-used" });
    open(LINK);
    await screen.findByRole("heading", { name: "Linket kan ikke bruges" });
  });

  it("does not guess when it cannot see whether there is a conversation here already", async () => {
    server.state = () => ({ refuse: "server-error" });
    server.peek = () => ({ host: "Bo", expired: false, place: null });
    open(LINK);
    await screen.findByRole("heading", { name: "Linket kan ikke bruges" });
  });
});

describe("a login that leads nowhere", () => {
  it.each(["bad-link", "link-used"])("%s: opens the first page and says why", async (reason) => {
    server.state = () => ({ refuse: reason });
    open();
    await screen.findByRole("heading", { name: /Svar på det samme/ });
    expect(screen.getByRole("alert").textContent).toMatch(/^Linket/);
  });
});
