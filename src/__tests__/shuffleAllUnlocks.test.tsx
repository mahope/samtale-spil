import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { STORAGE_KEYS } from "@/constants";

const h = vi.hoisted(() => ({
  state: { selling: true, owned: false, legacy: false },
  listeners: new Set<() => void>(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("@/utils/track", () => ({ track: vi.fn(), platform: () => "web" }));
vi.mock("motion/react", async (original) => ({
  ...(await original<typeof import("motion/react")>()),
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/purchases/runtime", () => {
  const store = {
    getState: () => h.state,
    subscribe: (fn: () => void) => {
      h.listeners.add(fn);
      return () => h.listeners.delete(fn);
    },
  };
  return { currentUnlocks: () => h.state, startPurchases: vi.fn(), getPurchaseStore: () => store };
});

import { categories, playableCategories } from "@/data/categories";
import ShuffleAllClient from "@/app/spil/shuffle-all/ShuffleAllClient";

const settle = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("shuffle all counts every deck once the purchase is known, also when that is after it opened", async () => {
  const free = playableCategories().flatMap((c) => c.questions);
  expect(free.length).toBeLessThan(categories.flatMap((c) => c.questions).length);
  const answeredIds = free.slice(1).map((q) => q.id);
  localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify({ "shuffle-all": { answeredIds, lastPlayed: 1 } }));
  render(<ShuffleAllClient />);
  await settle(100);

  await act(async () => {
    h.state = { selling: true, owned: true, legacy: false };
    h.listeners.forEach((fn) => fn());
  });
  // The last free card, but the paid decks are still unplayed
  fireEvent.click(screen.getByRole("button", { name: "Næste kort" }));
  await settle(300);
  expect(screen.queryByText("Hele bunken er spillet")).toBeNull();
});
