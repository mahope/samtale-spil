import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// @sentry/capacitor names one exact version of the other Sentry packages. If @sentry/react is raised on its
// own, bun installs a second @sentry/core and the typecheck fails on types that look the same (#160).
it("installs one version of the Sentry packages, the one @sentry/capacitor needs", () => {
  const lock = readFileSync("bun.lock", "utf8");
  const versions = (name: string) => [...new Set([...lock.matchAll(new RegExp(`\\["${name}@([^"]+)"`, "g"))].map((m) => m[1]))];
  const needed = lock.match(/\["@sentry\/capacitor@.*?"@sentry\/core": "([^"]+)"/)?.[1];

  expect(needed).toBeTruthy();
  for (const name of ["@sentry/core", "@sentry/browser", "@sentry/react"]) expect(versions(name), name).toEqual([needed]);
});
