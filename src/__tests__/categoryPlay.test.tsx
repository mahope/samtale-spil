import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCategory } from "@/data/categories";
import { IAP_TRIAL_KEY } from "@/purchases/products";
import { ui } from "@/locale/ui";

const h = vi.hoisted(() => ({ locked: false, push: vi.fn() }));
const router = vi.hoisted(() => ({ push: h.push, back: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, useSearchParams: () => new URLSearchParams(), notFound: vi.fn() }));
vi.mock("@/utils/track", () => ({ track: vi.fn(), platform: () => "web" }));
// The old card leaves at once: exit animations never finish under fake timers
vi.mock("motion/react", async (original) => ({
  ...(await original<typeof import("motion/react")>()),
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/purchases/access", async (original) => ({
  ...(await original<typeof import("@/purchases/access")>()),
  useIsDeckLocked: () => () => h.locked,
}));

import CategoryPlayClient from "@/app/spil/[categoryId]/CategoryPlayClient";
import { PlayDeck } from "@/intl/PlayDeck";

const settle = (ms = 1000) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const next = async (ms?: number) => {
  fireEvent.click(screen.getByRole("button", { name: "Næste kort" }));
  await settle(ms);
};
const flip = async () => {
  fireEvent.click(screen.getAllByRole("button", { name: ui.card.flip }).at(-1)!);
  await settle(100);
};

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  h.locked = false;
  h.push.mockClear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("reshuffling a locked deck whose trial cards are used up (apps)", () => {
  const reshuffleAfterTrial = async (reshuffle: string) => {
    for (let i = 0; i < 3; i++) {
      await flip();
      if (i < 2) await next();
    }
    expect(JSON.parse(localStorage.getItem(IAP_TRIAL_KEY)!).intimitet).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: reshuffle }));
    await settle();
  };

  it("opens the purchase screen in the Danish app instead of dealing a fourth card", async () => {
    vi.stubEnv("APP_BUILD", "1");
    h.locked = true;
    render(<CategoryPlayClient categoryId="intimitet" />);
    await settle();
    await reshuffleAfterTrial("Bland forfra");
    expect(h.push).toHaveBeenCalledWith("/laas-op/?kilde=fjerde-kort");
  });

  it("opens the purchase screen in the other languages too", async () => {
    vi.stubEnv("APP_BUILD", "1");
    h.locked = true;
    render(<PlayDeck deckId="intimitet" name="Intimacy" sharePath="/x/" questions={getCategory("intimitet")!.questions} jokers={false} />);
    await settle();
    await reshuffleAfterTrial(ui.play.reshuffle);
    expect(h.push).toHaveBeenCalledWith("/unlock/?kilde=fjerde-kort");
  });
});
