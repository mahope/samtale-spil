import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { publish } from "@/feed/store";
import { PlayDeck } from "@/intl/PlayDeck";
import { iap } from "@/locale/iap";

vi.mock("@/lib/platform", () => ({ isNative: () => true }));
vi.mock("@/purchases/runtime", () => {
  const state = { selling: true, owned: false, legacy: false };
  return {
    getPurchaseStore: () => ({ getState: () => state, subscribe: () => () => {} }),
    currentUnlocks: () => state,
    startPurchases: vi.fn(),
  };
});

it("waits for local verification before showing a bundled free deck that is now paid", () => {
  vi.stubEnv("APP_BUILD", "1");
  try {
    const questions = [{ id: "a", categoryId: "familie", text: "Card A", depth: "let" as const }];
    render(<PlayDeck deckId="familie" name="Family" sharePath="/" questions={questions} />);
    expect(screen.queryByText("Card A")).toBeNull();
    act(() => publish([{
      id: "familie", name: "Family", group: "par", description: "Together", access: "alle",
      color: "familie", hash: "def", addedAt: null, questions,
    }]));
    expect(screen.getByText(iap.locked.title("Family"))).toBeTruthy();
    expect(screen.queryByText("Card A")).toBeNull();
    act(() => publish([]));
    expect(screen.getByText("Card A")).toBeTruthy();
  } finally {
    vi.unstubAllEnvs();
  }
});
