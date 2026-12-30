// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { TIMES } from "@/svar/core/limits";
import { API, createHandler } from "@/svar/server/handler";
import { SvarService } from "@/svar/server/service";
import { demoLock, MemoryStore } from "@/svar/vault";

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
  async call(name: string, body: object = {}): Promise<any> {
    const { status, text } = await this.raw(name, JSON.stringify(body));
    return { status, ...JSON.parse(text) };
  }

  async round(n = 0) {
    return (await this.call("state")).rounds[n];
  }

  async begin(text: string, n = 0) {
    const bytes = new TextEncoder().encode(text);
    const about = { kind: "text", mime: "text/plain", bytes: bytes.byteLength, seconds: 0, scheme: "demo-unlocked" };
    return { bytes, ...(await this.call("begin", { round: (await this.round(n)).id, about })) };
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
    return this.raw("answer", JSON.stringify({ round: (await this.round(n)).id, whose }));
  }
}

const person = (name: string) => ({ name, age: "18+" });
let liva: Browser;
let emil: Browser;
let invitation: string;

beforeEach(async () => {
  now = Date.parse("2026-12-30T18:00:00Z");
  log = [];
  addresses = [];
  store = new MemoryStore();
  service = new SvarService({ store, lock: demoLock, demo: true, questions: QUESTIONS, now: () => now });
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
  it("refuses the host's answer at every step until both have answered and the host has said yes", async () => {
    await emil.call("join", { invitation, person: person("Emil") });
    expect(await emil.read("theirs")).toMatchObject({ status: 403, text: '{"reason":"answer-first"}' });

    const { ref, bytes } = await emil.begin(EMIL);
    await emil.send(ref, bytes.slice(0, 10));
    expect(await emil.call("finish", { ref })).toMatchObject({ reason: "not-ready" });
    expect((await emil.read("theirs")).status).toBe(403);

    await emil.send(ref, bytes.slice(10), 10);
    await emil.call("finish", { ref });
    expect(await emil.read("theirs")).toMatchObject({ text: '{"reason":"not-confirmed"}' });
    expect(await liva.read("theirs")).toMatchObject({ text: '{"reason":"not-confirmed"}' });
    expect(await emil.call("confirm", { round: (await emil.round()).id })).toMatchObject({ status: 403, reason: "not-host" });

    // Nothing the guest was sent so far contains the answer
    expect(emil.seen.join()).not.toContain(LIVA);
    expect(liva.seen.join()).not.toContain(EMIL);

    await liva.call("confirm", { round: (await liva.round()).id });
    expect((await emil.read("theirs")).text).toBe(LIVA);
    expect((await liva.read("theirs")).text).toBe(EMIL);
  });

  it("keeps a second question locked too, for two who know each other", async () => {
    await joinAndAnswer();
    await liva.call("confirm", { round: (await liva.round()).id });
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

  it("will not run unlocked outside the demo", () => {
    expect(() => new SvarService({ store, lock: demoLock, demo: false, questions: QUESTIONS })).toThrow();
  });
});

describe("the link", () => {
  it("shows a name first, then the question, and is not used up by looking", async () => {
    expect(await emil.call("peek", { invitation })).toEqual({ status: 200, host: "Liva", expired: false });
    expect(await emil.call("question", { invitation })).toMatchObject({ text: QUESTIONS[0].text });
    expect(await emil.call("peek", { invitation })).toMatchObject({ status: 200 });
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

  it("goes with the stranger when the host says no", async () => {
    await joinAndAnswer();
    const state = await liva.call("state");
    expect(state).toMatchObject({ partner: "Emil" });
    expect(state.words).toMatch(/^\S+ \S+$/);
    await liva.call("reject", { round: state.rounds[0].id });
    expect(store.count).toBe(1);
    expect((await emil.call("state")).status).toBe(401);
    expect((await liva.call("invite")).status).toBe(200);
  });
});

describe("sending", () => {
  it("goes on where it stopped, and a piece sent twice is stored once", async () => {
    const { ref, bytes } = await liva.begin("Første del af svaret og så resten af svaret");
    await liva.send(ref, bytes.slice(0, 12));
    expect(JSON.parse((await liva.send(ref, bytes.slice(0, 12))).text)).toEqual({ size: 12 });
    expect(await liva.send(ref, bytes.slice(20), 20)).toMatchObject({ status: 409, text: '{"reason":"wrong-offset","size":12}' });
    await liva.send(ref, bytes.slice(12), 12);
    expect((await liva.call("finish", { ref })).status).toBe(200);
    // the reply was lost
    expect((await liva.call("finish", { ref })).status).toBe(200);
    expect((await liva.read("mine")).text).toBe("Første del af svaret og så resten af svaret");
    expect(store.count).toBe(1);
  });

  it("refuses more than was announced, more than 80 MB and a text over the limit", async () => {
    const { ref, bytes } = await liva.begin("Præcis så langt og ikke længere");
    expect((await liva.send(ref, new Uint8Array(bytes.byteLength + 1))).status).toBe(413);
    const round = (await liva.round()).id;
    const about = { kind: "video", mime: "video/mp4", bytes: 80 * 1024 * 1024 + 1, seconds: 20, scheme: "demo-unlocked" };
    expect(await liva.call("begin", { round, about })).toMatchObject({ status: 413 });
    expect(await liva.answer("x".repeat(2001))).toMatchObject({ reason: "too-long" });
    // the answer from before still counts
    expect((await liva.read("mine")).text).toBe(LIVA);
  });

  it("deletes the bytes, for both", async () => {
    await joinAndAnswer();
    await liva.call("confirm", { round: (await liva.round()).id });
    await liva.call("remove", { round: (await liva.round()).id });
    expect(store.count).toBe(1);
    expect((await emil.read("theirs")).status).toBe(403);
    expect((await emil.read("mine")).text).toBe(EMIL);
  });
});

describe("finding back", () => {
  it("works once and signs the other browsers out", async () => {
    const { returnLink } = await liva.call("return-link");
    const phone = new Browser();
    expect((await phone.call("use-return-link", { returnLink })).status).toBe(200);
    expect((await phone.read("mine")).text).toBe(LIVA);
    expect((await liva.call("state")).status).toBe(401);
    expect((await new Browser().call("use-return-link", { returnLink })).status).toBe(404);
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
    await liva.call("confirm", { round: (await liva.round()).id });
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
