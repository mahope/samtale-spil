import { digest, pathFor, validateCards, validateEntry, verifyManifest, type Entry, type FeedDeck } from "./schema";

interface Cache {
  raw: string;
  signature: string;
  bodies: Record<string, string>;
}
interface Release {
  contentVersion: number;
  hashes: Record<string, Record<string, string>>;
}
type Read = (path: string) => Promise<string>;
const interval = 6 * 60 * 60 * 1000;

// Recheck persisted bytes just like network bytes. Only commit complete, verified deltas.
export async function refresh(
  lang: string,
  release: Release,
  storage: Storage,
  read: Read,
  key?: string,
  emit?: (decks: FeedDeck[], entries: Entry[]) => void
): Promise<FeedDeck[] | null> {
  const prefix = "snakkespil-feed-v1-" + lang;
  let version = release.contentVersion;
  let cached: FeedDeck[] | null = null;
  let bodies: Record<string, string> = {};
  async function load(raw: string, signature: string, source: Record<string, string>, network: boolean) {
    const manifest = await verifyManifest(raw, signature, key);
    if (manifest.contentVersion <= version) return;
    const updated: FeedDeck[] = [];
    const next: Record<string, string> = {};
    const seen = new Set<string>();
    const ids = new Set<string>();
    for (const entry of manifest.locales[lang]) {
      validateEntry(entry);
      if (ids.has(entry.id)) throw Error("Duplicate deck");
      ids.add(entry.id);
      if (entry.hash === release.hashes[lang][entry.id]) continue;
      const path = pathFor(lang, entry);
      const text = source[path] ?? (network ? await read(path) : undefined);
      if (!text || (await digest(text)) !== entry.hash) throw Error("Invalid deck hash");
      const { questions } = JSON.parse(text);
      validateCards(entry.id, questions, seen);
      updated.push({ ...entry, questions });
      next[path] = text;
    }
    if (network) storage.setItem(prefix, JSON.stringify({ raw, signature, bodies: next }));
    bodies = next;
    cached = updated;
    version = manifest.contentVersion;
    emit?.(updated, manifest.locales[lang]);
  }
  try {
    const saved = storage.getItem(prefix);
    if (saved) {
      const { raw, signature, bodies }: Cache = JSON.parse(saved);
      await load(raw, signature, bodies, false);
    }
  } catch {
    /* Invalid cache: use bundled decks until the next successful check. */
  }
  try {
    if (!cached) emit?.([], []);
    const now = Date.now();
    const last = Number(storage.getItem(prefix + "-checked"));
    if (last > 0 && now >= last && now - last < interval) return cached;
    storage.setItem(prefix + "-checked", String(now));
    const [raw, signature] = await Promise.all([read("manifest.json"), read("manifest.json.sig")]);
    await load(raw, signature, bodies, true);
  } catch {
    /* Offline, invalid feed or full storage: keep the previous verified snapshot. */
  }
  return cached;
}
