// @vitest-environment node
import { AsyncLocalStorage } from "node:async_hooks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newKey, openAnswer, openNote, publicKey, sealAnswer, sealNote } from "@/svar/client/age";
import { api, sendAnswer } from "@/svar/client/api";
import { readKeys } from "@/svar/client/keyring";
import { commitment, compareCode, newSigner, signature } from "@/svar/client/proof";
import * as talk from "@/svar/client/talk";
import { createHandler } from "@/svar/server/handler";
import { SvarService, type StateView } from "@/svar/server/service";
import { AGE_HEADER, MemoryStore } from "@/svar/vault";

const ORIGIN = "https://svar.example.test";
const LIVA = "Livas hemmelige svar om naboens trompet";
const EMIL = "Emils svar handler om en gammel elevator";
const NEXT = "Livas andet svar er om en rusten cykel";

let now: number;
let store: MemoryStore;
/** Everything the server was sent, as text and as bytes */
let received: string[];
/** Lets a test play a server that changes things on the way back */
let meddle: (call: string, response: Response) => Promise<Response> | Response;
let page: Device;

/** A browser with its own cookie and storage. "at" is the page that is in use */
class Device {
  cookie = "";
  shelf = new Map<string, string>();
  async at<T>(work: () => Promise<T>): Promise<T> {
    turnTo(this);
    localStorage.clear();
    for (const [key, value] of this.shelf) localStorage.setItem(key, value);
    try {
      return await work();
    } finally {
      const saved = localStorage.getItem("svar-noegler");
      if (saved) this.shelf.set("svar-noegler", saved);
    }
  }
  state = () => this.at(() => api.state());
  read = (whose: "mine" | "theirs", n = 0) => this.at(async () => {
    const state = await api.state();
    return (await talk.read(state, state.rounds[n].id, whose)).text();
  });
  answer = (text: string, n = 0, invitation?: string) => this.at(async () => {
    const state = await api.state();
    const blob = new Blob([text], { type: "text/plain" });
    await talk.send(state, state.rounds[n].id, { kind: "text", mime: "text/plain", seconds: 0, blob }, { onProgress: () => {}, invitation });
  });
  /** The numbers on this person's screen */
  code = () => this.at(async () => talk.compare(await api.state()));
  confirm = (shown?: string) => this.at(async () => {
    const state = await api.state();
    await talk.confirm(state, state.rounds[0].id, shown ?? (await talk.compare(state))!);
  });
  letIn = () => this.at(async () => {
    const state = await api.state();
    await talk.letIn(state, (await talk.compare(state))!);
  });
}

const turnTo = (device: Device) => (page = device);

let liva: Device;
let emil: Device;
let link: string;

beforeEach(async () => {
  now = Date.parse("2026-12-30T18:00:00Z");
  received = [];
  meddle = (_call, response) => response;
  store = new MemoryStore();
  const service = new SvarService({ store, questions: [{ id: "q1", text: "Hvad hører du nu?" }, { id: "q2", text: "Hvad ser du nu?" }, { id: "q3", text: "Hvad smager du nu?" }], now: () => now });
  const handle = createHandler(service, { origin: ORIGIN });
  vi.stubGlobal("fetch", async (path: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    headers.set("origin", ORIGIN);
    headers.set("cookie", page.cookie);
    received.push(typeof init.body === "string" ? init.body : Buffer.from(init.body as Uint8Array).toString("latin1"));
    const from = page;
    const response = await handle(new Request(ORIGIN + path, { method: init.method, body: init.body, headers }));
    from.cookie = response.headers.get("set-cookie")?.split(";")[0] ?? from.cookie;
    return meddle(path.split("/").pop()!, response);
  });
  liva = new Device();
  emil = new Device();
  await liva.at(() => api.start({ name: "Liva", age: "18+" }));
  await liva.answer(LIVA);
  link = await liva.at(async () => talk.invite(await api.state()));
});
afterEach(() => void vi.unstubAllGlobals());

const answered = async () => {
  await emil.at(() => talk.join(link, { name: "Emil", age: "18+" }, false));
  await emil.answer(EMIL, 0, link);
};
const together = async () => {
  await answered();
  // Liva's browser shows its part first, and then Emil's can work the numbers out
  expect(await liva.code()).toMatch(/^\d{4} \d{4} \d{4}$/);
  expect(await emil.code()).toBe(await liva.code());
  await liva.confirm();
  await emil.confirm();
};
const DAY = 86_400_000;
/** Before somebody is let in, when the old browser was just in use */
const WAIT = 3 * DAY;
/** How many times the server was given the number that only one card may have */
const shownNonces = () => received.filter((body) => body.startsWith("{") && "nonce" in JSON.parse(body)).length;
/** Somebody else with the link, as a server on their side would pass them on */
const strangersCard = async () => sealNote({ seat: "guest", publicKey: await publicKey(await newKey()), signs: (await newSigner()).signs, nonce: "n" }, { code: link.slice(48) });
const nextDay = async () => {
  now += 86_400_000;
  await liva.at(() => api.daily());
};
const keysOf = (device: Device) => device.at(async () => readKeys((await api.state()).talk)!);

describe("the two can open the answers, and the server cannot", () => {
  it("opens for both when both have answered and said yes, also the day after", async () => {
    await together();
    expect(await liva.read("theirs")).toBe(EMIL);
    expect(await emil.read("theirs")).toBe(LIVA);
    expect(await liva.read("mine")).toBe(LIVA);
    expect(await emil.read("mine")).toBe(EMIL);
    await nextDay();
    await liva.answer(NEXT, 1);
    await expect(emil.read("theirs", 1)).rejects.toMatchObject({ reason: "answer-first" });
    await emil.answer(EMIL, 1);
    expect(await emil.read("theirs", 1)).toBe(NEXT);
  });

  it("gives the server locked things only: no answer, no key, no code from a link", async () => {
    await together();
    const back = await liva.at(() => talk.makeReturnLink());
    const again = await emil.at(async () => talk.makeReopenLink(await api.state()));
    const keys = [await keysOf(liva), await keysOf(emil)];
    const all = received.join("\n");
    const secrets = [LIVA, EMIL, link.slice(48), back.slice(48), again.slice(48), "AGE-SECRET-KEY", ...keys.map((k) => k.me)];
    // The public keys too: the server could lock an answer of its own with one
    secrets.push("age1pq1", ...keys.flatMap((k) => [k.signs, k.sign, k.partner!.publicKey, k.partner!.code]));
    expect(secrets.filter((s) => s.length < 7 || all.includes(s))).toEqual([]);
    // The check can fail: names are something the server does see
    expect(all).toContain("Emil");
    expect(all).toContain(link.slice(0, 48));
    const files = [...(store as unknown as { files: Map<string, Uint8Array[]> }).files.values()];
    expect(files).toHaveLength(2);
    for (const [first] of files) expect(new TextDecoder().decode(first)).toMatch(new RegExp(`^${AGE_HEADER}`));
  });

  it("gives the key to an answer to nobody else before its owner has compared the numbers, not even to the server", async () => {
    await answered();
    const given = () => received.filter((body) => body.includes('"grants"')).map((body) => Object.keys(JSON.parse(body).grants));
    expect(given()).toEqual([["host"], ["guest"]]);
    await liva.code();
    await liva.confirm();
    await emil.code();
    await emil.answer(NEXT);
    expect(given().at(-1)).toEqual(["guest"]);
    await emil.confirm();
    expect(await liva.read("theirs")).toBe(NEXT);
  });

  it("does not take a public key from anybody who does not have the link", async () => {
    await answered();
    // The server puts a card of its own in between
    const card = { seat: "guest", publicKey: await publicKey(await newKey()), signs: (await newSigner()).signs, nonce: "n" };
    const forged = await sealNote(card, { code: "gættet" });
    const own = (await liva.at(() => api.peek(link.slice(0, 48)))).card;
    // or sends the host's own card back
    for (const instead of [forged, own]) {
      meddle = async (call, response) => (call === "state" ? Response.json({ ...(await response.json()), card: instead }) : response);
      await expect(liva.code()).rejects.toMatchObject({ reason: "wrong-key" });
    }
    meddle = (_call, response) => response;
    expect((await liva.state()).rounds[0].waitingForYes).toBe(true);
  });

  it("gives up nothing when the link has lost its last letters", async () => {
    await expect(emil.at(() => talk.join(link.slice(0, -1), { name: "Emil", age: "18+" }, false))).rejects.toMatchObject({ reason: "bad-link" });
    const other = link.slice(0, 48) + "A".repeat(43);
    await expect(emil.at(() => talk.join(other, { name: "Emil", age: "18+" }, false))).rejects.toMatchObject({ reason: "wrong-key" });
    expect(emil.cookie).toBe("");
  });
});

describe("the numbers the two read aloud", () => {
  const person = (name: string) => ({ name, age: "18+" as const });
  /** Somebody who has the link, and a conversation of their own to show Emil */
  let mallory: Device;
  beforeEach(() => void (mallory = new Device()));

  it("are made of both people's keys and nonces, the conversation and nothing the server chose", async () => {
    const hand = async (seat: "host" | "guest") => ({ seat, publicKey: await publicKey(await newKey()), signs: (await newSigner()).signs, nonce: "n" });
    const [a, b, c] = [await hand("host"), await hand("guest"), await hand("guest")];
    const code = await compareCode("t", a, b);
    expect(code).toBe(await compareCode("t", { ...a }, { ...b }));
    for (const n of code.split(" ").map(Number)) expect(n >= 1000 && n <= 9191).toBe(true);
    const others = [await compareCode("u", a, b), await compareCode("t", a, c), await compareCode("t", { ...a, nonce: "m" }, b), await compareCode("t", a, { ...b, nonce: "m" }), await compareCode("t", { ...a, signs: c.signs }, b), await compareCode("t", { ...a, publicKey: c.publicKey }, b)];
    expect(new Set([code, ...others]).size).toBe(7);
    const bound = await commitment("t", a, "n");
    expect(new Set([bound, await commitment("t", a, "m"), await commitment("u", a, "n"), await commitment("t", { ...a, publicKey: b.publicKey }, "n"), await commitment("t", { ...a, signs: b.signs }, "n")]).size).toBe(5);
  });

  it("are not the same when somebody changed the link on its way, and then neither answer can be opened", async () => {
    // Mallory opens Liva's link as "Emil" and gives Emil a link of her own from "Liva"
    await mallory.at(() => talk.join(link, person("Emil"), false));
    await mallory.answer("Et opdigtet svar fra Mallory", 0, link);
    const evil = new Device();
    await evil.at(() => api.start(person("Liva")));
    await evil.answer("Et opdigtet svar som Liva");
    const swapped = await evil.at(async () => talk.invite(await api.state()));
    await emil.at(() => talk.join(swapped, person("Emil"), false));
    await emil.answer(EMIL, 0, swapped);

    const [livas, theirs] = [await liva.code(), await mallory.code()];
    const [evils, emils] = [await evil.code(), await emil.code()];
    expect(livas).toBe(theirs);
    expect(evils).toBe(emils);
    expect(livas).not.toBe(emils);
    // Mallory says yes in both, and still has no key: Liva and Emil have not said it
    await mallory.confirm();
    await evil.confirm();
    await expect(mallory.read("theirs")).rejects.toMatchObject({ reason: "not-confirmed" });
    await expect(evil.read("theirs")).rejects.toMatchObject({ reason: "not-confirmed" });
    const files = received.join("\n");
    expect(files).not.toContain(EMIL);
  });

  it("are shown to one person for each link, so trying again and again does not help", async () => {
    await mallory.at(() => talk.join(link, person("Emil"), false));
    await mallory.answer("Et opdigtet svar fra Mallory", 0, link);
    const first = await liva.code();
    expect(await mallory.code()).toBe(first);
    // Not the numbers she hoped for: away with the answer, and in again with new keys
    await mallory.at(async () => api.remove((await api.state()).rounds[0].id));
    const again = new Device();
    await again.at(() => talk.join(link, person("Emil"), false));
    await again.answer("Et opdigtet svar fra Mallory", 0, link);
    const before = received.length;
    await expect(liva.code()).rejects.toMatchObject({ reason: "someone-else" });
    await expect(liva.confirm(first!)).rejects.toMatchObject({ reason: "someone-else" });
    expect(received).toHaveLength(before + 2);
    expect(await again.code()).toBeNull();
    // Liva says no and makes a new link, with a new nonce
    await liva.at(async () => {
      const state = await api.state();
      await talk.reject(state, state.rounds[0].id);
      link = await talk.invite(await api.state());
    });
    await together();
    expect(await liva.read("theirs")).toBe(EMIL);
    expect(await liva.code()).not.toBe(first);
  });

  it("stay the same for a guest who only takes the answer back and sends another", async () => {
    await answered();
    const code = await liva.code();
    await liva.confirm();
    await emil.at(async () => api.remove((await api.state()).rounds[0].id));
    await emil.answer(NEXT, 0, link);
    expect(await liva.code()).toBe(code);
    expect(await emil.code()).toBe(code);
    await liva.confirm();
    await emil.confirm();
    expect(await liva.read("theirs")).toBe(NEXT);
    expect(await emil.read("theirs")).toBe(LIVA);
  });

  it("are not worked out when the nonce is another than the one that was promised", async () => {
    await answered();
    await liva.code();
    const other = await sealNote({ nonce: "et tal, der passer bedre" }, { code: link.slice(48) });
    meddle = async (call, response) => (call === "state" ? Response.json({ ...(await response.json()), opening: other }) : response);
    await expect(emil.code()).rejects.toMatchObject({ reason: "wrong-key" });
  });

  it("count for the person whose numbers were on the screen, also when the server says somebody else is there", async () => {
    await answered();
    const shown = (await liva.code())!;
    await expect(liva.confirm("1234 5678 9012")).rejects.toMatchObject({ reason: "someone-else" });
    const card = { seat: "guest", publicKey: await publicKey(await newKey()), signs: (await newSigner()).signs, nonce: "n" };
    const theirs = await sealNote(card, { code: link.slice(48) });
    meddle = async (call, response) => (call === "state" ? Response.json({ ...(await response.json()), card: theirs }) : response);
    await expect(liva.confirm(shown)).rejects.toMatchObject({ reason: "someone-else" });
    meddle = (_call, response) => response;
    await emil.code();
    await liva.confirm(shown);
    await emil.confirm();
    // The code in the link is gone, and nobody can be put in Emil's place with it
    expect((await keysOf(liva)).link).toBeUndefined();
    meddle = async (call, response) => {
      if (call !== "state") return response;
      const state = await response.json();
      return Response.json({ ...state, card: theirs, rounds: [{ ...state.rounds[0], waitingForYes: true }] });
    };
    await expect(liva.code()).rejects.toMatchObject({ reason: "someone-else" });
    await expect(liva.confirm(shown)).rejects.toMatchObject({ reason: "someone-else" });
  });

  it("need a new link when the maker comes back in another browser, because an old copy of the keys could be used twice", async () => {
    const back = await liva.at(() => talk.makeReturnLink());
    const old = await liva.at(() => api.peekReturn(back.slice(0, 48)));
    await answered();
    await liva.code();
    meddle = (call, response) => (call === "use-return-link" ? new Response(JSON.stringify(old), { headers: response.headers }) : response);
    const phone = new Device();
    await phone.at(() => talk.comeBack(back, false));
    await expect(phone.code()).rejects.toMatchObject({ reason: "compare-lost" });
  });

  it("are not needed twice when the reply to a yes is lost", async () => {
    await answered();
    await liva.code();
    await emil.code();
    for (const who of [liva, emil]) {
      meddle = (call, response) => {
        if (call === "confirm") throw new Error("the net went away");
        return response;
      };
      await expect(who.confirm()).rejects.toMatchObject({ reason: "offline" });
      meddle = (_call, response) => response;
      await who.at(async () => expect(talk.hasKeys(await api.state())).toBe(true));
    }
    expect(await liva.read("theirs")).toBe(EMIL);
    expect(await emil.read("theirs")).toBe(LIVA);
    await nextDay();
    await liva.answer(NEXT, 1);
    await emil.answer(EMIL, 1);
    expect(await emil.read("theirs", 1)).toBe(NEXT);
  });

  it("leave no key behind when the yes never reached the server and became a no", async () => {
    await answered();
    const state = await liva.state();
    const shown = (await liva.code())!;
    // The request is lost, not the reply
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", async (path: string, init: RequestInit) => {
      if (path.endsWith("confirm")) throw new TypeError("Failed to fetch");
      return real(path, init);
    });
    await expect(liva.confirm(shown)).rejects.toMatchObject({ reason: "offline" });
    vi.stubGlobal("fetch", real);
    expect((await keysOf(liva)).partner).toBeUndefined();
    await liva.at(() => talk.reject(state, state.rounds[0].id));
    expect(await keysOf(liva)).not.toMatchObject({ link: expect.anything() });
    link = await liva.at(async () => talk.invite(await api.state()));
    await together();
    expect(await emil.read("theirs")).toBe(LIVA);
  });

  it("run out: nobody can be asked for a new link for ever", async () => {
    await liva.at(async () => {
      for (let n = 1; n < 20; n++) await talk.invite(await api.state());
      await expect(talk.invite(await api.state())).rejects.toMatchObject({ reason: "too-many-links" });
    });
  });

  it("go with the answer they were said about, not with one that came in the meantime", async () => {
    await answered();
    await liva.code();
    const key = await liva.at(async () => api.key((await api.state()).rounds[0].id, "mine"));
    await liva.answer(NEXT);
    meddle = (call, response) => (call === "key" ? Response.json(key) : response);
    await expect(liva.confirm()).rejects.toMatchObject({ reason: "answer-changed" });
  });
});

describe("the number that decides it is shown to one card only", () => {
  it("keeps the card before the number leaves the browser", async () => {
    await answered();
    const real = globalThis.fetch;
    const kept: [string, string][] = [];
    vi.stubGlobal("fetch", async (path: string, init: RequestInit) => {
      if (path.endsWith("reveal")) kept.push([JSON.parse(localStorage.getItem("svar-noegler")!).link.met?.card, JSON.parse(init.body as string).card]);
      return real(path, init);
    });
    await liva.code();
    expect(kept).toHaveLength(1);
    expect(kept[0][0]).toBe(kept[0][1]);
  });

  it("does not show it to a second card when the net went away in between", async () => {
    await answered();
    meddle = (call, response) => {
      if (call === "reveal") throw new Error("the net went away");
      return response;
    };
    await expect(liva.code()).rejects.toMatchObject({ reason: "offline" });
    expect(shownNonces()).toBe(1);
    const theirs = await strangersCard();
    meddle = async (call, response) => (call === "state" ? Response.json({ ...(await response.json()), card: theirs, opening: null }) : response);
    await expect(liva.code()).rejects.toMatchObject({ reason: "someone-else" });
    expect(shownNonces()).toBe(1);
    meddle = (_call, response) => response;
    expect(await liva.code()).toBe(await emil.code());
  });

  it("does not show it to one card in each of two tabs", async () => {
    await answered();
    const state = await liva.state();
    const other = { ...state, card: await strangersCard() };
    const tab = new AsyncLocalStorage<Map<string, string>>();
    const { getItem, setItem } = localStorage;
    const before = [vi.mocked(getItem).getMockImplementation()!, vi.mocked(setItem).getMockImplementation()!] as const;
    // A tab sees what another tab has stored a moment later, and for certain when it has waited for it
    vi.mocked(getItem).mockImplementation((key) => tab.getStore()!.get(key) ?? null);
    vi.mocked(setItem).mockImplementation((key, value) => void [tab.getStore()!, liva.shelf].forEach((shelf) => shelf.set(key, value)));
    let last = Promise.resolve();
    const request = async (_name: string, work: () => unknown) => {
      const mine = last;
      let done = () => {};
      last = new Promise((resolve) => (done = resolve));
      await mine;
      for (const [key, value] of liva.shelf) tab.getStore()!.set(key, value);
      try {
        return await work();
      } finally {
        done();
      }
    };
    vi.stubGlobal("navigator", { locks: { request } });
    try {
      turnTo(liva);
      const results = await Promise.allSettled([state, other].map((seen) => tab.run(new Map(liva.shelf), () => talk.compare(seen))));
      expect(shownNonces()).toBe(1);
      expect(results.find((r) => r.status === "rejected")).toMatchObject({ reason: { reason: "someone-else" } });
    } finally {
      vi.mocked(getItem).mockImplementation(before[0]);
      vi.mocked(setItem).mockImplementation(before[1]);
    }
  });

  it("does not forget the card while a return link is being made", async () => {
    await answered();
    const state = await liva.state();
    meddle = async (call, response) => {
      if (call === "return-link") await talk.compare(state);
      return response;
    };
    await liva.at(() => talk.makeReturnLink());
    meddle = (_call, response) => response;
    expect((await keysOf(liva)).link?.met).toBeTruthy();
    const theirs = await strangersCard();
    await expect(liva.at(() => talk.compare({ ...state, card: theirs }))).rejects.toMatchObject({ reason: "someone-else" });
    expect(shownNonces()).toBe(1);
  });
});

describe("who an answer is from, and what it says about itself", () => {
  it("does not take an answer from somebody who knows the public key and has the server's help", async () => {
    await together();
    const state = await liva.state();
    const { me } = await keysOf(liva);
    const signer = await newSigner();
    const grant = { talk: state.talk, round: state.rounds[0].id, question: state.rounds[0].question.text, from: "guest", kind: "text", size: 5, key: await newKey() };
    const text = JSON.stringify(grant);
    const forged = await sealNote({ text, by: await signature(text, signer.sign) }, { publicKey: await publicKey(me) });
    meddle = (call, response) => (call === "key" ? Response.json({ grant: forged, answer: "a" }) : response);
    await expect(liva.read("theirs")).rejects.toMatchObject({ reason: "wrong-key" });
    // The same with Emil's own word on it is taken, so it was the signature that stopped it
    const by = await signature(text, (await keysOf(emil)).sign);
    const right = await sealNote({ text, by }, { publicKey: await publicKey(me) });
    meddle = (call, response) => (call === "key" ? Response.json({ grant: right, answer: "a" }) : response);
    await expect(liva.read("theirs")).rejects.toMatchObject({ reason: "changed" });
  });

  it("does not open as the answer to another question", async () => {
    await together();
    meddle = async (call, response) => {
      if (call !== "state") return response;
      const state = await response.json();
      return Response.json({ ...state, rounds: state.rounds.map((r: object) => ({ ...r, question: { id: "q1", text: "Hvem holder du mest af?" } })) });
    };
    await expect(emil.read("theirs")).rejects.toMatchObject({ reason: "wrong-key" });
  });

  it("does not tell the server how long a text is, and gives it back as it was", async () => {
    const sizes = [];
    for (const text of ["Et kort svar, tyve tegn", "Et langt svar. ".repeat(130)]) {
      await liva.answer(text);
      sizes.push(JSON.parse(received.findLast((body) => body.includes('"about"'))!).about.bytes);
      expect(await liva.read("mine")).toBe(text);
    }
    expect(sizes[0]).toBe(sizes[1]);
  });

  it("decides the type itself, so an answer cannot come as a page or a script", async () => {
    await together();
    const blob = await liva.at(async () => {
      const state = await api.state();
      return talk.read(state, state.rounds[0].id, "theirs");
    });
    expect(blob.type).toBe("text/plain");
  });
});

describe("a wrong key and a changed answer", () => {
  const flip = (at: number) => async (call: string, response: Response) => {
    if (call !== "answer") return response;
    const bytes = new Uint8Array(await response.arrayBuffer());
    bytes[at < 0 ? bytes.length + at : at] ^= 1;
    return new Response(bytes);
  };

  it("refuses the wrong key", async () => {
    const note = await sealNote({ a: 1 }, { publicKey: await publicKey(await newKey()) });
    await expect(openNote(note, { key: await newKey() })).rejects.toMatchObject({ reason: "wrong-key" });
    const { stream } = await sealAnswer(new Blob([LIVA]));
    await expect(openAnswer(stream, await newKey())).rejects.toThrow();
    const locked = await sealNote({ a: 1 }, { code: "rigtig" });
    await expect(openNote(locked, { code: "forkert" })).rejects.toMatchObject({ reason: "wrong-key" });
    expect(await openNote(locked, { code: "rigtig" })).toEqual({ a: 1 });
  });

  it("shows nothing of an answer that was changed anywhere or cut short", async () => {
    await together();
    for (const at of [200, -1, -20]) {
      meddle = flip(at);
      await expect(emil.read("theirs"), String(at)).rejects.toMatchObject({ reason: "changed" });
    }
    meddle = async (call, response) => (call === "answer" ? new Response((await response.arrayBuffer()).slice(0, -5)) : response);
    await expect(emil.read("theirs")).rejects.toMatchObject({ reason: "changed" });
    meddle = (_call, response) => response;
    expect(await emil.read("theirs")).toBe(LIVA);
  });

  it("notices a long answer that is cut exactly between two pieces", async () => {
    const PIECE = 64 * 1024 + 16;
    const { key, stream, size } = await sealAnswer(new Blob([new Uint8Array(3 * 64 * 1024)]));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    expect(bytes.byteLength).toBe(size);
    const short = new Blob([bytes.slice(0, size - PIECE)]).stream();
    await expect(openAnswer(short, key).then((open) => new Response(open).arrayBuffer())).rejects.toThrow();
  });

  it("notices when the server passes one answer off as another", async () => {
    await together();
    await nextDay();
    await liva.answer(NEXT, 1);
    await emil.answer(EMIL, 1);
    const state = await emil.state();
    const first = await emil.at(() => api.key(state.rounds[0].id, "theirs"));
    meddle = (call, response) => (call === "key" ? Response.json(first) : response);
    await expect(emil.read("theirs", 1)).rejects.toMatchObject({ reason: "wrong-key" });
    // Emil's own answer sent back as Liva's
    const mine = await emil.at(() => api.key(state.rounds[1].id, "mine").catch(() => null));
    expect(mine).toBeTruthy();
    await expect(emil.read("mine", 1)).rejects.toMatchObject({ reason: "wrong-key" });
  });
});

describe("coming back with the code in the return link", () => {
  it("opens everything in a new browser, also what came after the link was made", async () => {
    // Made before Liva's browser knew Emil's key
    const back = await liva.at(() => talk.makeReturnLink());
    await together();
    const phone = new Device();
    await phone.at(() => talk.comeBack(back, false));
    expect(await phone.read("mine")).toBe(LIVA);
    expect(await phone.read("theirs")).toBe(EMIL);
    await nextDay2(phone);
    expect(await emil.read("theirs", 1)).toBe(NEXT);
    await expect(liva.state()).rejects.toMatchObject({ reason: "no-session" });
  });
  const nextDay2 = async (phone: Device) => {
    now += 86_400_000;
    await phone.at(() => api.daily());
    await phone.answer(NEXT, 1);
    await emil.answer(EMIL, 1);
  };

  it("does not open with a wrong code, and the right one still works afterwards in the same browser", async () => {
    const back = await liva.at(() => talk.makeReturnLink());
    const phone = new Device();
    for (let n = 0; n < 2; n++) await expect(phone.at(() => talk.comeBack(back.slice(0, 48) + "B".repeat(43), false))).rejects.toMatchObject({ reason: "wrong-key" });
    expect(phone.cookie).toBe("");
    expect(await liva.read("mine")).toBe(LIVA);
    await phone.at(() => talk.comeBack(back, false));
    expect(await phone.read("mine")).toBe(LIVA);
    await expect(liva.state()).rejects.toMatchObject({ reason: "no-session" });
  });

  it.each(["peek-return", "use-return-link", "arrived", "state"])("keeps the keys when the reply to %s is lost and the link is pressed again", async (lost) => {
    const back = await liva.at(() => talk.makeReturnLink());
    const phone = new Device();
    let cut = true;
    meddle = (call, response) => {
      if (cut && call === lost) throw new Error("the net went away");
      return response;
    };
    // The browser has its login by now, and perhaps no keys
    await phone.at(() => talk.comeBack(back, false)).catch((error) => expect(error).toMatchObject({ reason: "offline" }));
    cut = false;
    await phone.at(() => talk.comeBack(back, false)).catch((error) => expect(error).toMatchObject({ reason: "already-in" }));
    await phone.at(() => talk.here());
    expect(await phone.read("mine")).toBe(LIVA);
    await expect(liva.state()).rejects.toMatchObject({ reason: "no-session" });
  });

  it("uses nothing up in a browser that lost the reply and never tried again", async () => {
    const back = await liva.at(() => talk.makeReturnLink());
    const phone = new Device();
    await phone.at(() => api.useReturnLink(back.slice(0, 48)));
    await phone.state();
    expect(await liva.read("mine")).toBe(LIVA);
    const other = new Device();
    await other.at(() => talk.comeBack(back, false));
    expect(await other.read("mine")).toBe(LIVA);
  });

  it("sees when the browser has lost its keys and kept its login", async () => {
    await together();
    await emil.at(async () => expect(talk.hasKeys(await api.state())).toBe(true));
    emil.shelf.clear();
    await emil.at(async () => expect(talk.hasKeys(await api.state())).toBe(false));
    await expect(emil.read("theirs")).rejects.toMatchObject({ reason: "keys-missing" });
  });
});

describe("coming back through the other person", () => {
  const ask = async (device: Device, by: Device) => {
    const secret = await by.at(async () => talk.makeReopenLink(await api.state()));
    const waiting = await device.at(() => talk.askReopen(secret, false));
    return { secret, waiting };
  };

  it("opens nothing until the other person says yes, and then opens what both had", async () => {
    await together();
    const old = emil;
    const phone = new Device();
    const { secret, waiting } = await ask(phone, liva);
    expect(waiting).toMatchObject({ seat: "asking", me: "Emil", partner: "Liva", rounds: [] });
    const seen: StateView = await liva.state();
    expect(await phone.code()).toBeNull();
    const code = await liva.code();
    expect(await phone.code()).toBe(code);
    await expect(liva.letIn()).rejects.toMatchObject({ reason: "wait" });
    now += WAIT;
    await expect(phone.at(() => api.key(seen.rounds[0].id, "mine"))).rejects.toMatchObject({ reason: "answer-first" });
    await expect(new Device().at(() => talk.askReopen(secret, false))).rejects.toMatchObject({ reason: "link-used" });

    await expect(liva.at(async () => talk.letIn(await api.state(), "1234 5678 9012"))).rejects.toMatchObject({ reason: "someone-else" });
    await liva.letIn();
    // Emil has to know that it was Liva: the link could have been anybody's
    await phone.at(async () => expect(talk.mustCompare(await api.state())).toBe(true));
    await expect(phone.read("theirs")).rejects.toMatchObject({ reason: "wrong-key" });
    expect(await phone.code()).toBe(code);
    await phone.confirm();
    expect(await phone.read("theirs")).toBe(LIVA);
    expect(await phone.read("mine")).toBe(EMIL);
    // The old browser and its return link are out, and it keeps what was its own
    expect(await old.state()).toMatchObject({ replaced: true, rounds: [{ theirs: null, canAnswer: false }] });
    expect(await old.read("mine")).toBe(EMIL);
    await expect(old.at(() => api.key(seen.rounds[0].id, "theirs"))).rejects.toMatchObject({ reason: "replaced" });
    // and what comes next is for the new keys
    await liva.at(() => api.daily());
    await liva.answer(NEXT, 1);
    await phone.answer(EMIL, 1);
    expect(await phone.read("theirs", 1)).toBe(NEXT);
    expect(await liva.read("theirs", 1)).toBe(EMIL);
  });

  it("works for the host too, and loses no key, not even to an answer the other person has not seen", async () => {
    await together();
    await nextDay();
    await liva.answer(NEXT, 1);
    const phone = new Device();
    await ask(phone, emil);
    await emil.code();
    now += WAIT;
    await emil.letIn();
    await phone.confirm();
    expect(await phone.read("mine", 0)).toBe(LIVA);
    expect(await phone.read("mine", 1)).toBe(NEXT);
    // Emil got the key along the way, and still not the answer
    await expect(emil.read("theirs", 1)).rejects.toMatchObject({ reason: "answer-first" });
    await emil.answer(EMIL, 1);
    expect(await emil.read("theirs", 1)).toBe(NEXT);
    expect(await phone.read("theirs", 1)).toBe(EMIL);
    // And Liva can help Emil afterwards
    const second = new Device();
    await ask(second, phone);
    await phone.code();
    now += WAIT;
    // The reply is lost on the way, and it is still Emil's new key that counts
    meddle = (call, response) => {
      if (call === "let-in") throw new Error("the net went away");
      return response;
    };
    await expect(phone.letIn()).rejects.toMatchObject({ reason: "offline" });
    meddle = (_call, response) => response;
    await second.confirm();
    expect(await second.read("theirs", 0)).toBe(LIVA);
    expect(await phone.read("theirs", 0)).toBe(EMIL);
    await phone.at(() => api.daily());
    await phone.answer(NEXT, 2);
    await second.answer(EMIL, 2);
    expect(await second.read("theirs", 2)).toBe(NEXT);
    expect(await phone.read("theirs", 2)).toBe(EMIL);
  });

  it("closes the link on a no, on a stop and after 72 hours", async () => {
    await together();
    const bo = new Device();
    await ask(bo, liva);
    await liva.at(() => api.refuseReopen("theirs"));
    await expect(bo.state()).rejects.toMatchObject({ reason: "no-session" });

    now += 7 * DAY;
    const late = await liva.at(async () => talk.makeReopenLink(await api.state()));
    now += 72 * 3_600_000;
    await expect(bo.at(() => talk.askReopen(late, false))).rejects.toMatchObject({ reason: "bad-link" });

    await ask(bo, liva);
    await emil.at(() => api.stop());
    await expect(bo.state()).rejects.toMatchObject({ reason: "no-session" });
    expect(await emil.read("mine")).toBe(EMIL);
  });

  it("shows a stolen phone nothing but its owner's own answer once he has asked, whatever the one who has it says", async () => {
    await together();
    await nextDay();
    const thief = emil;
    const phone = new Device();
    await ask(phone, liva);
    const code = await liva.code();
    expect(await phone.code()).toBe(code);
    const closed = async () => {
      for (const who of [thief, liva]) {
        await expect(who.read("theirs")).rejects.toMatchObject({ reason: "disputed" });
        await expect(who.answer(NEXT, 1)).rejects.toMatchObject({ reason: "disputed" });
      }
      expect(await thief.read("mine")).toBe(EMIL);
      expect(await liva.read("mine")).toBe(LIVA);
    };
    await closed();
    // Nor does it open by itself when Liva stays away
    now += WAIT + 10 * DAY;
    await expect(thief.read("theirs")).rejects.toMatchObject({ reason: "disputed" });
    await thief.at(() => api.refuseReopen("mine"));
    await expect(phone.state()).rejects.toMatchObject({ reason: "no-session" });
    expect(await liva.state()).toMatchObject({ refused: true });
    await expect(thief.read("theirs")).rejects.toMatchObject({ reason: "disputed" });
    // Liva has talked with Emil, and stops
    await liva.at(() => api.stop());
    await expect(thief.read("theirs")).rejects.toMatchObject({ reason: "stopped" });
    expect(await liva.read("mine")).toBe(LIVA);
  });

  it("does not let the one with a stolen phone take the other place while its owner waits", async () => {
    await together();
    const thief = emil;
    const phone = new Device();
    await ask(phone, liva);
    const code = await liva.code();
    now += 60_000;
    const helper = new Device();
    await expect(ask(helper, thief)).rejects.toMatchObject({ reason: "disputed" });
    now += WAIT;
    await expect(thief.at(async () => api.letIn("et kort", []))).rejects.toMatchObject({ reason: "bad-request" });
    expect(await liva.state()).toMatchObject({ seat: "host", reopening: { asker: { ready: true } }, taking: null });
    expect(await phone.code()).toBe(code);
    await liva.letIn();
    await phone.confirm();
    expect(await phone.read("theirs")).toBe(LIVA);
    expect(await liva.read("theirs")).toBe(EMIL);
    expect(await thief.state()).toMatchObject({ replaced: true });
    await expect(ask(helper, thief)).rejects.toMatchObject({ reason: "replaced" });
  });

  it("gives the one with a stolen phone nothing by asking for the other place first", async () => {
    await together();
    const thief = emil;
    const helper = new Device();
    await ask(helper, thief);
    await expect(ask(new Device(), liva)).rejects.toMatchObject({ reason: "disputed" });
    await expect(thief.read("theirs")).rejects.toMatchObject({ reason: "disputed" });
    await liva.at(() => api.refuseReopen("mine"));
    await expect(helper.state()).rejects.toMatchObject({ reason: "no-session" });
    for (const by of [thief, liva]) await expect(ask(new Device(), by)).rejects.toMatchObject({ reason: "disputed" });
    now += 30 * DAY;
    await expect(thief.read("theirs")).rejects.toMatchObject({ reason: "disputed" });
    expect(await liva.read("mine")).toBe(LIVA);
  });

  it("gives the owner the key to his own answers, whatever the one with the phone asked for, and also to one Liva has not seen", async () => {
    await together();
    await nextDay();
    const LATER = "Emils andet svar er om en blå kaffekop";
    await emil.answer(LATER, 1);
    const phone = new Device();
    await ask(phone, liva);
    await ask(new Device(), emil).catch(() => {});
    await liva.at(() => api.refuseReopen("mine"));
    await liva.code();
    now += WAIT;
    await liva.letIn();
    await phone.confirm();
    expect(await phone.read("mine")).toBe(EMIL);
    expect(await phone.read("mine", 1)).toBe(LATER);
    await expect(liva.read("theirs", 1)).rejects.toMatchObject({ reason: "answer-first" });
  });

  it("gives an ex who asks for the other's place nothing, and takes nobody's own answer", async () => {
    await together();
    await ask(new Device(), emil);
    const both = async (reason: string) => {
      for (const [who, own] of [[liva, LIVA], [emil, EMIL]] as const) {
        expect(await who.read("mine")).toBe(own);
        await expect(who.read("theirs")).rejects.toMatchObject({ reason });
      }
    };
    await both("disputed");
    await liva.at(() => api.refuseReopen("mine"));
    await both("disputed");
    now += 30 * DAY;
    await both("disputed");
    await liva.at(() => api.stop());
    await both("stopped");
    await liva.at(() => api.leave());
    expect((store as unknown as { files: Map<string, unknown> }).files.size).toBe(1);
  });

  it("does not let an ex make the wait longer, or begin again, with one link after the other", async () => {
    await together();
    await ask(new Device(), emil);
    const { taking } = await liva.state();
    for (let n = 0; n < 3; n++) {
      now += 2 * DAY;
      await expect(ask(new Device(), emil)).rejects.toMatchObject({ reason: "disputed" });
      expect((await liva.state()).taking).toEqual(taking);
    }
    await emil.at(() => api.refuseReopen("theirs"));
    await expect(ask(new Device(), emil)).rejects.toMatchObject({ reason: "asked-lately" });
    expect(await liva.read("theirs")).toBe(EMIL);
  });

  it("does not let in the one who changed the link on its way, when the numbers are read aloud", async () => {
    await together();
    // Mallory keeps Liva's link and sends Emil one from a conversation she has with herself
    const real = await liva.at(async () => talk.makeReopenLink(await api.state()));
    const mallory = new Device();
    await mallory.at(() => talk.askReopen(real, false));
    const [livas, emils] = [liva, emil];
    [liva, emil] = [new Device(), new Device()];
    await liva.at(() => api.start({ name: "Liva", age: "18+" }));
    await liva.answer("Et opdigtet svar som Liva");
    link = await liva.at(async () => talk.invite(await api.state()));
    await together();
    const swapped = await liva.at(async () => talk.makeReopenLink(await api.state()));
    const evil = liva;
    [liva, emil] = [livas, emils];
    const phone = new Device();
    // The code of one link does not fit another
    await expect(phone.at(() => talk.askReopen(swapped.slice(0, 48) + real.slice(48), false))).rejects.toMatchObject({ reason: "wrong-key" });
    await phone.at(() => talk.askReopen(swapped, false));

    const onLivas = await liva.code();
    expect(await mallory.code()).toBe(onLivas);
    const onEmils = (await evil.code())!;
    expect(await phone.code()).toBe(onEmils);
    expect(onEmils).not.toBe(onLivas);
    now += WAIT;
    await expect(liva.at(async () => talk.letIn(await api.state(), onEmils))).rejects.toMatchObject({ reason: "someone-else" });
    expect((await mallory.state()).seat).toBe("asking");
  });

  it("leaves an old return link able to delete and stop, when somebody let themselves in to the place", async () => {
    await together();
    const back = await liva.at(() => talk.makeReturnLink());
    const round = (await liva.state()).rounds[0].id;
    now += 8 * DAY;
    // Emil makes the link, opens it himself and says yes to himself
    const own = new Device();
    await ask(own, emil);
    await emil.code();
    now += DAY;
    await emil.letIn();
    const laptop = new Device();
    for (const device of [laptop, new Device()]) {
      expect(await device.at(() => talk.comeBack(back, false))).toMatchObject({ seat: "host", replaced: true, rounds: [] });
      await expect(device.at(() => api.key(round, "theirs"))).rejects.toMatchObject({ reason: "replaced" });
    }
    // It does not take the place from the one who sits there
    await expect(own.at(() => talk.comeBack(back, false))).rejects.toMatchObject({ reason: "already-in" });
    expect((await own.state()).replaced).toBeUndefined();
    await laptop.at(() => api.leave());
    expect((store as unknown as { files: Map<string, unknown> }).files.size).toBe(1);
    expect((await emil.state()).rounds[0]).toMatchObject({ locked: "stopped", theirs: null });
  });

  it("does not let in somebody the server made up", async () => {
    await together();
    await ask(new Device(), liva);
    const card = { seat: "guest", publicKey: await publicKey(await newKey()), signs: (await newSigner()).signs, nonce: "n" };
    const forged = await sealNote(card, { code: "gættet" });
    await expect(liva.at(async () => {
      const state = await api.state();
      state.reopening!.asker!.card = forged;
      await talk.compare(state);
    })).rejects.toMatchObject({ reason: "wrong-key" });
  });
});

describe("a long video does not fill the memory", () => {
  const SIZE = 60 * 1024 * 1024;
  const CHUNK = new Uint8Array(64 * 1024).fill(7);
  /** Made while it is read, and counts how much has been taken out of it */
  const lazy = () => {
    const taken = { bytes: 0 };
    const stream = () =>
      new ReadableStream<Uint8Array>({
        pull(controller) {
          if (taken.bytes === SIZE) return controller.close();
          taken.bytes += CHUNK.byteLength;
          controller.enqueue(CHUNK.slice());
        },
      });
    return { taken, blob: { size: SIZE, stream } as unknown as Blob };
  };

  it("is locked piece by piece while it is sent", async () => {
    const { taken, blob } = lazy();
    let ahead = 0;
    let there = 0;
    vi.stubGlobal("fetch", async (path: string, init: RequestInit) => {
      if (path.endsWith("begin")) return Response.json({ ref: "r" });
      if (path.endsWith("send")) {
        ahead = Math.max(ahead, taken.bytes - there);
        there += (init.body as Uint8Array).byteLength;
        return Response.json({ size: there });
      }
      return Response.json({});
    });
    const sealed = await sealAnswer(blob);
    await sendAnswer("r", { kind: "video", seconds: 100 }, sealed, {}, { onProgress: () => {} });
    expect(there).toBe(sealed.size);
    expect(taken.bytes).toBe(SIZE);
    // At most the piece on its way and a few small ones behind it, of 60 MB
    expect(ahead).toBeLessThan(1.5 * 1024 * 1024);
  }, 60_000);

  it("is opened piece by piece while it is fetched", async () => {
    const { taken, blob } = lazy();
    const { key, stream } = await sealAnswer(blob);
    let out = 0;
    let ahead = 0;
    for await (const piece of (await openAnswer(stream, key)) as unknown as AsyncIterable<Uint8Array>) {
      out += piece.byteLength;
      ahead = Math.max(ahead, taken.bytes - out);
    }
    expect(out).toBe(SIZE);
    expect(ahead).toBeLessThan(1.5 * 1024 * 1024);
  }, 60_000);
});
