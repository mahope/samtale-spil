import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { WORK, WORK_PRODUCT_ID } from "@/purchases/products";

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const sources = walk("src").filter((f) => /\.tsx?$/.test(f) && !f.includes("__tests__"));

describe("the workplace pack is not on the website", () => {
  it("imports the paid cards only in the app's routes", () => {
    const importers = sources.filter((f) => /questions\/arbejdsplads"/.test(readFileSync(f, "utf8"))).sort();
    expect(importers).toEqual([
      "src/app/arbejdsplads/page.app.tsx",
      "src/app/favoritter/page.app.tsx",
      "src/app/spil/arbejdsplads/[bunke]/page.app.tsx",
    ]);
  });

  it("has no page and no line in the sitemap", () => {
    expect(existsSync("src/app/arbejdsplads/page.tsx")).toBe(false);
    expect(sitemap().some((e) => e.url.endsWith("/arbejdsplads/"))).toBe(false);
  });
});

describe("the product ids are written in one place", () => {
  it("no other source file repeats the product id", () => {
    for (const f of sources.filter((f) => f !== "src/purchases/products.ts")) expect(readFileSync(f, "utf8"), f).not.toContain(WORK_PRODUCT_ID);
  });

  it("README documents the ids the app uses, for the store setup", () => {
    const readme = readFileSync("README.md", "utf8");
    for (const id of [WORK_PRODUCT_ID, WORK.entitlementId, WORK.offeringId, WORK.packageId]) expect(readme).toContain(`\`${id}\``);
  });
});
