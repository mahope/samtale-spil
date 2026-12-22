import { describe, expect, it, vi } from "vitest";
import { categories } from "@/data/categories";
import { decks } from "@/data/decks";
import { workDecks } from "@/data/questions/arbejdsplads";
import { createGateway } from "@/purchases";
import { FREE_DECK_IDS, LOCKED_DECK_IDS } from "@/purchases/entitlements";
import { WORK_EVENTS } from "@/purchases/events";
import { unavailableGateway, type PurchaseGateway } from "@/purchases/gateway";
import { ALLE, IAP_WORK_KEY, WORK } from "@/purchases/products";
import type { CustomerInfoLike, RevenueCatSdk } from "@/purchases/revenuecat";
import { createWorkPackStore } from "@/purchases/workPack";

function setup(over: Partial<PurchaseGateway> = {}, saved: Record<string, string> = {}) {
  const data = new Map(Object.entries(saved));
  const events: [string, unknown][] = [];
  let push: (active: boolean) => void = () => {};
  const gateway: PurchaseGateway = {
    kind: "store",
    getPrice: async () => "299,00 kr.",
    purchase: async () => "purchased",
    restore: async () => false,
    ownership: async () => ({ owned: false, originalAppVersion: "1369" }),
    onEntitlementChange: (listener) => {
      push = listener;
      return () => {};
    },
    ...over,
  };
  const store = createWorkPackStore({
    local: { get: (k) => data.get(k) ?? null, set: (k, v) => void data.set(k, v) },
    createGateway: async () => gateway,
    onEvent: (e, p) => events.push([e, p]),
  });
  return { store, data, events, push: (active: boolean) => push(active) };
}

describe("the workplace pack is locked without its entitlement and open with it", () => {
  it("is locked for a new person, also for someone who had the app before purchases existed", async () => {
    const { store } = setup({}, { "samtale-spil-favorites": "[]", "snakkespil-iap-legacy": "1", "snakkespil-iap-owned": "1" });
    expect(store.getState().active).toBe(false);
    await store.start();
    expect(store.getState()).toMatchObject({ active: false, selling: true, offered: true, price: "299,00 kr." });
  });

  it("is open when the store says the subscription is active, and remembers it", async () => {
    const { store, data } = setup({ ownership: async () => ({ owned: true, originalAppVersion: null }) });
    await store.start();
    expect(store.getState().active).toBe(true);
    expect(data.get(IAP_WORK_KEY)).toBe("1");
  });

  it("stays locked in a build without a store", async () => {
    const { store } = setup(unavailableGateway);
    await store.start();
    expect(store.getState()).toMatchObject({ active: false, selling: false, ready: true });
  });

  it("locks again when the subscription has run out", async () => {
    const { store, data } = setup({}, { [IAP_WORK_KEY]: "1" });
    expect(store.getState().active).toBe(true);
    await store.start();
    expect(store.getState().active).toBe(false);
    expect(data.get(IAP_WORK_KEY)).toBe("0");
  });

  it("keeps a subscriber's decks open when the store cannot be reached", async () => {
    const { store } = setup({ ownership: async () => null, getPrice: async () => Promise.reject(new Error("offline")) }, { [IAP_WORK_KEY]: "1" });
    await store.start();
    expect(store.getState()).toMatchObject({ active: true, offered: true, price: null });
  });

  it("follows a renewal or an expiry while the app is open", async () => {
    const { store, push } = setup();
    await store.start();
    push(true);
    expect(store.getState().active).toBe(true);
    push(false);
    expect(store.getState().active).toBe(false);
  });

  it("hides the offer when the subscription is not set up in the store", async () => {
    const { store } = setup({ getPrice: async () => null });
    await store.start();
    expect(store.getState().offered).toBe(false);
  });
});

describe("buying and restoring the workplace pack", () => {
  it("opens the pack after a purchase and reports it under its own event names", async () => {
    const { store, events } = setup();
    await store.start();
    await store.buy();
    expect(store.getState()).toMatchObject({ active: true, busy: "none", notice: "purchased" });
    expect(events.map(([e]) => e)).toEqual([WORK_EVENTS.buyClick, WORK_EVENTS.bought]);
  });

  it("stays locked after a cancelled, pending or failed purchase", async () => {
    for (const [outcome, aarsag] of [["cancelled", "afbrudt"], ["pending", "afventer"], ["failed", "fejlet"]] as const) {
      const { store, events } = setup({ purchase: async () => outcome });
      await store.start();
      await store.buy();
      expect(store.getState()).toMatchObject({ active: false, notice: outcome });
      expect(events.at(-1)).toEqual([WORK_EVENTS.notBought, { aarsag }]);
    }
  });

  it("restores an active subscription, says so when there is none, and survives a store error", async () => {
    const found = setup({ restore: async () => true });
    await found.store.start();
    await found.store.restore();
    expect(found.store.getState()).toMatchObject({ active: true, notice: "restored" });

    const none = setup();
    await none.store.start();
    await none.store.restore();
    expect(none.store.getState()).toMatchObject({ active: false, notice: "nothing-to-restore" });

    const broken = setup({ restore: async () => Promise.reject(new Error("offline")) }, { [IAP_WORK_KEY]: "1" });
    await broken.store.start();
    await broken.store.restore();
    expect(broken.store.getState()).toMatchObject({ notice: "restore-failed", busy: "none" });
  });
});

describe("the two purchases do not open each other", () => {
  const info = (...ids: string[]): CustomerInfoLike => ({ entitlements: { active: Object.fromEntries(ids.map((id) => [id, {}])) }, originalApplicationVersion: null });
  const sdkFor = (owned: CustomerInfoLike) => {
    const getPackage = vi.fn(async (_offering: string, packageId: string) => ({ identifier: packageId, product: { priceString: "x" } }));
    const sdk: RevenueCatSdk = {
      configure: async () => {},
      getPackage,
      purchasePackage: async () => ({ customerInfo: owned }),
      restorePurchases: async () => owned,
      getCustomerInfo: async () => owned,
      addCustomerInfoListener: async () => () => {},
      errorCodes: { cancelled: "c", pending: "p" },
    };
    return { sdk, getPackage };
  };
  const gatewayFor = (sdk: RevenueCatSdk, product: typeof ALLE) => createGateway("ios", product, { ios: "appl_x" }, async () => sdk);

  it("reads only its own entitlement", async () => {
    const alle = sdkFor(info(ALLE.entitlementId)).sdk;
    expect((await (await gatewayFor(alle, WORK)).ownership())?.owned).toBe(false);
    expect((await (await gatewayFor(alle, ALLE)).ownership())?.owned).toBe(true);
    const work = sdkFor(info(WORK.entitlementId)).sdk;
    expect((await (await gatewayFor(work, WORK)).ownership())?.owned).toBe(true);
    expect((await (await gatewayFor(work, ALLE)).ownership())?.owned).toBe(false);
  });

  it("asks for the yearly package of its own offering", async () => {
    const { sdk, getPackage } = sdkFor(info());
    await (await gatewayFor(sdk, WORK)).getPrice();
    expect(getPackage).toHaveBeenCalledWith("arbejdsplads", "$rc_annual");
  });
});

describe("the decks of the workplace pack", () => {
  const all = workDecks.flatMap((d) => d.questions);

  it("are kept out of the shared decks, which are free on the website and mixed into every pool", () => {
    const shared = new Set([...categories.map((c) => c.id), ...FREE_DECK_IDS, ...LOCKED_DECK_IDS]);
    for (const d of workDecks) expect(shared.has(d.id), d.id).toBe(false);
  });

  it("have 30 cards each, with unique ids and texts that no other deck has", () => {
    const others = categories.flatMap((c) => c.questions);
    expect(new Set([...others, ...all].map((q) => q.id)).size).toBe(others.length + all.length);
    const texts = new Set(others.map((q) => q.text.toLowerCase()));
    for (const q of all) expect(texts.has(q.text.toLowerCase()), q.text).toBe(false);
    expect(new Set(all.map((q) => q.text)).size).toBe(all.length);
    for (const d of workDecks) {
      expect(d.questions, d.id).toHaveLength(30);
      expect(new Set(d.questions.map((q) => q.depth)).size, d.id).toBe(3);
      expect(decks[d.id], d.id).toBeDefined();
    }
  });

  it("end with the card that rounds off the meeting, and only there", () => {
    for (const d of workDecks) {
      expect(d.questions.filter((q) => q.text.startsWith("Rund af:")).map((q) => q.id), d.id).toEqual([d.questions.at(-1)!.id]);
    }
  });

  it("never ask about illness, diagnoses, pay or private life: people answer in front of their manager", () => {
    for (const q of all) expect(q.text, q.id).not.toMatch(/syg|diagnose|stress|depression|medicin|gravid|\bløn|skilsmisse|kæreste|ægtefælle|alkohol|religion/i);
  });
});
