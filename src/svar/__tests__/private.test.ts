// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../../..");
const read = (file: string) => readFileSync(join(root, file), "utf8");

/** Every file of ours the page reaches, followed through its imports */
function reachable(start: string[]) {
  const found = new Set<string>();
  const packages = new Set<string>();
  const visit = (file: string) => {
    if (found.has(file)) return;
    found.add(file);
    for (const [, name] of read(file).matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) {
      if (!name.startsWith(".") && !name.startsWith("@/")) {
        packages.add(name);
        continue;
      }
      const base = name.startsWith("@/") ? join(root, "src", name.slice(2)) : resolve(root, dirname(file), name);
      const hit = [base, `${base}.ts`, `${base}.tsx`].find((f) => /\.\w+$/.test(f) && existsSync(f));
      if (!hit) throw new Error(`${file}: cannot follow ${name}`);
      visit(relative(root, hit));
    }
  };
  start.forEach(visit);
  return { files: [...found], packages: [...packages] };
}

const routes = readdirSync(join(root, "src/app"))
  .filter((f) => f.includes(".svar."))
  .map((f) => `src/app/${f}`);
const FORBIDDEN = /umami|sentry|reportError|\btrack\(|posthog|plausible|headScripts/i;

describe("nobody else's code and no statistics where the secret links are", () => {
  const { files, packages } = reachable(routes);

  it("follows the page to its parts", () => {
    expect(routes).toHaveLength(3);
    expect(files).toEqual(expect.arrayContaining(["src/svar/client/recorder.ts", "src/svar/screens/AnswerScreen.tsx", "src/svar/client/age.ts"]));
  });

  it("reaches no statistics and no error reports", () => {
    const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    expect(files.filter((file) => FORBIDDEN.test(code(file)))).toEqual([]);
    // The site's own layout has them, so the pattern can find something
    expect(FORBIDDEN.test(code("src/app/layout.tsx"))).toBe(true);
  });

  it("uses React, Next and the age library, and no other package in the browser", () => {
    expect(packages.filter((name) => !/^(react|next)(\/|$)|^(tailwindcss|age-encryption)$/.test(name))).toEqual([]);
  });

  it("writes nothing to the console and calls no other address", () => {
    for (const file of files.filter((f) => f.startsWith("src/svar") || f.includes(".svar."))) {
      expect(read(file), file).not.toMatch(/console\.|https?:\/\/|sessionStorage|indexedDB|location\.search/);
    }
  });

  it("has the keys in one file, and the cryptography in one file", () => {
    expect(files.filter((f) => f.startsWith("src/svar") && read(f).includes("localStorage"))).toEqual(["src/svar/client/keyring.ts"]);
    expect(files.filter((f) => /from "(age-encryption|@noble|@scure)/.test(read(f)))).toEqual(["src/svar/client/age.ts"]);
  });
});

describe("the switch is off", () => {
  it("only SVAR_BUILD=1 gives the page a route, and nothing else sets it", () => {
    expect(read("next.config.ts")).toContain("process.env.SVAR_BUILD === '1'");
    // Dockerfile.svar is the closed test version, and nothing builds it by itself
    for (const file of ["Dockerfile", "scripts/build-app.sh", "package.json", ".forgejo/workflows/android.yml", ".forgejo/workflows/ios.yml"]) {
      expect(read(file), file).not.toContain("SVAR_BUILD");
    }
  });

  it("nothing in the game imports it", () => {
    const all = readdirSync(join(root, "src"), { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.startsWith("svar/") && !f.includes(".svar."));
    expect(all.length).toBeGreaterThan(200);
    expect(all.filter((f) => /["'](?:@|\.{1,2})\/(?:[^"']*\/)?svar\//.test(read(`src/${f}`)))).toEqual([]);
  });

  it("keeps camera and microphone closed on snakkespil.dk", () => {
    expect(read("deploy/security-headers.conf")).toContain("camera=(), microphone=()");
  });
});
