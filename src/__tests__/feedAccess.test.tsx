import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CategoryPlayClient from "@/app/spil/[categoryId]/CategoryPlayClient";
import { STORAGE_KEYS } from "@/constants";
import type { FeedDeck } from "@/feed/schema";
import { publish, snapshot } from "@/feed/store";
import { PlayDeck } from "@/intl/PlayDeck";
import { iap } from "@/locale/iap";
import { ui } from "@/locale/ui";
import { ALL_OPEN, isDeckLocked } from "@/purchases/entitlements";
import { IAP_TRIAL_KEY } from "@/purchases/products";
import { paywallWithFeed } from "@/purchases/samples";

const h = vi.hoisted(() => ({
  push: vi.fn(),
  query: "",
  tracked: [] as [string, unknown][],
  state: { selling: true, owned: false, legacy: false, ready: true },
}));

vi.mock("@/lib/platform", () => ({ isNative: () => true, tap: () => {} }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(h.query),
  useRouter: () => ({ push: h.push, back: vi.fn(), replace: vi.fn() }),
  notFound: () => {
    throw Error("not found");
  },
}));
vi.mock("@/utils/track", () => ({ track: (event: string, props: unknown) => void h.tracked.push([event, props]), platform: () => "ios" }));
vi.mock("@/purchases/runtime", () => ({
  getPurchaseStore: () => ({ getState: () => h.state, subscribe: () => () => {} }),
  currentUnlocks: () => h.state,
  startPurchases: vi.fn(),
}));

const cards = (deck: string) => Array.from({ length: 8 }, (_, i) => ({ id: `${deck}-${i + 1}`, categoryId: deck, text: `Card ${i}`, depth: "let" as const }));

const feedDeck = (id: string, access: "gratis" | "alle"): FeedDeck => ({
  id,
  name: "Extra",
  group: "par",
  description: "Together",
  access,
  color: "familie",
  hash: "abc",
  addedAt: null,
  questions: cards(id),
});

const NEW_USER = { selling: true, owned: false, legacy: false };

beforeEach(() => {
  window.localStorage.clear();
  h.push.mockClear();
  h.tracked.length = 0;
  h.query = "";
  h.state = { ...NEW_USER, ready: true };
  vi.stubEnv("APP_BUILD", "1");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  publish([]);
});

describe("the lock rule for feed cards", () => {
  it("lets the app's own lists decide, so the feed neither opens a paid deck nor locks a free one", () => {
    publish([feedDeck("intimitet", "gratis"), feedDeck("familie", "alle")]);
    expect(isDeckLocked("intimitet", NEW_USER)).toBe(true);
    expect(isDeckLocked("familie", NEW_USER)).toBe(false);
  });

  it("follows the feed for decks it adds, and keeps everything open for owners, 2.1.x users and websites", () => {
    publish([feedDeck("ekstra", "alle"), feedDeck("gratis-ekstra", "gratis")]);
    expect(isDeckLocked("ekstra", NEW_USER)).toBe(true);
    expect(isDeckLocked("gratis-ekstra", NEW_USER)).toBe(false);
    for (const unlocks of [{ ...NEW_USER, owned: true }, { ...NEW_USER, legacy: true }, ALL_OPEN]) {
      expect(isDeckLocked("ekstra", unlocks)).toBe(false);
      expect(isDeckLocked("intimitet", unlocks)).toBe(false);
    }
  });

  it("lists added and updated decks on the purchase screen on the right side", () => {
    publish([feedDeck("intimitet", "gratis"), feedDeck("ekstra", "alle"), feedDeck("gratis-ekstra", "gratis"), feedDeck("familie", "alle")]);
    expect(paywallWithFeed([{ id: "intimitet", name: "Old name", count: 3 }], 16, snapshot())).toEqual({
      decks: [
        { id: "intimitet", name: "Extra", count: 8 },
        { id: "ekstra", name: "Extra", count: 8 },
      ],
      freeCount: 17,
    });
  });
});

const games = [
  {
    game: "the Danish game",
    paywall: "/laas-op/?kilde=fjerde-kort",
    next: "Næste kort",
    reset: "Bland forfra",
    element: (id: string) => <CategoryPlayClient categoryId={id} />,
  },
  {
    game: "the international game",
    paywall: "/unlock/?kilde=fjerde-kort",
    next: ui.play.next,
    reset: ui.play.reshuffle,
    element: (id: string) => <PlayDeck deckId={id} name="Extra" sharePath="/" questions={cards(id)} jokers={false} />,
  },
];

describe.each(games)("a paid deck from the feed in $game", ({ paywall, next, reset, element }) => {
  const trialIds = () => JSON.parse(window.localStorage.getItem(IAP_TRIAL_KEY) ?? "{}").ekstra ?? [];

  let last: HTMLElement | null = null;
  beforeEach(() => {
    last = null;
  });

  async function turnCard(nr: number) {
    // The card that just left is still on screen while it flies out
    await waitFor(() => expect(last?.isConnected).not.toBe(true));
    const card = await screen.findByRole("button", { name: ui.card.flip });
    last = card;
    fireEvent.click(card);
    expect(trialIds()).toHaveLength(nr);
  }

  async function goOn() {
    const button = screen.getByRole("button", { name: next });
    await waitFor(() => expect(button).toHaveProperty("disabled", false));
    fireEvent.click(button);
  }

  it("gives three trial cards, then the purchase screen", async () => {
    publish([feedDeck("ekstra", "alle")]);
    render(element("ekstra"));
    for (const nr of [1, 2, 3]) {
      await turnCard(nr);
      expect(h.push).not.toHaveBeenCalled();
      await goOn();
    }
    await waitFor(() => expect(h.push).toHaveBeenCalledWith(paywall));
    expect(h.tracked.filter(([event]) => event === "laast_bunke_aabnet")).toEqual([["laast_bunke_aabnet", { bunke: "ekstra" }]]);
    expect(h.tracked.filter(([event]) => event === "proevekort_vendt").map(([, props]) => props)).toEqual(
      [1, 2, 3].map((nr) => ({ bunke: "ekstra", nr }))
    );
  });

  it("does not turn a fourth card after shuffling again", async () => {
    publish([feedDeck("ekstra", "alle")]);
    render(element("ekstra"));
    for (const nr of [1, 2, 3]) {
      await turnCard(nr);
      if (nr < 3) await goOn();
    }
    const tried = trialIds();
    // Shuffle until a card that was not one of the three lies on top
    let turned = false;
    for (let i = 0; i < 30 && !turned; i++) {
      fireEvent.click(screen.getByRole("button", { name: reset }));
      const card = await screen.findByRole("button", { name: ui.card.flip });
      h.push.mockClear();
      fireEvent.click(card);
      turned = h.push.mock.calls.length > 0;
    }
    expect(h.push).toHaveBeenCalledWith(paywall);
    expect(trialIds()).toEqual(tried);
  });

  it("keeps the card on the table when the feed updates the deck mid-game", async () => {
    publish([feedDeck("ekstra", "gratis")]);
    render(element("ekstra"));
    fireEvent.click(await screen.findByRole("button", { name: ui.card.flip }));
    const shown = () => screen.getAllByText(/^Card \d$/).map((node) => node.textContent);
    const before = shown();
    act(() =>
      publish([{ ...feedDeck("ekstra", "gratis"), hash: "def", questions: cards("ekstra").map((q) => ({ ...q, text: "New " + q.id })) }])
    );
    expect(shown()).toEqual(before);
  });

  it("leaves a free feed deck open", async () => {
    publish([feedDeck("ekstra", "gratis")]);
    render(element("ekstra"));
    for (let i = 0; i < 5; i++) {
      fireEvent.click(await screen.findByRole("button", { name: ui.card.flip }));
      await goOn();
    }
    expect(h.push).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(IAP_TRIAL_KEY)).toBeNull();
    expect(screen.queryByText(iap.trialLeft(3))).toBeNull();
  });
});

describe("opening a game", () => {
  it("deals a linked card of a paid deck face down, so it cannot be read without using a trial card", async () => {
    publish([feedDeck("ekstra", "alle")]);
    h.query = "question=ekstra-5";
    render(<CategoryPlayClient categoryId="ekstra" />);
    const card = await screen.findByRole("button", { name: ui.card.flip });
    expect(window.localStorage.getItem(IAP_TRIAL_KEY)).toBeNull();
    fireEvent.click(card);
    expect(JSON.parse(window.localStorage.getItem(IAP_TRIAL_KEY)!).ekstra).toEqual(["ekstra-5"]);
  });

  it("does not list a card of a locked deck skipped face down as seen", async () => {
    publish([feedDeck("ekstra", "alle")]);
    render(<CategoryPlayClient categoryId="ekstra" />);
    await screen.findByRole("button", { name: ui.card.flip });
    fireEvent.click(screen.getByRole("button", { name: "Næste kort" }));
    expect(window.localStorage.getItem(STORAGE_KEYS.QUESTION_HISTORY)).toBeNull();
  });

  it("shows no back link for a feed deck while the saved feed is still being read", () => {
    vi.resetModules();
    return import("@/app/spil/ny/FeedGame").then(({ FeedGame }) => {
      h.query = "id=ekstra";
      render(<FeedGame />);
      expect(screen.queryByRole("link")).toBeNull();
    });
  });

  it("waits for the saved feed before showing a deck, and then shows its cards", () => {
    // A fresh store has not published yet; the other tests here have, so load the modules anew
    vi.resetModules();
    return Promise.all([import("@/intl/PlayDeck"), import("@/feed/store")]).then(([{ PlayDeck: Fresh }, store]) => {
      render(<Fresh deckId="familie" name="Family" sharePath="/" questions={cards("familie")} jokers={false} />);
      expect(screen.queryByRole("button", { name: ui.card.flip })).toBeNull();
      act(() => store.publish([]));
      expect(screen.getByRole("button", { name: ui.card.flip })).toBeTruthy();
    });
  });
});
