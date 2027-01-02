import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SvarApp } from "@/svar/screens/SvarApp";

/** The lock itself is tried in keys.test.ts. Here a locked note is only its own text */
vi.mock("@/svar/client/age", () => ({
  newCode: () => "c".repeat(43),
  newKey: async () => "nøgle",
  publicKey: async () => "offentlig",
  sealNote: async (note: object) => JSON.stringify(note),
  openNote: async (sealed: string) => JSON.parse(sealed),
  sealAnswer: async () => ({ key: "k", size: 1, stream: new Blob(["x"]).stream?.() ?? { getReader: () => ({ cancel: async () => {} }) } }),
  openAnswer: async (stream: unknown) => stream,
}));
vi.mock("@/svar/client/proof", () => ({
  newSigner: async () => ({ sign: "hemmelig", signs: "underskrift" }),
  commitment: async () => "løfte",
  compareCode: async () => "1234 5678 9012",
  signature: async () => "s",
  isFrom: async () => true,
}));
const CARD = JSON.stringify({ talk: "t1", seat: "host", publicKey: "offentlig", signs: "underskrift", commitment: "løfte" });
/** Emil, who has compared the numbers with Liva */
const KEYS = { talk: "t1", me: "nøgle", sign: "hemmelig", signs: "underskrift", signers: ["underskrift"], links: 0, partner: { seat: "host", publicKey: "offentlig", signs: "underskrift", card: "k", code: "1234 5678 9012" } };
const code = "x".repeat(86);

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
const state = (more: object = {}) => ({ talk: "t1", reopening: null, seat: "guest", me: "Emil", partner: "Liva", card: null, opening: null, taking: null, rounds: [round("r1", "Det første spørgsmål?")], ...more });

beforeEach(() => {
  calls = [];
  localStorage.setItem("svar-noegler", JSON.stringify(KEYS));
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
  render(<SvarApp demo />);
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
  const LINK = `#sv_r_${code}`;

  it("that is already used leads to the table for the person who is in", async () => {
    server["peek-return"] = () => ({ refuse: "already-in" });
    open(LINK);
    await screen.findByRole("heading", { name: "Det første spørgsmål?" });
    expect(location.hash).toBe("");
  });

  it("that is somebody else's or too old says so, and does not show another conversation as if it were the one", async () => {
    server["peek-return"] = () => ({ refuse: "bad-link" });
    open(LINK);
    await screen.findByRole("heading", { name: "Linket kan ikke bruges" });
    press("Gå til forsiden");
    await screen.findByRole("heading", { name: "Det første spørgsmål?" });
    expect(location.hash).toBe("");
  });

  it("asks before it takes the place of another conversation in this browser", async () => {
    const bundle = JSON.stringify(KEYS);
    server["peek-return"] = () => ({ bundle });
    server.arrived = () => ({});
    server["use-return-link"] = (body) => {
      if (!body.replace) return { refuse: "would-replace" };
      server.state = () => state({ partner: "Bo", rounds: [round("r9", "Bos spørgsmål?")] });
      return { bundle };
    };
    open(LINK);
    await screen.findByRole("heading", { name: /allerede en snak/ });
    expect(calls.some((c) => c.body.replace)).toBe(false);
    press("Åbn linket alligevel");
    await screen.findByRole("heading", { name: "Bos spørgsmål?" });
  });
});

describe("an invitation in a browser that is already in use", () => {
  const LINK = `#sv_i_${code}`;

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
    server.peek = () => ({ host: "Bo", expired: false, place: null, card: CARD });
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
  const LINK = `#sv_i_${code}`;
  /** Emil pressed his way in with Bo's link and has not answered */
  const withBo = () => state({ seat: "answering", partner: "Bo", rounds: [round("r7", "Bos spørgsmål?", { mine: null, canAnswer: true, theirs: null, locked: "answer-first" })] });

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
    expect(calls.find((c) => c.name === "begin")!.body.invitation).toBe(LINK.slice(1, 49));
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
    server.peek = () => ({ host: "Bo", expired: false, place: null, card: CARD });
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

describe("the page promises no more than it keeps", () => {
  it("does not say that a copy the other person kept can be deleted", async () => {
    open();
    await screen.findByRole("heading", { name: "Det første spørgsmål?" });
    press("Slet mit svar");
    expect(screen.getByText(/Har den anden gemt en kopi, kan vi ikke slette den/)).toBeTruthy();
    expect(screen.queryByText(/forsvinder for jer begge/)).toBeNull();
  });

});

describe("the numbers the two compare", () => {
  const MADE = { ...KEYS, partner: undefined, link: { code: "c", nonce: "n" } };
  const EMILS = JSON.stringify({ seat: "guest", publicKey: "p", signs: "u", nonce: "m" });
  const waiting = (more: object = {}) => state({ seat: "host", me: "Liva", partner: "Emil", card: EMILS, rounds: [round("r1", "Spørgsmålet?", { theirs: null, locked: "not-confirmed", waitingForYes: true })], ...more });

  it("are for a talk, not for a message: the yes waits for that, and carries the card it is about", async () => {
    localStorage.setItem("svar-noegler", JSON.stringify(MADE));
    server.state = () => waiting();
    server.reveal = () => ({});
    server.key = () => ({ answer: "a1", grant: JSON.stringify({ text: JSON.stringify({ talk: "t1", round: "r1", question: "Spørgsmålet?", from: "host", kind: "text", size: 1, key: "k" }), by: "s" }) });
    server.confirm = () => {
      server.state = () => waiting({ rounds: [round("r1", "Spørgsmålet?", { theirs: null, locked: "not-confirmed", waitingForYes: false })] });
      return {};
    };
    open();
    await screen.findByRole("heading", { name: "Er det Emil, du sendte linket til?" });
    expect(await screen.findByText("1234 5678 9012")).toBeTruthy();
    expect(screen.getByText(/Ring til Emil, eller mød Emil\. Skriv ikke/)).toBeTruthy();
    const yes = () => screen.getByRole("button", { name: "Ja, tallene er ens" }) as HTMLButtonElement;
    expect(yes().disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(yes());
    await screen.findByRole("heading", { name: "Emil skal også sige ja" });
    const { body } = calls.find((c) => c.name === "confirm")!;
    expect(body).toMatchObject({ round: "r1", answer: "a1" });
    expect(body.card).toBe(calls.find((c) => c.name === "reveal")!.body.card);
  });

  it("cannot be said yes to before the other person's browser has done its part", async () => {
    localStorage.setItem("svar-noegler", JSON.stringify({ ...KEYS, partner: undefined, came: { code: "c", nonce: "n", maker: { seat: "host", publicKey: "p", signs: "u" }, card: "k", commitment: "løfte" } }));
    server.state = () => state({ card: CARD, rounds: [round("r1", "Spørgsmålet?", { theirs: null, locked: "not-confirmed", waitingForYes: true })] });
    open();
    await screen.findByText("Tallene kommer her, når Liva har åbnet siden.");
    expect(screen.queryByRole("button", { name: "Ja, tallene er ens" })).toBeNull();
  });

  it("warn when somebody else is there than the one the numbers were for", async () => {
    localStorage.setItem("svar-noegler", JSON.stringify({ ...MADE, link: { code: "c", nonce: "n", met: { seat: "guest", publicKey: "p", signs: "u", card: "et andet kort", code: "1111 2222 3333" } } }));
    server.state = () => waiting();
    open();
    await screen.findByText(/Der sidder en anden/);
    expect(screen.queryByText(/\d{4} \d{4} \d{4}/)).toBeNull();
    expect(screen.getByRole("button", { name: "Nej, slet svaret" })).toBeTruthy();
    expect(count("reveal")).toBe(0);
  });
});

describe("keys that are gone", () => {
  it("begins again with new ones when nothing has been sent yet", async () => {
    localStorage.clear();
    server.state = () => state({ seat: "answering", partner: "Liva", rounds: [round("r1", "Spørgsmålet?", { mine: null, canAnswer: true, theirs: null, locked: "answer-first" })] });
    server.peek = () => ({ host: "Liva", expired: false, place: "answering", card: CARD });
    open(`#sv_i_${code}`);
    await screen.findByRole("heading", { name: /Liva har svaret/ });
  });

  it("says so before anybody presses a card, and offers no answers", async () => {
    localStorage.clear();
    server.state = () => state({ talk: "t-other" });
    open();
    await screen.findByRole("heading", { name: "Nøglen til jeres svar er ikke her længere" });
    expect(screen.getByText(/Luk Emil ind igen/)).toBeTruthy();
    // Behind a return link there is a locked copy
    expect(screen.getByText(/vi har ikke nøglen/)).toBeTruthy();
    expect(screen.queryByText(/ingen kopi/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Vend/ })).toBeNull();
  });

  const LIVAS = JSON.stringify({ seat: "host", publicKey: "p", signs: "u", nonce: "m" });
  const asks = (ready: boolean) => state({ reopening: { asker: { card: LIVAS, opening: null, from: Date.parse("2027-01-02T10:00:00"), ready } } });

  it("asks this one to compare the numbers, and lets nobody in before the wait is over", async () => {
    localStorage.setItem("svar-noegler", JSON.stringify({ ...KEYS, again: { code: "c", nonce: "n" } }));
    server.state = () => asks(false);
    server.reveal = () => ({});
    server.key = (body) => ({ answer: "a", grant: JSON.stringify({ text: JSON.stringify({ talk: "t1", round: "r1", question: "Det første spørgsmål?", from: body.whose === "mine" ? "guest" : "host", kind: "text", size: 1, key: "k" }), by: "s" }) });
    server["keys-for-other"] = () => ({ keys: (["mine", "theirs"] as const).map((whose) => ({ round: "r1", from: whose === "mine" ? "guest" : "host", ...server.key({ whose }) })) });
    server["let-in"] = () => {
      server.state = () => state();
      return {};
    };
    open();
    await screen.findByRole("heading", { name: "Nogen beder om at komme ind som Liva" });
    expect(await screen.findByText("1234 5678 9012")).toBeTruthy();
    expect(screen.getByText(/Ring til Liva, eller mød Liva\. Skriv ikke/)).toBeTruthy();
    expect(screen.getByText(/Du kan lukke Liva ind fra lørdag/)).toBeTruthy();
    expect(screen.getByText(/Kig forbi hver dag.*åbner svarene igen for jer begge, også i Livas gamle browser/)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox"));
    const yes = () => screen.getByRole("button", { name: "Ja, luk Liva ind" }) as HTMLButtonElement;
    expect(yes().disabled).toBe(true);
    server.state = () => asks(true);
    fireEvent(document, new Event("visibilitychange"));
    await waitFor(() => expect(yes().disabled).toBe(false));
    fireEvent.click(yes());
    await screen.findByRole("button", { name: "Luk Liva ind igen" });
    expect((calls.find((c) => c.name === "let-in")!.body.grants as object[]).length).toBe(2);
  });

  it("warns the one whose place it is, and takes a no", async () => {
    server.state = () => state({ taking: { from: Date.parse("2027-01-02T10:00:00") } });
    server["refuse-reopen"] = () => {
      server.state = () => state();
      return {};
    };
    open();
    await screen.findByRole("heading", { name: "Er det dig, der vil ind et andet sted?" });
    press("Nej, det er ikke mig");
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Er det dig, der vil ind et andet sted?" })).toBeNull());
    expect(calls.filter((c) => c.name === "refuse-reopen").map((c) => c.body)).toEqual([{ whose: "mine" }]);
  });

  const refused = () => state({ refused: true, closed: true, rounds: [round("r1", "Det første spørgsmål?", { theirs: null, locked: "disputed" })] });

  it("says both things a no can mean, and offers to stop", async () => {
    server.state = () => refused();
    server.stop = () => ({});
    open();
    await screen.findByRole("heading", { name: "Er det Liva, der sidder i den gamle browser?" });
    expect(screen.getByText(/Enten var det ikke Liva, der bad om det, eller også har en anden Livas gamle telefon/)).toBeTruthy();
    expect(screen.getByText(/Er telefonen stjålet, så stop forbindelsen.*kan stadig vise Livas eget svar/)).toBeTruthy();
    // Said once, and not as if this person had said no
    expect(screen.queryByText(/Der er sagt nej herfra/)).toBeNull();
    expect(screen.getByText(/Ring til Liva, eller mød Liva\. Skriv ikke/)).toBeTruthy();
    press("Telefonen er stjålet");
    press("Stop, telefonen er stjålet");
    await waitFor(() => expect(count("stop")).toBe(1));
  });

  it("opens the old browser again when the other person has said no themselves", async () => {
    server.state = () => refused();
    server["trust-old"] = () => {
      server.state = () => state();
      return {};
    };
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Liva har selv sagt nej" }));
    expect(count("trust-old")).toBe(0);
    press("Ja, åbn svarene igen");
    await waitFor(() => expect(screen.queryByRole("heading", { name: /den gamle browser/ })).toBeNull());
    expect(count("trust-old")).toBe(1);
  });

  it("closes only the other person's card after a no, and does not say that the other can open it when their phone is gone", async () => {
    server.state = () => state({ closed: true, rounds: [round("r1", "Det første spørgsmål?", { theirs: null, locked: "disputed" })] });
    open();
    await screen.findByRole("heading", { name: "I er lukket for hinandens svar" });
    expect(screen.getByText(/Har en anden Livas telefon, kan Liva ikke gøre det/)).toBeTruthy();
    for (const name of [/^Vend/, "Næste spørgsmål", "Lav dit svar om", "Luk Liva ind igen"]) expect(screen.queryByRole("button", { name })).toBeNull();
    for (const name of [/^Se dit svar/, "Slet mit svar", "Stop forbindelsen", "Gem returlink"]) expect(screen.getByRole("button", { name })).toBeTruthy();
  });

  it("lets the one who said no open for a new link later", async () => {
    server.state = () => state({ barred: true });
    server["allow-again"] = () => {
      server.state = () => state();
      return {};
    };
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Tillad nye links" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Tillad nye links" })).toBeNull());
    expect(count("allow-again")).toBe(1);
  });

  it("warns also a browser that has lost its keys that somebody asks for the place, and lets it say no, delete and stop", async () => {
    localStorage.clear();
    server.state = () => state({ talk: "t-other", closed: true, taking: { from: Date.parse("2027-01-02T10:00:00") } });
    server["refuse-reopen"] = () => {
      server.state = () => state({ talk: "t-other", closed: true });
      return {};
    };
    server.leave = () => ({});
    open();
    await screen.findByRole("heading", { name: "Nøglen til jeres svar er ikke her længere" });
    press("Nej, det er ikke mig");
    await screen.findByRole("heading", { name: "I er lukket for hinandens svar" });
    expect(screen.getByRole("heading", { name: "Nøglen til jeres svar er ikke her længere" })).toBeTruthy();
    press("Slet mine svar, og stop");
    press("Slet og stop");
    await waitFor(() => expect(count("leave")).toBe(1));
  });

  it("says before anybody answers that the answers are lost when both lose their way in, and again by the return link", async () => {
    open();
    await screen.findByRole("button", { name: "Gem returlink" });
    expect(screen.getByText(/Mister I begge adgangen, er svarene tabt\. Før den anden har sagt ja, og efter et stop, er dit eget svar tabt, hvis bare du selv/)).toBeTruthy();
    cleanup();
    server.state = () => ({ refuse: "no-session" });
    open();
    await screen.findByRole("button", { name: "Vis dagens spørgsmål" });
    expect(screen.getByText(/Mister I begge adgangen, er svarene tabt/)).toBeTruthy();
  });

  it("lets a browser that was replaced see its own answer, delete and stop", async () => {
    server.state = () => state({ replaced: true, rounds: [round("r1", "Det første spørgsmål?", { theirs: null, locked: "disputed" })] });
    server.leave = () => ({});
    open();
    await screen.findByRole("heading", { name: "Din plads er flyttet til en anden browser" });
    expect(screen.getByRole("button", { name: /^Se dit svar/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Vend/ })).toBeNull();
    press("Slet mine svar, og stop");
    press("Slet og stop");
    await waitFor(() => expect(count("leave")).toBe(1));
  });

  it("tells the one who waits what to do, and when", async () => {
    const LINK = `#sv_g_${code}`;
    server["peek-reopen"] = () => ({ partner: "Liva", me: "Emil", seat: "guest", card: CARD });
    server["ask-reopen"] = () => {
      server.state = () => state({ seat: "asking", rounds: [], opening: JSON.stringify({ nonce: "n" }), taking: { from: Date.parse("2027-01-02T10:00:00") } });
      return {};
    };
    open(LINK);
    await screen.findByRole("heading", { name: "Liva vil lukke dig ind igen, Emil" });
    press("Bed om at komme ind");
    await screen.findByRole("heading", { name: "Vent på, at Liva lukker dig ind" });
    expect(await screen.findByText("1234 5678 9012")).toBeTruthy();
    expect(screen.getByText(/ind fra lørdag/)).toBeTruthy();
    expect(location.hash).toBe("");
  });
});
