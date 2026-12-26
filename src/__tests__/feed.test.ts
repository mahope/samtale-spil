import { generateKeyPairSync, sign, webcrypto } from "node:crypto";
import { expect, it, vi, beforeAll } from "vitest";
import { buildFeed, assertNewer } from "../../scripts/build-feed";
import { verifyManifest, digest, pathFor } from "@/feed/schema";
import { refresh } from "@/feed/refresh";
import { isDeckLocked } from "@/purchases/entitlements";
import { publish, snapshot } from "@/feed/store";

beforeAll(() => vi.stubGlobal("crypto", webcrypto));
const keys = generateKeyPairSync("ed25519");
const key = keys.publicKey.export({ format: "jwk" }).x!;
const publicKey = Buffer.from(key, "base64url").toString("base64");
const signature = (text: string) => sign(null, Buffer.from(text), keys.privateKey).toString("base64");
const deck = {
  id: "ekstra",
  name: "Ekstra",
  description: "Til os",
  group: "par",
  color: "familie",
  access: "alle" as const,
  questions: [{ id: "extra-1", categoryId: "ekstra", text: "Hvor?", depth: "let" as const }],
};
const english = { ...deck, name: "Extra", questions: [{ ...deck.questions[0], text: "Where?" }] };
const base = buildFeed({ da: baseInput() });
const next = buildFeed({ da: [...baseInput(), deck], en: [english] }, base.manifest);
function baseInput() {
  return [{ ...deck, id: "gamle", questions: [{ ...deck.questions[0], id: "old-1", categoryId: "gamle" }] }];
}
it("hashes exact bytes and advances the version only for changes", async () => {
  const d = next.manifest.locales.da[1];
  expect(await digest(next.files[pathFor("da", d)])).toBe(d.hash);
  expect(buildFeed({ da: [...baseInput(), deck], en: [english] }, next.manifest).manifest).toEqual(next.manifest);
  expect(next.manifest.contentVersion).toBe(base.manifest.contentVersion + 1);
  expect(() => assertNewer(base.manifest, next.manifest)).toThrow();
  expect(() => assertNewer({ ...next.manifest, contentVersion: 1 }, base.manifest)).toThrow();
});
it("rejects modified bytes and wrong keys", async () => {
  const raw = JSON.stringify(next.manifest);
  await expect(verifyManifest(raw + " ", signature(raw), publicKey)).rejects.toThrow();
  await expect(verifyManifest(raw, signature(raw))).rejects.toThrow();
});
it("loads only the new local deck, enforces access and recovers verified storage", async () => {
  const raw = JSON.stringify(next.manifest);
  const files: Record<string, string> = { ...next.files, "manifest.json": raw, "manifest.json.sig": signature(raw) };
  const read = vi.fn(async (path: string) => files[path]);
  const release = { contentVersion: 1, hashes: { da: { gamle: base.manifest.locales.da[0].hash } } };
  const load = () => refresh("da", release, localStorage, read, publicKey);
  const pack = await load();
  expect(pack?.[0].questions).toEqual(deck.questions);
  expect(read).toHaveBeenCalledTimes(3);
  expect(read).toHaveBeenCalledWith(pathFor("da", next.manifest.locales.da[1]));
  publish(pack!);
  const user = { selling: true, owned: false, legacy: false };
  expect(isDeckLocked(deck.id, user)).toBe(true);
  expect(isDeckLocked(deck.id, { ...user, legacy: true })).toBe(false);
  expect(isDeckLocked(deck.id, { ...user, owned: true })).toBe(false);
  publish([]);
  expect(await load()).toEqual(pack);
  expect(read).toHaveBeenCalledTimes(3);
  localStorage.clear();
  files[pathFor("da", next.manifest.locales.da[1])] += " ";
  expect(await load()).toBeNull();
  localStorage.clear();
  read.mockRejectedValue(new Error("offline"));
  expect(await load()).toBeNull();
});

it("publishes verified access before rechecking the network, including date-only updates", async () => {
  const locales = structuredClone(next.manifest.locales);
  locales.da[0].addedAt = "2026-12-21";
  const raw = JSON.stringify({ ...next.manifest, locales, contentHash: await digest(JSON.stringify(locales)) });
  const files: Record<string, string> = { ...next.files, "manifest.json": raw, "manifest.json.sig": signature(raw) };
  const read = vi.fn(async (path: string) => files[path]);
  const emit = vi.fn(publish);
  const load = () => refresh("da", base.release, localStorage, read, publicKey, emit);
  await load();
  expect(read).toHaveBeenCalledTimes(3);
  expect(emit).toHaveBeenLastCalledWith([expect.objectContaining({ access: "alle" })], locales.da);
  localStorage.removeItem("snakkespil-feed-v1-da-checked");
  emit.mockClear();
  read.mockRejectedValue(new Error("offline"));
  await load();
  expect(emit).toHaveBeenCalledWith([expect.objectContaining({ access: "alle" })], locales.da);
  expect(snapshot().dates.get("gamle")).toBe("2026-12-21");
  expect(emit.mock.invocationCallOrder[0]).toBeLessThan(read.mock.invocationCallOrder[3]);
});
