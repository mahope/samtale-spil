// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, type Draft, type SendOptions } from "@/svar/client/api";
import * as talk from "@/svar/client/talk";
import { createHandler } from "@/svar/server/handler";
import { SvarService } from "@/svar/server/service";
import { MemoryStore } from "@/svar/vault";

const ORIGIN = "https://svar.example.test";
let store: MemoryStore;
/** Called before each request; throw to lose the request, return true to lose only the reply */
let net: (call: string) => boolean | void;
let calls: string[];

beforeEach(async () => {
  store = new MemoryStore();
  const service = new SvarService({ store, questions: [{ id: "q", text: "Hvad hører du nu?" }] });
  const handle = createHandler(service, { origin: ORIGIN });
  let cookie = "";
  net = () => {};
  calls = [];
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.stubGlobal("fetch", async (path: string, init: RequestInit) => {
    const call = path.split("/").pop()!;
    calls.push(call);
    const replyLost = net(call);
    const headers = new Headers(init.headers);
    headers.set("origin", ORIGIN);
    headers.set("cookie", cookie);
    const response = await handle(new Request(ORIGIN + path, { method: init.method, body: init.body, headers }));
    cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    if (replyLost) throw new TypeError("Failed to fetch");
    return response;
  });
  await api.start({ name: "Liva", age: "18+" });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const bytes = crypto.getRandomValues(new Uint8Array(65_536));
const video = (size: number): Draft => ({ kind: "video", mime: "video/mp4", seconds: 20, blob: new Blob([...Array(Math.ceil(size / bytes.length)).fill(bytes)]).slice(0, size, "video/mp4") });
const sendAnswer = async (round: string, draft: Draft, options: SendOptions) => talk.send(await api.state(), round, draft, options);
const round = async () => (await api.state()).rounds[0];

async function finish<T>(work: Promise<T>) {
  let done = false;
  const settled = work.finally(() => (done = true));
  settled.catch(() => {});
  while (!done) await vi.advanceTimersByTimeAsync(1000);
  return settled;
}

describe("sending an answer", () => {
  it("arrives byte for byte, through lost requests and lost replies", async () => {
    const draft = video(2_300_000);
    const progress: number[] = [];
    const waited: boolean[] = [];
    const target = (await round()).id;
    const here = await api.state();
    let n = 0;
    net = () => {
      n++;
      if (n % 3 === 0) throw new TypeError("Failed to fetch");
      return n % 4 === 0;
    };
    await finish(talk.send(here, target, draft, { onProgress: (p) => progress.push(p), onWaiting: (w) => waited.push(w) }));
    net = () => {};
    expect((await round()).mine).toEqual({ kind: "video", canReplace: true });
    const back = await talk.read(await api.state(), target, "mine");
    expect(back.type).toBe("video/mp4");
    expect(Buffer.compare(Buffer.from(await back.arrayBuffer()), Buffer.from(await draft.blob.arrayBuffer()))).toBe(0);
    expect(progress.at(-1)).toBe(1);
    expect(waited).toContain(true);
    expect(store.count).toBe(1);
  });

  it("says so when the net never comes back, and nothing counts as sent", async () => {
    const target = (await round()).id;
    net = (call) => {
      if (call === "send") throw new TypeError("Failed to fetch");
    };
    await expect(finish(sendAnswer(target, video(100_000), { onProgress: () => {}, patience: 3 }))).rejects.toMatchObject({ reason: "offline" });
    net = () => {};
    expect((await round()).mine).toBeNull();
  });

  it("has room again when answers are deleted, and never takes more than its share", async () => {
    const small = new MemoryStore(10);
    await small.create("a");
    await small.append("a", 0, new Uint8Array(8));
    await small.create("b");
    await expect(small.append("b", 0, new Uint8Array(3))).rejects.toThrow("full");
    await small.remove("a");
    await small.remove("a");
    expect(await small.append("b", 0, new Uint8Array(10))).toBe(10);
  });

  it("does not try again after a refusal", async () => {
    const target = (await round()).id;
    calls = [];
    await expect(finish(sendAnswer(target, { ...video(1000), seconds: 1 }, { onProgress: () => {} }))).rejects.toMatchObject({ reason: "too-short" });
    expect(calls).toEqual(["state", "begin"]);
  });
});
