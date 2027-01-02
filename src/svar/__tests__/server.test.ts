// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { LOCK_ROOM, TIMES } from "@/svar/core/limits";
import { API, createHandler } from "@/svar/server/handler";
import { nameOf } from "@/svar/core/name";
import { SvarService } from "@/svar/server/service";
import { AGE_HEADER, AGE_TEXT_BEGIN, MemoryStore } from "@/svar/vault";

/** Looks like a locked thing, which is all the server can see. The real lock is tried in keys.test.ts */
const note = (what: string) => `${AGE_TEXT_BEGIN}\n${what}`;
/** What our own page always sends along */
const ALONG: Record<string, object> = {
  invite: { card: note("Livas kort") },
  join: { card: note("Emils kort") },
  finish: { grants: { host: note("til Liva"), guest: note("til Emil") } },
  confirm: { grant: note("til Emil") },
  "return-link": { bundle: note("bundt") },
};

const ORIGIN = "https://svar.example.test";
const LIVA = "Livas hemmelige svar om naboens trompet";
const EMIL = "Emils svar handler om en gammel elevator";
const QUESTIONS = [
  { id: "q1", text: "Hvilken lyd hører til dit hjem lige nu?" },
  { id: "q2", text: "Hvem lærte dig noget uden at vide det?" },
];

let now: number;
let store: MemoryStore;
let service: SvarService;
let handle: ReturnType<typeof createHandler>;
let log: string[];
let addresses: string[];

/** A browser: remembers its cookie and nothing else */
class Browser {
  cookie = "";
  seen: string[] = [];
  /** The invitation in the address of the page */
  link: string | undefined;

  async raw(call: string, body: BodyInit, headers: Record<string, string> = {}) {
    const url = `${ORIGIN}${API}${call}`;
    addresses.push(url);
    const response = await handle(new Request(url, { method: "POST", body, headers: { origin: ORIGIN, cookie: this.cookie, ...headers } }));
    const cookie = response.headers.get("set-cookie");
    if (cookie) this.cookie = cookie.split(";")[0];
    const text = await response.text();
    this.seen.push(text);
    return { status: response.status, text, headers: response.headers };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async call(name: string, body: { invitation?: string; [key: string]: unknown } = {}): Promise<any> {
    if (name === "join") this.link = body.invitation;
    const { status, text } = await this.raw(name, JSON.stringify({ ...ALONG[name], ...body }));
    return { status, ...JSON.parse(text) };
  }

  async round(n = 0) {
    return (await this.call("state")).rounds[n];
  }

  async begin(text: string, n = 0) {
    const bytes = new TextEncoder().encode(AGE_HEADER + text);
    const about = { kind: "text", bytes: bytes.byteLength, seconds: 0 };
    return { bytes, ...(await this.call("begin", { round: (await this.round(n)).id, about, invitation: this.link })) };
  }

  send(ref: string, bytes: Uint8Array, offset = 0) {
    return this.raw("send", bytes as BodyInit, { "x-svar-ref": ref, "x-svar-offset": String(offset) });
  }

  async answer(text: string, n = 0) {
    const { ref, bytes } = await this.begin(text, n);
    await this.send(ref, bytes);
    return this.call("finish", { ref });
  }

  async read(whose: "mine" | "theirs", n = 0) {
    const reply = await this.raw("answer", JSON.stringify({ round: (await this.round(n)).id, whose }));
    return { ...reply, text: reply.text.replace(AGE_HEADER, "") };
  }
}

/** One person's yes, about the card the other came with. The code itself is tried in keys.test.ts */
const sayYes = async (who: Browser, about: string) => {
  const round = (await who.round()).id;
  const { answer } = await who.call("key", { round, whose: "mine" });
  return who.call("confirm", { round, card: await nameOf(note(about)), answer });
};
const show = async () => liva.call("reveal", { card: await nameOf(note("Emils kort")), nonce: note("Livas tal") });
const agree = async () => {
  await show();
  expect(await sayYes(liva, "Emils kort")).toMatchObject({ status: 200 });
  expect(await sayYes(emil, "Livas kort")).toMatchObject({ status: 200 });
};
const person = (name: string) => ({ name, age: "18+" });
let liva: Browser;
let emil: Browser;
let invitation: string;

beforeEach(async () => {
  now = Date.parse("2026-12-30T18:00:00Z");
  log = [];
  addresses = [];
  store = new MemoryStore();
  service = new SvarService({ store, questions: QUESTIONS, now: () => now });
  handle = createHandler(service, { origin: ORIGIN, log: (line) => log.push(JSON.stringify(line)) });
  liva = new Browser();
  emil = new Browser();
  await liva.call("start", { person: person("Liva") });
  await liva.answer(LIVA);
  invitation = (await liva.call("invite")).invitation;
});

const joinAndAnswer = async () => {
  await emil.call("join", { invitation, person: person("Emil") });
  return emil.answer(EMIL);
};

describe("the server keeps the rule, not the screen", () => {
  it("refuses the host's answer at every step until both have answered and both have said yes", async () => {
    await emil.call("join", { invitation, person: person("Emil") });
    expect(await emil.read("theirs")).toMatchObject({ status: 403, text: '{"reason":"answer-first"}' });

    const { ref, bytes } = await emil.begin(EMIL);
    await emil.send(ref, bytes.slice(0, 30));
    expect(await emil.call("finish", { ref })).toMatchObject({ reason: "not-ready" });
    expect((await emil.read("theirs")).status).toBe(403);

    await emil.send(ref, bytes.slice(30), 30);
    await emil.call("finish", { ref });
    expect(await emil.read("theirs")).toMatchObject({ text: '{"reason":"not-confirmed"}' });
    expect(await liva.read("theirs")).toMatchObject({ text: '{"reason":"not-confirmed"}' });
    // Nobody can say yes before there is a code to compare, or about somebody else
    expect(await sayYes(emil, "Livas kort")).toMatchObject({ status: 403, reason: "compare-first" });
    expect(await liva.call("reveal", { card: await nameOf(note("Bos kort")), nonce: note("Livas tal") })).toMatchObject({ reason: "someone-else" });
    await show();
    expect(await sayYes(liva, "Bos kort")).toMatchObject({ reason: "someone-else" });
    expect(await emil.call("confirm", { round: (await emil.round()).id, card: await nameOf(note("Livas kort")), answer: "et ældre svar" })).toMatchObject({ reason: "answer-changed" });
    // One yes opens nothing, for either of them
    await sayYes(liva, "Emils kort");
    expect(await emil.read("theirs")).toMatchObject({ text: '{"reason":"not-confirmed"}' });
    expect(await liva.read("theirs")).toMatchObject({ text: '{"reason":"not-confirmed"}' });

    // Nothing the guest was sent so far contains the answer
    expect(emil.seen.join()).not.toContain(LIVA);
    expect(liva.seen.join()).not.toContain(EMIL);

    await agree();
    expect((await emil.read("theirs")).text).toBe(LIVA);
    expect((await liva.read("theirs")).text).toBe(EMIL);
  });

  it("keeps a second question locked too, for two who know each other", async () => {
    await joinAndAnswer();
    await agree();
    now += 86_400_000;
    expect(await emil.call("daily")).toMatchObject({ started: true });
    expect(await liva.call("daily")).toMatchObject({ started: false, reason: "already-today" });
    await liva.answer(LIVA, 1);
    expect(await emil.read("theirs", 1)).toMatchObject({ text: '{"reason":"answer-first"}' });
    await emil.answer(EMIL, 1);
    expect((await emil.read("theirs", 1)).text).toBe(LIVA);
  });

  it("turns away someone with no cookie, another site and somebody else's round and upload", async () => {
    const stranger = new Browser();
    const round = (await liva.round()).id;
    expect(await stranger.call("answer", { round, whose: "mine" })).toMatchObject({ status: 401 });
    await stranger.call("start", { person: person("Fremmed") });
    expect(await stranger.call("answer", { round, whose: "mine" })).toMatchObject({ status: 400 });
    const { ref } = await liva.begin("Et nyt svar, der er langt nok");
    expect(await stranger.send(ref, new Uint8Array(3))).toMatchObject({ text: '{"reason":"nothing-arriving"}' });
    expect((await liva.raw("state", "{}", { origin: "https://evil.example" })).status).toBe(403);
  });

});

describe("the link", () => {
  it("shows a name first, then the question, and is not used up by looking", async () => {
    expect(await emil.call("peek", { invitation })).toEqual({ status: 200, host: "Liva", expired: false, place: null, card: note("Livas kort") });
    expect(await emil.call("question", { invitation })).toMatchObject({ text: QUESTIONS[0].text });
    expect(await emil.call("peek", { invitation })).toMatchObject({ status: 200 });
  });

  it("takes the answer to the one whose link is open, and to nobody else", async () => {
    const bo = new Browser();
    await bo.call("start", { person: person("Bo") });
    await bo.answer("Bos svar er også langt nok her");
    const fromBo = (await bo.call("invite")).invitation;
    // Emil presses his way in with Bo's link, answers nothing and opens Liva's
    await emil.call("join", { invitation: fromBo, person: person("Emil") });
    expect(await emil.call("peek", { invitation: fromBo })).toMatchObject({ host: "Bo", place: "answering" });
    expect(await emil.call("peek", { invitation })).toMatchObject({ host: "Liva", place: null });
    emil.link = invitation;
    expect(await emil.begin(EMIL)).toMatchObject({ status: 409, reason: "wrong-link" });
    emil.link = undefined;
    expect(await emil.begin(EMIL)).toMatchObject({ status: 409, reason: "wrong-link" });
    expect(store.count).toBe(2);
    // Nothing is given up, so Liva's link takes him to Liva without a question
    expect(await emil.call("join", { invitation, person: person("Emil") })).toMatchObject({ status: 200 });
    expect(await emil.answer(EMIL)).toMatchObject({ status: 200 });
    expect((await liva.call("state")).partner).toBe("Emil");
    expect((await bo.call("state")).partner).toBeNull();
  });

  it("knows the people it belongs to when it is used, and only them", async () => {
    await joinAndAnswer();
    expect(await emil.call("peek", { invitation })).toMatchObject({ place: "guest" });
    expect(await liva.call("peek", { invitation })).toMatchObject({ place: "host" });
    const bo = new Browser();
    await bo.call("start", { person: person("Bo") });
    expect(await bo.call("peek", { invitation })).toMatchObject({ status: 410, reason: "link-used" });
  });

  it("belongs to the first whole answer, also when two finish at the same moment", async () => {
    const second = new Browser();
    await emil.call("join", { invitation, person: person("Emil") });
    await second.call("join", { invitation, person: person("Bo") });
    const [a, b] = [await emil.begin(EMIL), await second.begin("Bos svar er også langt nok her")];
    await emil.send(a.ref, a.bytes);
    await second.send(b.ref, b.bytes);
    const results = await Promise.all([emil.call("finish", { ref: a.ref }), second.call("finish", { ref: b.ref })]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 410]);
    expect(store.count).toBe(2);
    expect((await second.call("peek", { invitation })).reason).toBe("link-used");
  });

  it("expires after 72 hours, but lets someone who had begun finish within the hour", async () => {
    await emil.call("join", { invitation, person: person("Emil") });
    now += TIMES.invitation - 1;
    const { ref, bytes } = await emil.begin(EMIL);
    now += 30 * 60_000;
    expect(await new Browser().call("join", { invitation, person: person("Bo") })).toMatchObject({ reason: "link-expired" });
    await emil.send(ref, bytes);
    expect((await emil.call("finish", { ref })).status).toBe(200);
  });

  it("is closed by a new one", async () => {
    await liva.call("invite");
    expect(await emil.call("peek", { invitation })).toMatchObject({ status: 404 });
  });

  it("is closed when the host deletes the answer that was waiting", async () => {
    const early = new Browser();
    await early.call("join", { invitation, person: person("Bo") });
    await liva.call("remove", { round: (await liva.round()).id });
    expect(await emil.call("peek", { invitation })).toMatchObject({ status: 404 });
    expect(await emil.call("join", { invitation, person: person("Emil") })).toMatchObject({ status: 404 });
    // Somebody who was already in the middle of it gets no seat either
    expect(await early.call("state")).toMatchObject({ status: 404 });
    // A new answer needs a new link
    await liva.answer(LIVA);
    expect(await emil.call("peek", { invitation })).toMatchObject({ status: 404 });
  });

  it("gives no seat once it is replaced, also to someone who was already in or sending", async () => {
    const [bo, eva] = [new Browser(), new Browser()];
    await bo.call("join", { invitation, person: person("Bo") });
    await eva.call("join", { invitation, person: person("Eva") });
    const sending = await eva.begin("Evas svar er også langt nok her");
    await eva.send(sending.ref, sending.bytes);
    const later = (await liva.call("invite")).invitation;
    expect(await eva.call("finish", { ref: sending.ref })).toMatchObject({ reason: "bad-link" });
    expect(await bo.call("state")).toMatchObject({ reason: "bad-link" });
    expect(await emil.call("join", { invitation: later, person: person("Emil") })).toMatchObject({ status: 200 });
    expect((await emil.answer(EMIL)).status).toBe(200);
    expect((await liva.call("state")).partner).toBe("Emil");
  });

  it("is not killed by a stranger who presses stop", async () => {
    const bo = new Browser();
    await bo.call("join", { invitation, person: person("Bo") });
    expect((await bo.call("stop")).status).toBe(403);
    expect((await emil.call("peek", { invitation })).status).toBe(200);
  });

  it("is open again when the guest deletes before the yes", async () => {
    await joinAndAnswer();
    await emil.call("remove", { round: (await emil.round()).id });
    expect(await liva.call("state")).toMatchObject({ partner: null, card: null });
    expect((await liva.call("invite")).status).toBe(200);
  });

  it("goes with the stranger when the host says no", async () => {
    await joinAndAnswer();
    const state = await liva.call("state");
    expect(state).toMatchObject({ partner: "Emil" });
    expect(state.card).toBe(note("Emils kort"));
    await liva.call("reject", { round: state.rounds[0].id });
    expect(store.count).toBe(1);
    expect((await emil.call("state")).status).toBe(401);
    expect((await liva.call("invite")).status).toBe(200);
  });
});

describe("sending", () => {
  it("goes on where it stopped, and a piece sent twice is stored once", async () => {
    const { ref, bytes } = await liva.begin("Første del af svaret og så resten af svaret");
    await liva.send(ref, bytes.slice(0, 32));
    expect(JSON.parse((await liva.send(ref, bytes.slice(0, 32))).text)).toEqual({ size: 32 });
    expect(await liva.send(ref, bytes.slice(40), 40)).toMatchObject({ status: 409, text: '{"reason":"wrong-offset","size":32}' });
    await liva.send(ref, bytes.slice(32), 32);
    expect((await liva.call("finish", { ref })).status).toBe(200);
    // the reply was lost
    expect((await liva.call("finish", { ref })).status).toBe(200);
    expect((await liva.read("mine")).text).toBe("Første del af svaret og så resten af svaret");
    expect(store.count).toBe(1);
  });

  it("answers a second finish while the first is at work, instead of calling it lost", async () => {
    const size = store.size.bind(store);
    store.size = async (ref) => {
      await new Promise((done) => setTimeout(done, 20));
      return size(ref);
    };
    service = new SvarService({ store, questions: QUESTIONS, now: () => now });
    handle = createHandler(service, { origin: ORIGIN });
    liva = new Browser();
    await liva.call("start", { person: person("Liva") });
    const { ref, bytes } = await liva.begin("Et svar, der bliver meldt færdigt to gange");
    await liva.send(ref, bytes);
    const both = await Promise.all([liva.call("finish", { ref }), liva.call("finish", { ref })]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
  });

  it("takes only the three kinds, and no text larger than a text can be", async () => {
    const round = (await liva.round()).id;
    const begin = (about: object) => liva.call("begin", { round, about: { kind: "video", bytes: 5000, seconds: 20, ...about } });
    for (const kind of ["image", "toString", "", null, "video/mp4"]) expect(await begin({ kind }), String(kind)).toMatchObject({ status: 400 });
    expect(await begin({})).toMatchObject({ status: 200 });
    expect(await begin({ kind: "text", bytes: 1024 * 1024 })).toMatchObject({ status: 413 });
  });

  it("refuses more than was announced, more than 80 MB and anything that is not locked", async () => {
    const { ref, bytes } = await liva.begin("Præcis så langt og ikke længere");
    expect((await liva.send(ref, new Uint8Array(bytes.byteLength + 1))).status).toBe(413);
    const round = (await liva.round()).id;
    const about = { kind: "video", bytes: 80 * 1024 * 1024 + LOCK_ROOM + 1, seconds: 20 };
    expect(await liva.call("begin", { round, about })).toMatchObject({ status: 413 });
    expect(await liva.send((await liva.begin(LIVA)).ref, new TextEncoder().encode(LIVA))).toMatchObject({ text: '{"reason":"not-locked"}' });
    const open = await liva.begin("Låst, men nøglen er med");
    await liva.send(open.ref, open.bytes);
    expect(await liva.call("finish", { ref: open.ref, grants: { host: "AGE-SECRET-KEY-PQ-1" } })).toMatchObject({ reason: "not-locked" });
    expect(await liva.call("return-link", { bundle: '{"me":"nøglen"}' })).toMatchObject({ reason: "not-locked" });
    // the answer from before still counts
    expect((await liva.read("mine")).text).toBe(LIVA);
  });

  it("deletes the bytes, for both", async () => {
    await joinAndAnswer();
    await agree();
    await liva.call("remove", { round: (await liva.round()).id });
    expect(store.count).toBe(1);
    expect((await emil.read("theirs")).status).toBe(403);
    expect((await emil.read("mine")).text).toBe(EMIL);
  });
});

describe("finding back", () => {
  it("still works when the first reply was lost on the way", async () => {
    const { returnLink } = await liva.call("return-link");
    // The browser never saw this reply, so it has no cookie
    await new Browser().call("use-return-link", { returnLink });
    expect((await liva.read("mine")).text).toBe(LIVA);
    const phone = new Browser();
    expect((await phone.call("use-return-link", { returnLink })).status).toBe(200);
    expect((await phone.read("mine")).text).toBe(LIVA);
    // Being in is not enough: only the browser knows whether it has the keys
    expect((await liva.call("state")).status).toBe(200);
    expect(await phone.call("state")).toMatchObject({ returning: true });
    await phone.call("arrived");
    // Now it is used
    expect((await liva.call("state")).status).toBe(401);
    expect((await new Browser().call("use-return-link", { returnLink })).status).toBe(404);
  });

  it("does not give up a place in one browser for another without being told to", async () => {
    // Liva tries her own link
    expect(await liva.call("peek", { invitation })).toMatchObject({ place: "host" });
    expect(await liva.call("join", { invitation, person: person("Liva") })).toMatchObject({ status: 409, reason: "own-link" });
    expect(await liva.call("join", { invitation, person: person("Liva"), replace: true })).toMatchObject({ reason: "own-link" });
    expect((await liva.call("state")).seat).toBe("host");

    // Emil talks with Liva and gets a link from Bo
    await joinAndAnswer();
    const bo = new Browser();
    await bo.call("start", { person: person("Bo") });
    await bo.answer("Bos svar er også langt nok her");
    const second = (await bo.call("invite")).invitation;
    expect(await emil.call("join", { invitation: second, person: person("Emil") })).toMatchObject({ status: 409, reason: "would-replace" });
    expect(await emil.call("start", { person: person("Emil") })).toMatchObject({ reason: "would-replace" });
    const { returnLink } = await bo.call("return-link");
    expect(await emil.call("use-return-link", { returnLink })).toMatchObject({ reason: "would-replace" });
    expect((await emil.call("state")).partner).toBe("Liva");
    expect((await emil.call("join", { invitation: second, person: person("Emil"), replace: true })).status).toBe(200);
    expect((await emil.call("state")).partner).toBe("Bo");
  });

  it("works once and signs the other browsers out", async () => {
    const { returnLink } = await liva.call("return-link");
    const phone = new Browser();
    expect((await phone.call("use-return-link", { returnLink })).status).toBe(200);
    expect((await phone.read("mine")).text).toBe(LIVA);
    await phone.call("arrived");
    expect((await liva.call("state")).status).toBe(401);
    expect((await new Browser().call("use-return-link", { returnLink })).status).toBe(404);
    // Pressed again where it was used, and in a browser that sits somewhere else
    expect(await phone.call("use-return-link", { returnLink })).toMatchObject({ reason: "already-in" });
    const bo = new Browser();
    await bo.call("start", { person: person("Bo") });
    expect(await bo.call("use-return-link", { returnLink })).toMatchObject({ reason: "bad-link" });
  });
});

describe("letting somebody in again", () => {
  /** Liva makes a link, and "who" asks with it */
  const ask = async (who: Browser) => {
    const { reopenLink, reason } = await liva.call("reopen-link", { card: note("Livas nye kort") });
    if (reason) return { reason };
    await who.call("ask-reopen", { reopenLink, card: note("Nyt kort") });
    await liva.call("reveal", { card: await nameOf(note("Nyt kort")), nonce: note("Livas tal") });
    return {};
  };
  const letIn = async (card = "Nyt kort") => {
    const { keys = [] } = await liva.call("keys-for-other");
    return liva.call("let-in", { card: await nameOf(note(card)), grants: keys.map((k: object) => ({ ...k, grant: note("ny nøgle") })) });
  };
  const DAY = 86_400_000;
  /** Emil's browser was here just before */
  const WAIT = 3 * DAY;
  let stranger: Browser;
  beforeEach(async () => {
    await joinAndAnswer();
    await agree();
    stranger = new Browser();
  });

  it("takes time, warns the person whose place it is, and is over when they say no", async () => {
    await ask(stranger);
    expect(await letIn()).toMatchObject({ reason: "wait" });
    now += WAIT - 1;
    expect(await letIn()).toMatchObject({ reason: "wait" });
    expect(await emil.call("state")).toMatchObject({ taking: { from: now + 1 }, reopening: null });
    expect(await liva.call("state")).toMatchObject({ reopening: { asker: { ready: false } }, taking: null });
    await emil.call("refuse-reopen", { whose: "mine" });
    now += 1;
    expect((await letIn()).status).toBe(400);
    expect((await stranger.call("state")).status).toBe(401);
    expect(await emil.call("state")).toMatchObject({ seat: "guest", taking: null });
    // Liva is told, and nobody can ask again, however long she waits
    expect(await liva.call("state")).toMatchObject({ refused: true });
    now += 30 * DAY;
    expect(await ask(stranger)).toMatchObject({ reason: "disputed" });
    // It was Emil who said no. He has to open for a new link himself
    await emil.call("allow-again");
    await liva.call("trust-old");
    expect(await ask(stranger)).toMatchObject({ reason: "owner-said-no" });
    expect(await emil.call("state")).toMatchObject({ barred: true });
    await emil.call("allow-again");
    expect(await emil.call("state")).not.toHaveProperty("barred");
    expect(await ask(stranger)).toEqual({});
  });

  it("closes the two to each other while a place is in dispute, and takes nobody's own answer", async () => {
    now += DAY;
    await liva.call("daily");
    const begun = await emil.begin(EMIL, 1);
    await emil.send(begun.ref, begun.bytes);
    await ask(stranger);
    const closed = async () => {
      for (const [who, own] of [[emil, EMIL], [liva, LIVA]] as const) {
        const state = await who.call("state");
        expect(state).toMatchObject({ closed: true, rounds: [{ theirs: null, locked: "disputed", canAnswer: false, mine: { canReplace: false } }, { locked: "disputed" }] });
        expect((await who.read("mine")).text).toBe(own);
        expect((await who.read("theirs")).text).toBe('{"reason":"disputed"}');
        expect(await who.call("key", { round: state.rounds[0].id, whose: "theirs" })).toMatchObject({ reason: "disputed" });
        for (const call of ["daily", "reopen-link"]) expect(await who.call(call, { card: note("kort") }), call).toMatchObject({ reason: "disputed" });
        expect(await who.begin(EMIL, 1)).toMatchObject({ reason: "disputed" });
      }
      // Also what was on its way already
      expect(await emil.call("finish", { ref: begun.ref })).toMatchObject({ reason: "disputed" });
    };
    await closed();
    await emil.call("refuse-reopen", { whose: "mine" });
    await closed();
    now += 30 * DAY;
    // The one who said no cannot open it
    await emil.call("trust-old");
    expect(await emil.call("state")).toMatchObject({ closed: true });
    await liva.call("trust-old");
    for (const who of [liva, emil]) for (const gone of ["refused", "closed"]) expect(await who.call("state")).not.toHaveProperty(gone);
    expect((await emil.read("theirs")).text).toBe(LIVA);
    expect((await liva.read("theirs")).text).toBe(EMIL);
  });

  it("does not let the one in the disputed place say yes to anything", async () => {
    await ask(stranger);
    now += WAIT;
    expect((await emil.call("keys-for-other")).status).toBe(400);
    expect((await emil.call("let-in", { card: await nameOf(note("Nyt kort")), grants: [] })).status).toBe(400);
    expect((await stranger.call("keys-for-other")).status).toBe(403);
    expect((await stranger.call("state")).seat).toBe("asking");
  });

  it("leaves everybody their own answer after a no and a stop, and lets them delete it", async () => {
    await ask(stranger);
    await emil.call("refuse-reopen", { whose: "mine" });
    await liva.call("stop");
    expect((await emil.read("mine")).text).toBe(EMIL);
    expect((await liva.read("mine")).text).toBe(LIVA);
    expect((await emil.read("theirs")).text).toBe('{"reason":"stopped"}');
    expect((await emil.call("remove", { round: (await emil.round()).id })).status).toBe(200);
    expect(store.count).toBe(1);
  });

  it("does not let anybody ask again and again", async () => {
    await ask(stranger);
    const { taking } = await emil.call("state");
    now += 60_000;
    expect(await ask(new Browser())).toMatchObject({ reason: "disputed" });
    expect((await emil.call("state")).taking).toEqual(taking);
    // Called off and made again: not before a week after
    await liva.call("refuse-reopen", { whose: "theirs" });
    expect((await emil.read("theirs")).text).toBe(LIVA);
    expect(await ask(new Browser())).toMatchObject({ reason: "asked-lately" });
    now += 7 * DAY - 60_001;
    expect(await ask(new Browser())).toMatchObject({ reason: "asked-lately" });
    now += 1;
    expect(await ask(new Browser())).toEqual({});
  });

  it("does not take a yes without the key to every answer", async () => {
    await ask(stranger);
    now += WAIT;
    const { keys } = await liva.call("keys-for-other");
    expect(keys.map((k: { from: string }) => k.from).sort()).toEqual(["guest", "host"]);
    for (const k of keys) expect(await liva.call("let-in", { card: await nameOf(note("Nyt kort")), grants: [{ ...k, grant: note("ny nøgle") }] })).toMatchObject({ reason: "answer-changed" });
    expect(await letIn()).toMatchObject({ status: 200 });
  });

  it("waits longer when a browser in that place was in use within a week, and one day when it was not", async () => {
    const from = async () => (await stranger.call("state")).taking.from - now;
    await ask(stranger);
    expect(await from()).toBe(WAIT);
    now += DAY;
    expect(await letIn()).toMatchObject({ reason: "wait" });
    await liva.call("refuse-reopen", { whose: "theirs" });
    // Not a word from Emil's browser for a week
    now += 6 * DAY;
    await ask(stranger);
    expect(await from()).toBe(DAY);
    await liva.call("refuse-reopen", { whose: "theirs" });
    now += 7 * DAY;
    // He has his login and lost his keys, and asks from that very browser
    await emil.call("state");
    await ask(emil);
    expect(await emil.call("state")).toMatchObject({ seat: "asking", taking: { from: now + DAY } });
  });

  it("does not run out without an answer, for then a stolen phone would open again", async () => {
    await ask(stranger);
    now += 40 * DAY;
    expect((await stranger.call("state")).seat).toBe("asking");
    expect((await emil.read("theirs")).text).toBe('{"reason":"disputed"}');
    expect(await letIn()).toMatchObject({ status: 200 });
  });

  it("is about the card that was compared, and needs the code", async () => {
    const { reopenLink } = await liva.call("reopen-link", { card: note("Livas nye kort") });
    await stranger.call("ask-reopen", { reopenLink, card: note("Nyt kort") });
    now += WAIT;
    expect(await letIn()).toMatchObject({ reason: "compare-first" });
    expect(await letIn("Et andet kort")).toMatchObject({ reason: "someone-else" });
  });

  it("leaves the old browser its own answer, and able to delete and stop, and nothing else, also after a return link", async () => {
    await ask(stranger);
    now += WAIT;
    expect(await letIn()).toMatchObject({ status: 200 });
    expect((await stranger.read("theirs")).text).toBe(LIVA);
    const { returnLink } = await stranger.call("return-link");
    const second = new Browser();
    await second.call("use-return-link", { returnLink });
    await second.call("arrived");
    expect(await emil.call("state")).toMatchObject({ replaced: true, rounds: [{ theirs: null, canAnswer: false }], card: null });
    expect((await emil.read("mine")).text).toBe(EMIL);
    const round = (await liva.round()).id;
    for (const call of ["key", "begin", "return-link", "reopen-link", "refuse-reopen", "trust-old", "keys-for-other", "allow-again"]) expect(await emil.call(call, { round, whose: "theirs" }), call).toMatchObject({ reason: "replaced" });
    expect((await emil.raw("answer", JSON.stringify({ round, whose: "theirs" }))).text).toBe('{"reason":"replaced"}');
    expect((await emil.call("leave")).status).toBe(200);
    expect(store.count).toBe(1);
    expect((await second.read("theirs")).text).toBe('{"reason":"stopped"}');
    expect((await liva.read("mine")).text).toBe(LIVA);
  });
});

describe("what is over is deleted, not hidden", () => {
  it("throws a guest's answer and access away after seven days without a yes", async () => {
    await joinAndAnswer();
    const round = (await liva.round()).id;
    now += 7 * 86_400_000 - 1;
    expect((await emil.read("mine")).status).toBe(200);
    now += 1;
    expect(await liva.call("confirm", { round })).toMatchObject({ status: 403 });
    expect(store.count).toBe(1);
    expect((await emil.call("state")).status).toBe(401);
    expect(await liva.call("state")).toMatchObject({ partner: null });
  });

  it("lets both keep their own answer when one of them stops before the yes", async () => {
    await joinAndAnswer();
    await emil.call("stop");
    now += 8 * 86_400_000;
    await service.sweep();
    expect((await emil.read("mine")).text).toBe(EMIL);
    expect((await liva.read("mine")).text).toBe(LIVA);
    expect((await liva.read("theirs")).status).toBe(403);
  });

  it("deletes everything about a round after ninety days, on its own", async () => {
    await joinAndAnswer();
    await agree();
    now += 90 * 86_400_000 - 1;
    await service.sweep();
    expect(store.count).toBe(2);
    now += 1;
    await service.sweep();
    expect(store.count).toBe(0);
    expect(service.size).toEqual({ connections: 0, sessions: 0, uploads: 0 });
    expect((await liva.call("state")).status).toBe(401);
  });

  it("keeps a newer round when an old one runs out", async () => {
    await joinAndAnswer();
    await agree();
    now += 86_400_000;
    await liva.call("daily");
    await liva.answer(LIVA, 1);
    now += 89 * 86_400_000;
    expect((await liva.call("state")).rounds).toHaveLength(1);
    expect(store.count).toBe(1);
    expect((await liva.read("mine")).text).toBe(LIVA);
  });

  it("clears an upload nobody finished", async () => {
    const { ref, bytes } = await liva.begin("Et svar, der aldrig bliver sendt færdigt");
    await liva.send(ref, bytes.slice(0, 30));
    expect(store.count).toBe(2);
    now += TIMES.sendGrace;
    await service.sweep();
    expect(store.count).toBe(1);
    expect((await liva.read("mine")).text).toBe(LIVA);
  });
});

/** Looks for a value as it is, and in the ways an address or a log would rewrite it */
const leaks = (haystack: string[], secrets: string[]) => {
  const text = haystack.join("\n");
  return secrets.filter((s) => [s, encodeURIComponent(s), encodeURI(s), Buffer.from(s).toString("base64").replace(/=+$/, "")].some((form) => text.includes(form)));
};

describe("nothing private in addresses or logs", () => {
  it("holds for the whole way through, errors included", async () => {
    await emil.call("peek", { invitation });
    await emil.call("question", { invitation });
    await joinAndAnswer();
    await agree();
    await emil.read("theirs");
    const { returnLink } = await emil.call("return-link");
    await new Browser().call("use-return-link", { returnLink });
    await liva.raw("start", "{ødelagt");
    // somebody pastes the link into the wrong place
    await handle(new Request(`${ORIGIN}${API}${invitation}?x=${returnLink}`, { method: "POST" }));

    const secrets = [invitation, returnLink, "sv_", liva.cookie.split("=")[1], LIVA, EMIL, "Liva", "Emil", QUESTIONS[0].text];
    expect(log.length).toBeGreaterThan(15);
    expect(leaks(log, secrets)).toEqual([]);
    expect(leaks(addresses, secrets)).toEqual([]);
    // the check itself has to be able to fail
    expect(leaks([...log, `/i?x=${encodeURIComponent(LIVA)}`], secrets)).toContain(LIVA);
    expect(leaks([`GET /${invitation}`], secrets)).toEqual([invitation, "sv_"]);
  });

  it("answers with no-store and no referrer, also when it refuses", async () => {
    for (const response of [await liva.read("mine"), await liva.read("theirs")]) {
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    }
  });

  it("gives the page no way to read its own login", async () => {
    const response = await new Browser().raw("start", JSON.stringify({ person: person("Liva") }));
    expect(response.headers.get("set-cookie")).toMatch(/^__Host-svar=sv_s_.*HttpOnly; SameSite=Strict;.*Secure$/);
    expect(response.text).toBe("{}");
  });
});
