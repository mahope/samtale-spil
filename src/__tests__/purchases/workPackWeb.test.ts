import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { metadata } from "@/app/arbejdsplads/page";
import sitemap from "@/app/sitemap";
import { WORK, WORK_PACK_LIVE, WORK_PLAY_BASE_PLAN_ID, WORK_PRICE_KR, WORK_PRODUCT_ID } from "@/purchases/products";

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const sources = walk("src").filter((f) => /\.tsx?$/.test(f) && !f.includes("__tests__"));

describe("the workplace pack on the website", () => {
  it("imports the paid cards only in the app's routes and on the server-rendered page", () => {
    const importers = sources.filter((f) => /questions\/arbejdsplads"/.test(readFileSync(f, "utf8"))).sort();
    expect(importers).toEqual([
      "src/app/arbejdsplads/page.app.tsx",
      "src/app/arbejdsplads/page.tsx",
      "src/app/favoritter/page.app.tsx",
      "src/app/spil/arbejdsplads/[bunke]/page.app.tsx",
    ]);
    expect(readFileSync("src/app/arbejdsplads/page.tsx", "utf8")).not.toContain("use client");
  });

  it("is in the sitemap and indexable only when the pack is live in the stores", () => {
    expect(sitemap().some((e) => e.url.endsWith("/arbejdsplads/"))).toBe(WORK_PACK_LIVE);
    expect(metadata.robots).toEqual(WORK_PACK_LIVE ? undefined : { index: false, follow: true });
  });
});

describe("the price and the product ids are written in one place", () => {
  it("has the price Mads decided, and no other source file repeats the price or the ids", () => {
    expect(WORK_PRICE_KR).toBe(299);
    for (const f of sources.filter((f) => f !== "src/purchases/products.ts")) {
      const text = readFileSync(f, "utf8");
      expect(text, f).not.toContain(WORK_PRODUCT_ID);
      expect(text, f).not.toMatch(/\b299\b\s*(kr|DKK)/i);
    }
  });

  it("README documents the ids the app uses, for the store setup", () => {
    const readme = readFileSync("README.md", "utf8");
    for (const id of [WORK_PRODUCT_ID, WORK_PLAY_BASE_PLAN_ID, WORK.entitlementId, WORK.offeringId, WORK.packageId]) expect(readme).toContain(`\`${id}\``);
    expect(readme).toContain(`${WORK_PRICE_KR} DKK`);
  });
});
