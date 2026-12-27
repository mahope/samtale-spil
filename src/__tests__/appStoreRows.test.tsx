import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// "Bedøm appen" and "Del appen" (issue #126): the right store page per platform, never a store
// page that is not live, never an old package name.
const native = vi.hoisted(() => ({ platform: "web" as "ios" | "android" | "web" }));
vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => native.platform !== "web",
    getPlatform: () => native.platform,
  },
}));
const shared = vi.hoisted(() => [] as { text?: string; url?: string }[]);
vi.mock("@capacitor/share", () => ({
  Share: { share: async (o: { text?: string; url?: string }) => void shared.push(o) },
}));
vi.mock("@capacitor/haptics", () => ({ Haptics: { impact: async () => {} }, ImpactStyle: { Light: "L", Medium: "M" } }));

const stores = await import("@/config/stores");
const { AppRateRow, AppShareRow } = await import("@/components/app/AppShareRow");
const platform = await import("@/lib/platform");

const IOS_PAGE = "https://apps.apple.com/dk/app/id6825365746";
const PLAY_PAGE = "https://play.google.com/store/apps/details?id=dk.mahoje.snakkespil";
const OLD_PACKAGES = ["dk.snakkespil.app", "com.roadfable.app", "dk.timetrack.app", "com.timewren.app"];

beforeEach(() => {
  native.platform = "web";
  shared.length = 0;
});
afterEach(() => vi.restoreAllMocks());

describe("store links", () => {
  it("uses the App Store id and the new Play package", () => {
    expect(stores.storePageUrl("ios", "dk")).toBe(IOS_PAGE);
    expect(stores.storePageUrl("ios")).toBe("https://apps.apple.com/app/id6825365746");
    expect(stores.storePageUrl("android")).toBe(PLAY_PAGE);
    expect(stores.reviewUrl("ios")).toBe("https://apps.apple.com/app/id6825365746?action=write-review");
    expect(stores.reviewUrl("android")).toBe(PLAY_PAGE);
  });

  it("links to a store page only inside the app", () => {
    expect(stores.STORES_LIVE).toEqual({ ios: true, android: true });
    expect(stores.liveStorePage("ios", "dk")).toBe(IOS_PAGE);
    expect(stores.liveStorePage("android")).toBe(PLAY_PAGE);
    expect(stores.liveStorePage("web")).toBeNull();
  });

  it("never writes an old package name as a store link", () => {
    for (const file of ["src/config/stores.ts", "src/locales/da/site.ts", "src/components/app/AppShareRow.tsx"]) {
      const src = readFileSync(file, "utf8");
      for (const old of OLD_PACKAGES) expect(src.includes(`id=${old}`), `${file}: ${old}`).toBe(false);
    }
  });
});

describe("Del appen", () => {
  const row = () => (
    <ul>
      <AppShareRow label="Del Snakkespil" text="Snakkespil" url="https://snakkespil.dk/" copied="Kopieret" store={{ country: "dk" }} />
    </ul>
  );

  it("shares the App Store page on iOS", async () => {
    native.platform = "ios";
    render(row());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Del Snakkespil/ })));
    expect(shared).toEqual([expect.objectContaining({ url: IOS_PAGE })]);
  });

  it("shares the Play page on Android", async () => {
    native.platform = "android";
    render(row());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Del Snakkespil/ })));
    expect(shared).toEqual([expect.objectContaining({ url: PLAY_PAGE })]);
  });

  it("shares the website from a row without a store (the 18+ app)", async () => {
    native.platform = "ios";
    render(
      <ul>
        <AppShareRow label="Del Snakkespil 18+" text="18+" url="https://snakkespil.dk/" copied="Kopieret" />
      </ul>
    );
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Del Snakkespil 18\+/ })));
    expect(shared).toEqual([expect.objectContaining({ url: "https://snakkespil.dk/" })]);
  });
});

describe("Bedøm appen", () => {
  it("opens the App Store's review page on iOS", async () => {
    native.platform = "ios";
    const open = vi.spyOn(platform, "openExternal").mockImplementation(() => {});
    render(
      <ul>
        <AppRateRow label="Bedøm Snakkespil" />
      </ul>
    );
    await act(async () => fireEvent.click(await screen.findByRole("button", { name: "Bedøm Snakkespil" })));
    expect(open).toHaveBeenCalledWith("https://apps.apple.com/app/id6825365746?action=write-review");
  });

  it("opens the Play listing on Android", async () => {
    native.platform = "android";
    const open = vi.spyOn(platform, "openExternal").mockImplementation(() => {});
    render(
      <ul>
        <AppRateRow label="Bedøm Snakkespil" />
      </ul>
    );
    await act(async () => fireEvent.click(await screen.findByRole("button", { name: "Bedøm Snakkespil" })));
    expect(open).toHaveBeenCalledWith(PLAY_PAGE);
  });

  it("is hidden in a browser", async () => {
    render(
      <ul>
        <AppRateRow label="Bedøm Snakkespil" />
      </ul>
    );
    await act(async () => {});
    expect(screen.queryByRole("button", { name: "Bedøm Snakkespil" })).toBeNull();
  });
});
