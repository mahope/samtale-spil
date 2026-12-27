import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { categories, getCategory } from "@/data/categories";
import { adultQuestions } from "@/data/questions/voksne";
import { STORAGE_KEYS } from "@/constants";
import { IAP_TRIAL_KEY } from "@/purchases/products";
import { ui } from "@/locale/ui";
import type { Question } from "@/types";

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
import ShuffleAllClient from "@/app/spil/shuffle-all/ShuffleAllClient";
import AdultPlayClient from "@/app/spil/voksne/AdultPlayClient";
import { PlayDeck } from "@/intl/PlayDeck";

const DONE = "Hele bunken er spillet";
const settle = (ms = 1000) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const next = async (ms?: number) => {
  fireEvent.click(screen.getByRole("button", { name: "Næste kort" }));
  await settle(ms);
};
const flip = async () => {
  fireEvent.click(screen.getAllByRole("button", { name: ui.card.flip }).at(-1)!);
  await settle(100);
};
const played = (id: string): string[] => JSON.parse(localStorage.getItem(STORAGE_KEYS.PROGRESS) ?? "{}")[id]?.answeredIds ?? [];
const save = (deck: string, cards: Question[]) =>
  localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify({ [deck]: { answeredIds: cards.map((q) => q.id), lastPlayed: 1 } }));
const onlyDeep = () => localStorage.setItem(STORAGE_KEYS.DIFFICULTY_FILTER, JSON.stringify("dyb"));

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
    render(<CategoryPlayClient category={getCategory("intimitet")!} />);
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

describe("a joker on the table", () => {
  it("is what the next-card key takes away, not the unseen card under it", async () => {
    render(<CategoryPlayClient category={getCategory("parforhold")!} />);
    await settle();
    for (let i = 0; i < 9; i++) await next();
    const before = played("parforhold");
    expect(before).toHaveLength(9);
    expect(screen.getAllByText("Joker").length).toBeGreaterThan(0);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    await settle(3000);
    expect(played("parforhold")).toEqual(before);
    expect(screen.queryByText("Joker")).toBeNull();
  });
});

describe("a deck counts as played through only when every card of the chosen depth is", () => {
  const cases: [string, string, Question[], () => React.ReactElement][] = [
    ["one deck", "parforhold", getCategory("parforhold")!.questions, () => <CategoryPlayClient category={getCategory("parforhold")!} />],
    ["the adult deck", "voksne", adultQuestions, () => <AdultPlayClient />],
    ["all decks mixed", "shuffle-all", categories.flatMap((c) => c.questions), () => <ShuffleAllClient />],
  ];
  for (const [name, id, cards, game] of cases) {
    it(`${name}: light and medium cards do not finish the deep ones`, async () => {
      localStorage.setItem("adult_content_verified", "true");
      localStorage.setItem("adult_verification_date", String(Date.now()));
      const others = cards.filter((q) => q.depth !== "dyb");
      expect(others.length).toBeGreaterThan(cards.length - others.length);
      save(id, others);
      onlyDeep();
      render(game());
      // each act flushes one round of effects: age check, saved progress, celebration
      for (let i = 0; i < 4; i++) await settle(50);
      expect(screen.queryByText(DONE)).toBeNull();
      await next(300);
      expect(screen.queryByText(DONE)).toBeNull();
    });
  }

  it("still celebrates when the last card is played", async () => {
    const cards = getCategory("parforhold")!.questions;
    save("parforhold", cards.slice(1));
    render(<CategoryPlayClient category={getCategory("parforhold")!} />);
    await settle(100);
    expect(screen.queryByText(DONE)).toBeNull();
    await next(300);
    expect(screen.getByText(DONE)).toBeTruthy();
  });
});
