import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// scripts/check-decks.mjs: a game page may only send its own deck's cards (issue #166)
const dirs: string[] = [];
function exportWith(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "decks-"));
  dirs.push(root);
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), body);
  }
  return root;
}
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const check = (root: string, ...args: string[]) => spawnSync(process.execPath, ["scripts/check-decks.mjs", root, ...args], { encoding: "utf8" });
const A = "Hvad er det første, du lagde mærke til ved mig?";
const B = "Hvilken ret laver du altid, når der kommer gæster?";
const page = (deck: string, text: string, base = "") =>
  `<script src="${base}/_next/static/chunks/a.js" async=""></script><script>self.__next_f.push([1,"{\\"id\\":\\"x-1\\",\\"categoryId\\":\\"${deck}\\",\\"text\\":\\"${text}\\",\\"depth\\":\\"let\\"}"])</script>`;
const good = {
  "spil/index.html": "<h1>Vælg et spil</h1>",
  "spil/parforhold/index.html": page("parforhold", A),
  "spil/familie/index.html": page("familie", B),
  "_next/static/chunks/a.js": "let x=1",
};

describe("check-decks", () => {
  it("passes when every page has its own cards only", () => {
    const r = check(exportWith(good));
    expect(r.stderr).toBe("");
    expect(r.stdout).toContain("2 game pages");
    expect(r.status).toBe(0);
  });

  it("fails when a script on the page holds another deck, also with escaped letters", () => {
    for (const text of [B, B.replaceAll("å", "\\xe5").replaceAll("æ", "\\u00e6")]) {
      const r = check(exportWith({ ...good, "_next/static/chunks/a.js": `let x=[{text:"${text}"}]` }));
      expect(r.status).toBe(1);
      expect(r.stderr).toContain("/spil/parforhold/ sends 1 cards of familie in /_next/static/chunks/a.js");
    }
  });

  it("fails when the page itself holds another deck", () => {
    const r = check(exportWith({ ...good, "spil/familie/index.html": page("familie", B) + page("parforhold", A) }));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("/spil/familie/ sends 1 cards of parforhold in index.html");
  });

  it("fails when the pages no longer carry their cards, instead of finding nothing wrong", () => {
    const r = check(exportWith({ ...good, "spil/parforhold/index.html": "<p>tom</p>", "spil/familie/index.html": "<p>tom</p>" }));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("found cards on 0 game pages");
  });

  it("fails when a single deck's page has lost its cards", () => {
    const r = check(exportWith({ ...good, "spil/dybe/index.html": "<p>tom</p>", "spil/trappen/index.html": "<p>not a deck</p>" }));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("found no cards in /spil/dybe/");
    expect(r.stderr).not.toContain("trappen");
  });

  it("fails when a script on a deck's page holds the 18+ cards", () => {
    const r = check(exportWith({ ...good, "_next/static/chunks/a.js": 'let x=[{id:"adult-1",text:"x"}]' }));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("/spil/parforhold/ sends 18+ cards in /_next/static/chunks/a.js");
  });

  it("finds the scripts under the app's base path", () => {
    const r = check(exportWith({ ...good, "spil/parforhold/index.html": page("parforhold", A, "/da"), "spil/familie/index.html": page("familie", B, "/da") }), "--base", "/da");
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });
});
