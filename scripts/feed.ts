import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { categories } from "../src/data/categories";
import { deckGroups } from "../src/data/deckGroups";
import { feedColors } from "../src/data/decks";
import { APP_LOCALE_CODES } from "../src/locales/appLocales";
import type { AppLocaleDeck } from "../src/locales/types";
import { FREE_DECK_IDS, LOCKED_DECK_IDS } from "../src/purchases/entitlements";
import { pathFor, verifyManifest, type Manifest, type SourceDeck } from "../src/feed/schema";
import { assertNewer, buildFeed } from "./build-feed";

const dir = "public/content/v1";
const file = join(dir, "manifest.json");
const sig = file + ".sig";
const mode = process.argv[2] ?? "write";
const read = (p: string) => readFileSync(p, "utf8");
const previous: Manifest | undefined = existsSync(file) ? JSON.parse(read(file)) : undefined;
const input: Record<string, SourceDeck[]> = {};
const paidIds = new Set<string>(LOCKED_DECK_IDS);
const freeIds = new Set<string>(FREE_DECK_IDS);
for (const lang of APP_LOCALE_CODES) {
  const local: Record<string, AppLocaleDeck> | null =
    lang === "da" ? null : (await import(`../src/locales/${lang}/decks/index.ts`)).localeDecks;
  input[lang] = categories
    .filter((c) => !local || c.id !== "efterskolen" || local[c.id])
    .map((c) => {
      const t = local?.[c.id];
      const group = deckGroups.find((g) => g.decks.includes(c.id));
      const paid = paidIds.has(c.id);
      if (!group || (local && !t) || paid === freeIds.has(c.id)) throw Error(`Incomplete deck: ${lang}/${c.id}`);
      return {
        id: c.id,
        name: t?.name ?? c.name,
        description: t?.description ?? c.description,
        color: feedColors[c.id] ?? c.id,
        group: group.id,
        access: paid ? "alle" : "gratis",
        questions: c.questions.map((q) => ({ ...q, text: t ? t.cards[q.id] : q.text })),
      };
    });
}
const { files, manifest, release } = buildFeed(input, previous);
const expected: Record<string, string> = {
  [file]: JSON.stringify(manifest, null, 2) + "\n",
  "src/feed/release.json": JSON.stringify(release, null, 2) + "\n",
};
for (const [path, body] of Object.entries(files)) expected[join(dir, path)] = body;
if (mode === "write" && existsSync(sig) && (!previous || read(file) !== expected[file])) unlinkSync(sig);
for (const [path, body] of Object.entries(expected)) {
  if (existsSync(path) && read(path) === body) continue;
  if (mode !== "write") throw Error(`Stale file: ${path}. Run bun run feed`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
}
for (const path of readdirSync(join(dir, "decks"), { recursive: true, encoding: "utf8" })) {
  const full = join(dir, "decks", path);
  if (!path.endsWith(".json") || expected[full]) continue;
  if (mode !== "write") throw Error(`Obsolete file: ${full}`);
  unlinkSync(full);
}
if (mode === "signed") await verifyManifest(read(file), read(sig));
else if (mode === "newer-than") {
  const ref = process.argv[3];
  const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" });
  if (git("ls-tree", ref, "--", file).trim()) {
    const old: Manifest = JSON.parse(git("show", ref + ":" + file));
    assertNewer(manifest, old);
    const palette = new Set(old.locales.da.map((d) => d.color));
    for (const d of manifest.locales.da) {
      if (!palette.has(d.color)) throw Error(`Choose an already released feedColors key for ${d.id}`);
    }
    for (const d of old.locales.da) {
      const current = input.da.find((c) => c.id === d.id);
      if (!current) throw Error(`Missing deck ${d.id}`);
      const before: SourceDeck = JSON.parse(git("show", ref + ":" + join(dir, pathFor("da", d))));
      const ids = new Set(current.questions.map((q) => q.id));
      for (const q of before.questions) if (!ids.has(q.id)) throw Error(`Missing card ${q.id}`);
    }
  }
} else if (mode !== "check" && mode !== "write") throw Error("Unknown feed command");
console.log(`Feed v${manifest.contentVersion}, ${Object.keys(files).length} decks (${mode})`);
