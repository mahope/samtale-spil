import { describe, expect, it } from "vitest";
import {
  combineStored,
  DATA_PREFIX,
  decideLegacy,
  isLegacyIosBuild,
  iosBuildNumber,
  LAST_FREE_IOS_BUILD,
  takeDataSnapshot,
  type KeyListStorage,
} from "@/purchases/grandfather";
import { STORAGE_KEYS } from "@/constants/storage";

/** A fake localStorage with the keys given */
function storageWith(keys: string[]): KeyListStorage {
  return { length: keys.length, key: (i) => keys[i] ?? null };
}

/**
 * What 2.1.2 (f045c75) left in localStorage. The keys come from src/constants/storage.ts (unchanged since
 * 2.1.2) and from the games that name their own: Gæt svaret, Send telefonen rundt, Kun familievenlige,
 * the reminder, the joker and the app language (git grep "samtale-spil-" at f045c75).
 * "theme" is not ours to count: it has no samtale-spil- prefix, and the website writes it too.
 */
const KEYS_2_1_2 = [
  ...Object.values(STORAGE_KEYS),
  "samtale-spil-kun-familie",
  "samtale-spil-gaet-spillere",
  "samtale-spil-gaet-point",
  "samtale-spil-gaet-spil",
  "samtale-spil-pass-players",
  "samtale-spil-reminder",
  "samtale-spil-joker",
  "samtale-spil-app-sprog",
];

describe("the data signal (a)", () => {
  it("sees an upgraded user: any one samtale-spil- key is enough", () => {
    for (const key of KEYS_2_1_2) expect(takeDataSnapshot(storageWith(["theme", key])), key).toBe("yes");
  });

  it("sees a new user: empty storage, or only keys that are not ours", () => {
    expect(takeDataSnapshot(storageWith([]))).toBe("no");
    expect(takeDataSnapshot(storageWith(["theme", "snakkespil-iap-legacy", "snakkespil-storage"]))).toBe("no");
  });

  it("does not count the purchase flags themselves (they must not start with the data prefix)", () => {
    expect("snakkespil-iap-legacy".startsWith(DATA_PREFIX)).toBe(false);
    expect("snakkespil-iap-owned".startsWith(DATA_PREFIX)).toBe(false);
  });

  it("reports an error when storage cannot be read, never a confident answer", () => {
    expect(takeDataSnapshot(null)).toBe("error");
    expect(
      takeDataSnapshot({
        get length(): number {
          throw new Error("blocked");
        },
        key: () => null,
      })
    ).toBe("error");
  });
});

describe("the iOS signal (c)", () => {
  it("treats a build number up to the last free build as an old user", () => {
    expect(LAST_FREE_IOS_BUILD).toBe(1369);
    expect(isLegacyIosBuild("1369")).toBe(true);
    expect(isLegacyIosBuild("1000")).toBe(true);
    expect(isLegacyIosBuild("57")).toBe(true);
  });

  it("treats the first build with the purchase and later ones as new users", () => {
    expect(isLegacyIosBuild("1370")).toBe(false);
    expect(isLegacyIosBuild("2400")).toBe(false);
  });

  it("ignores anything that is not a whole number (sandbox says 1.0) and missing values", () => {
    expect(iosBuildNumber("1.0")).toBeNull();
    expect(iosBuildNumber("2.1.2")).toBeNull();
    expect(iosBuildNumber("")).toBeNull();
    expect(iosBuildNumber(null)).toBeNull();
    expect(iosBuildNumber(undefined)).toBeNull();
    expect(isLegacyIosBuild("1.0")).toBe(false);
    expect(isLegacyIosBuild(null)).toBe(false);
  });
});

describe("decideLegacy", () => {
  it("first start, new user: not legacy, saved once", () => {
    expect(decideLegacy({ stored: null, data: "no", iosLegacy: false })).toEqual({ legacy: false, persist: true });
  });

  it("first start, upgraded user: legacy, saved once", () => {
    expect(decideLegacy({ stored: null, data: "yes", iosLegacy: false })).toEqual({ legacy: true, persist: true });
  });

  it("first start, iOS says old: legacy even without data (a cleaned WebView)", () => {
    expect(decideLegacy({ stored: null, data: "no", iosLegacy: true })).toEqual({ legacy: true, persist: true });
  });

  it("an unreadable store is treated as legacy but not saved, so the next start tries again", () => {
    expect(decideLegacy({ stored: null, data: "error", iosLegacy: false })).toEqual({ legacy: true, persist: false });
  });

  it("a saved `true` survives everything: no data, no iOS signal, a later update", () => {
    expect(decideLegacy({ stored: true, data: "no", iosLegacy: false })).toEqual({ legacy: true, persist: false });
    expect(decideLegacy({ stored: true, data: "error", iosLegacy: false })).toEqual({ legacy: true, persist: false });
  });

  it("a saved `false` is not turned into legacy by 2.2.0's own data on a later start", () => {
    expect(decideLegacy({ stored: false, data: "yes", iosLegacy: false })).toEqual({ legacy: false, persist: false });
  });

  it("a saved `false` can still become `true` when iOS proves an old install", () => {
    expect(decideLegacy({ stored: false, data: "no", iosLegacy: true })).toEqual({ legacy: true, persist: true });
  });

  it("combineStored lets true win and ignores unreadable (null) sources", () => {
    expect(combineStored([false, true])).toBe(true);
    expect(combineStored([null, false])).toBe(false);
    expect(combineStored([null, null])).toBeNull();
    expect(combineStored([])).toBeNull();
  });
});
