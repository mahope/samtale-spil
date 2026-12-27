// Fails if a deck's game page sends the cards of another deck to the browser (issue #166).
// Each /spil/<deck>/ page carries its own cards as data, so the pages themselves say which texts belong
// to which deck. The 18+ cards live in the scripts of /spil/voksne/ and are known by their ids (adult-N).
// Usage: node scripts/check-decks.mjs [out] [--base /da]
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const args = process.argv.slice(2);
const at = args.indexOf("--base");
const base = at >= 0 ? args.splice(at, 2)[1] : "";
const root = args[0] ?? "out";

/** Undoes the \u and \x escapes a bundler may write, so a text is found however it was written */
const plain = (s) => s.replace(/\\u([0-9a-f]{4})|\\x([0-9a-f]{2})/gi, (_, u, x) => String.fromCharCode(parseInt(u ?? x, 16)));

const problems = [];
const decks = new Set([...readFileSync("src/data/deckIndex.ts", "utf8").matchAll(/^ {2}\{"id":"([a-z0-9-]+)"/gm)].map((m) => m[1]));
const pages = new Map();
for (const deck of readdirSync(join(root, "spil"))) {
  const file = join(root, "spil", deck, "index.html");
  if (!existsSync(file)) continue;
  const html = readFileSync(file, "utf8");
  // The page's data is JSON inside a script string: {\"id\":\"par-1\",\"categoryId\":\"parforhold\",\"text\":\"...\"
  const own = [...html.matchAll(/\\"categoryId\\":\\"([a-z0-9-]+)\\",\\"text\\":\\"(.*?)\\",\\"depth\\"/g)].filter((m) => m[1] === deck);
  if (own.length === 0) {
    if (decks.has(deck)) problems.push(`found no cards in /spil/${deck}/; has the data in the pages changed?`);
    continue;
  }
  const scripts = [...new Set([...html.matchAll(/<script[^>]*src="(\/[^"?]+\.js)/g)].map((m) => m[1].slice(base.length)))];
  pages.set(deck, { html: plain(html), scripts, texts: own.map((m) => plain(m[2])).filter((t) => t.length >= 25 && !t.includes("\\")) });
}

const js = new Map();
for (const [deck, page] of pages) {
  let size = 0;
  for (const src of page.scripts) {
    if (!js.has(src)) {
      const code = readFileSync(join(root, src));
      js.set(src, { text: plain(code.toString("utf8")), size: gzipSync(code).length });
    }
    size += js.get(src).size;
    if (/["'`]adult-\d/.test(js.get(src).text)) problems.push(`/spil/${deck}/ sends 18+ cards in ${src}`);
  }
  page.size = size;
  // A text may be in two decks on purpose, so the page's own texts do not count
  const own = new Set(page.texts);
  for (const [other, { texts }] of pages) {
    if (other === deck) continue;
    for (const [where, content] of [["index.html", page.html], ...page.scripts.map((s) => [s, js.get(s).text])]) {
      const found = texts.filter((t) => !own.has(t) && content.includes(t));
      if (found.length > 0) problems.push(`/spil/${deck}/ sends ${found.length} cards of ${other} in ${where}`);
    }
  }
}

if (pages.size < 2) problems.push(`found cards on ${pages.size} game pages only`);
if (problems.length > 0) {
  console.error(`${problems.length} problems\n${problems.slice(0, 20).join("\n")}`);
  process.exit(1);
}
const sizes = [...pages.values()].map((p) => p.size);
console.log(`${pages.size} game pages, each with its own cards only; ${Math.min(...sizes)}-${Math.max(...sizes)} bytes of gzipped JavaScript`);
