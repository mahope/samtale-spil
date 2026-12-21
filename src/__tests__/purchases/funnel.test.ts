import { describe, expect, it, vi } from "vitest";
import { createPurchaseStore, type StoreDeps } from "@/purchases/store";
import { PURCHASE_EVENTS, PURCHASE_SOURCES, sourceFromQuery } from "@/purchases/events";
import type { PurchaseGateway, PurchaseOutcome } from "@/purchases/gateway";

function build(outcome: PurchaseOutcome, over: Partial<PurchaseGateway> = {}) {
  const events: [string, Record<string, unknown> | undefined][] = [];
  const gateway: PurchaseGateway = {
    kind: "store",
    getPrice: async () => "19,00 kr.",
    purchase: async () => outcome,
    restore: async () => false,
    ownership: async () => ({ owned: false, originalAppVersion: null }),
    ...over,
  };
  const map = new Map<string, string>();
  const deps: StoreDeps = {
    selling: true,
    platform: "ios",
    local: { get: (k) => map.get(k) ?? null, set: (k, v) => void map.set(k, v) },
    prefs: null,
    data: "no",
    createGateway: async () => gateway,
    onEvent: (event, props) => events.push([event, props]),
  };
  return { store: createPurchaseStore(deps), events };
}

describe("the purchase funnel events", () => {
  it("has the event names the dashboards read", () => {
    expect(PURCHASE_EVENTS).toEqual({
      screenShown: "Købsskærm vist",
      buyClick: "Køb klik",
      bought: "Køb gennemført",
      notBought: "Køb afbrudt",
      restoreClick: "Gendan klik",
      restored: "Gendan",
      trialCard: "Prøvekort vendt",
    });
  });

  it("knows where the purchase screen was opened from, and falls back to the More tab", () => {
    expect(PURCHASE_SOURCES).toEqual(["fjerde-kort", "laast-bunke", "mere"]);
    expect(sourceFromQuery("?kilde=fjerde-kort".replace("?kilde=", ""))).toBe("fjerde-kort");
    expect(sourceFromQuery("laast-bunke")).toBe("laast-bunke");
    expect(sourceFromQuery("mere")).toBe("mere");
    for (const odd of [null, undefined, "", "x", "<script>"]) expect(sourceFromQuery(odd)).toBe("mere");
  });

  it("reports a click and a completed purchase with where it came from", async () => {
    const { store, events } = build("purchased");
    await store.start();
    await store.buy("fjerde-kort");
    expect(events).toEqual([
      [PURCHASE_EVENTS.buyClick, { kilde: "fjerde-kort" }],
      [PURCHASE_EVENTS.bought, { kilde: "fjerde-kort" }],
    ]);
  });

  it("reports cancelled, pending, failed and unavailable as 'not bought' with the reason", async () => {
    const expected: Record<string, string> = { cancelled: "afbrudt", pending: "afventer", failed: "fejlet", unavailable: "utilgængelig" };
    for (const [outcome, word] of Object.entries(expected)) {
      const { store, events } = build(outcome as PurchaseOutcome);
      await store.start();
      await store.buy("mere");
      expect(events.map((e) => e[0]), outcome).toEqual([PURCHASE_EVENTS.buyClick, PURCHASE_EVENTS.notBought]);
      expect(events[1][1], outcome).toEqual({ kilde: "mere", resultat: word });
    }
  });

  it("counts a purchase that throws as failed", async () => {
    const { store, events } = build("purchased", { purchase: async () => Promise.reject(new Error("store down")) });
    await store.start();
    await store.buy("laast-bunke");
    expect(events[1]).toEqual([PURCHASE_EVENTS.notBought, { kilde: "laast-bunke", resultat: "fejlet" }]);
  });

  it("reports restore: the click and what came of it", async () => {
    const found = build("purchased", { restore: async () => true });
    await found.store.start();
    await found.store.restore();
    expect(found.events).toEqual([[PURCHASE_EVENTS.restoreClick, undefined], [PURCHASE_EVENTS.restored, { resultat: "gendannet" }]]);

    const none = build("purchased");
    await none.store.start();
    await none.store.restore();
    expect(none.events[1]).toEqual([PURCHASE_EVENTS.restored, { resultat: "intet fundet" }]);

    const broken = build("purchased", { restore: async () => Promise.reject(new Error("offline")) });
    await broken.store.start();
    await broken.store.restore();
    expect(broken.events[1]).toEqual([PURCHASE_EVENTS.restored, { resultat: "fejlet" }]);
  });

  it("sends nothing personal: only fixed words, never a price, id or text", async () => {
    const all = [build("purchased"), build("cancelled"), build("failed", { restore: async () => true })];
    for (const { store, events } of all) {
      await store.start();
      await store.loadPrice();
      await store.buy("fjerde-kort");
      await store.restore();
      for (const [, props] of events) for (const value of Object.values(props ?? {})) expect(String(value)).not.toMatch(/\d|kr\.|@|appl_|goog_/);
    }
  });

  it("does not let a failing analytics call break the purchase", async () => {
    const { store } = build("purchased");
    const broken = createPurchaseStore({
      selling: true,
      platform: "ios",
      local: { get: () => null, set: () => {} },
      prefs: null,
      data: "no",
      createGateway: async () => ({ kind: "store", getPrice: async () => null, purchase: async () => "purchased", restore: async () => false, ownership: async () => null }),
      onEvent: vi.fn(() => {
        throw new Error("analytics down");
      }),
    });
    await broken.start();
    await broken.buy("mere");
    expect(broken.getState().owned).toBe(true);
    expect(store).toBeDefined();
  });
});
