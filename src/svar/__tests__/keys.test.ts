// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newKey, openAnswer, openNote, publicKey, sealAnswer, sealNote } from "@/svar/client/age";
import { api, sendAnswer } from "@/svar/client/api";
import { readKeys } from "@/svar/client/keyring";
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
  confirm = () => this.at(async () => {
    const state = await api.state();
    await talk.confirm(state, state.rounds[0].id);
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
  const service = new SvarService({ store, questions: [{ id: "q1", text: "Hvad hører du nu?" }, { id: "q2", text: "Hvad ser du nu?" }], now: () => now });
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

const together = async () => {
  await emil.at(() => talk.join(link, { name: "Emil", age: "18+" }, false));
  await emil.answer(EMIL, 0, link);
  await liva.confirm();
};
const nextDay = async () => {
  now += 86_400_000;
  await liva.at(() => api.daily());
};
const keysOf = (device: Device) => device.at(async () => readKeys((await api.state()).talk)!);

describe("the two can open the answers, and the server cannot", () => {
  it("opens for both when both have answered and the host has said yes, also the day after", async () => {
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
    secrets.push("age1pq1", keys[0].partner!, keys[1].partner!);
    expect(secrets.filter((s) => s.length < 7 || all.includes(s))).toEqual([]);
    // The check can fail: names are something the server does see
    expect(all).toContain("Emil");
    expect(all).toContain(link.slice(0, 48));
    const files = [...(store as unknown as { files: Map<string, Uint8Array[]> }).files.values()];
    expect(files).toHaveLength(2);
    for (const [first] of files) expect(new TextDecoder().decode(first)).toMatch(new RegExp(`^${AGE_HEADER}`));
  });

  it("does not take a public key from anybody who does not have the link", async () => {
    await emil.at(() => talk.join(link, { name: "Emil", age: "18+" }, false));
    await emil.answer(EMIL, 0, link);
    // The server puts a card of its own in between
    const own = await newKey();
    const forged = await sealNote({ seat: "guest", publicKey: await publicKey(own) }, { code: "gættet" });
    meddle = (call, response) => (call === "card" ? Response.json({ card: forged }) : response);
    await expect(liva.confirm()).rejects.toMatchObject({ reason: "wrong-key" });
    // or sends the host's own card back
    const { card } = await liva.at(() => api.peek(link.slice(0, 48)));
    meddle = (call, response) => (call === "card" ? Response.json({ card }) : response);
    await expect(liva.confirm()).rejects.toMatchObject({ reason: "wrong-key" });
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
    expect(talk.hasKeys(await emil.state())).toBe(true);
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
    expect(seen.reopening!.asker!.words).toBe(waiting.words);
    await expect(phone.at(() => api.key(seen.rounds[0].id, "mine"))).rejects.toMatchObject({ reason: "answer-first" });
    await expect(new Device().at(() => talk.askReopen(secret, false))).rejects.toMatchObject({ reason: "link-used" });

    await liva.at(async () => talk.letIn(await api.state()));
    expect(await phone.read("theirs")).toBe(LIVA);
    expect(await phone.read("mine")).toBe(EMIL);
    // The old browser and its return link are out
    await expect(old.state()).rejects.toMatchObject({ reason: "no-session" });
    // and what comes next is for the new keys
    await nextDay();
    await liva.answer(NEXT, 1);
    await phone.answer(EMIL, 1);
    expect(await phone.read("theirs", 1)).toBe(NEXT);
    expect(await liva.read("theirs", 1)).toBe(EMIL);
  });

  it("works for the host too, and is honest about the answer nobody else could open", async () => {
    await together();
    await nextDay();
    await liva.answer(NEXT, 1);
    const phone = new Device();
    await ask(phone, emil);
    await emil.at(async () => talk.letIn(await api.state()));
    expect(await phone.read("mine", 0)).toBe(LIVA);
    await expect(phone.read("mine", 1)).rejects.toMatchObject({ reason: "no-key" });
    // Emil still gets it when he has answered
    await emil.answer(EMIL, 1);
    expect(await emil.read("theirs", 1)).toBe(NEXT);
    expect(await phone.read("theirs", 1)).toBe(EMIL);
    // And Liva can help Emil afterwards, though one key is gone
    const second = new Device();
    await ask(second, phone);
    await phone.at(async () => talk.letIn(await api.state()));
    expect(await second.read("theirs", 0)).toBe(LIVA);
  });

  it("closes the link on a no, on a stop and after 72 hours", async () => {
    await together();
    const bo = new Device();
    await ask(bo, liva);
    await liva.at(() => api.refuseReopen());
    await expect(bo.state()).rejects.toMatchObject({ reason: "no-session" });

    const late = await liva.at(async () => talk.makeReopenLink(await api.state()));
    now += 72 * 3_600_000;
    await expect(bo.at(() => talk.askReopen(late, false))).rejects.toMatchObject({ reason: "bad-link" });

    await ask(bo, liva);
    await emil.at(() => api.stop());
    await expect(bo.state()).rejects.toMatchObject({ reason: "no-session" });
    expect(await emil.read("mine")).toBe(EMIL);
  });

  it("does not let in somebody the server made up", async () => {
    await together();
    await ask(new Device(), liva);
    const forged = await sealNote({ seat: "guest", publicKey: await publicKey(await newKey()) }, { code: "gættet" });
    await expect(liva.at(async () => {
      const state = await api.state();
      state.reopening!.asker!.card = forged;
      await talk.letIn(state);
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
