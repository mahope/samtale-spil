import { createHash } from "node:crypto";
import { pathFor, validateCards, validateEntry, type Manifest, type SourceDeck } from "../src/feed/schema";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export function assertNewer(current: Manifest, previous: Manifest) {
  if (
    current.contentVersion < previous.contentVersion ||
    (current.contentHash !== previous.contentHash && current.contentVersion === previous.contentVersion)
  ) {
    throw Error("Regenerate and sign the feed on top of master");
  }
}

export function buildFeed(input: Record<string, SourceDeck[]>, previous?: Manifest) {
  const files: Record<string, string> = {};
  const locales: Manifest["locales"] = {};
  const dates = new Map(previous?.locales.da.map((d) => [d.id, d.addedAt]));
  const today = new Date().toISOString().slice(0, 10);
  for (const [lang, list] of Object.entries(input)) {
    const seen = new Set<string>();
    locales[lang] = list.map(({ questions, ...meta }) => {
      validateCards(meta.id, questions, seen);
      const addedAt = dates.has(meta.id) ? dates.get(meta.id)! : previous ? today : null;
      const body = JSON.stringify({ ...meta, questions }) + "\n";
      const entry = { ...meta, addedAt, hash: sha(body) };
      validateEntry(entry);
      files[pathFor(lang, entry)] = body;
      return entry;
    });
  }
  const contentHash = sha(JSON.stringify(locales));
  const contentVersion = (previous?.contentVersion ?? 0) + Number(previous?.contentHash !== contentHash);
  const manifest = { contentVersion, contentHash, locales };
  const hashes = Object.fromEntries(
    Object.entries(locales).map(([lang, list]) => [lang, Object.fromEntries(list.map((d) => [d.id, d.hash]))])
  );
  return {
    manifest,
    files,
    release: { contentVersion, hashes, dates: Object.fromEntries(locales.da.map((d) => [d.id, d.addedAt])) },
  };
}
