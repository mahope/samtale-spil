import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ALL_OPEN, type Unlocks } from "@/purchases/entitlements";

const h = vi.hoisted(() => ({ unlocks: null as unknown }));
vi.mock("@/purchases/runtime", () => ({ currentUnlocks: () => h.unlocks, getPurchaseStore: () => null, startPurchases: () => {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/spil/trappen/" }));

import { SequenceGame } from "@/components/SequenceGame";
import { closingCards, deckCards } from "@/data/deckCards";
import { ui } from "@/locale/ui";

/** One light card from these decks; with no card to draw the run is over at once */
const run = (unlocks: Unlocks, decks: string[]) => {
  h.unlocks = unlocks;
  render(
    <SequenceGame mode="test" title="Test" deckId="dybe" decks={deckCards(decks)} closing={closingCards()} steps={[{ depth: "let", label: "Kort 1" }]} doneTitle="Ikke flere kort" doneText="" />
  );
  return screen.queryAllByRole("button", { name: ui.card.flip }).length > 0;
};
afterEach(cleanup);

describe("a run of cards (Trappen, Aftensmad) and the purchase in the apps", () => {
  const NEW_USER: Unlocks = { selling: true, owned: false, legacy: false };

  it("draws no card from a paid deck without the purchase", () => {
    expect(run(NEW_USER, ["fortid", "selvindsigt"])).toBe(false);
    expect(screen.getByText("Ikke flere kort")).toBeTruthy();
  });

  it("still draws from the free decks", () => {
    expect(run(NEW_USER, ["fortid", "parforhold"])).toBe(true);
  });

  it("draws from the paid decks for owners, people who had the app before, and on the website", () => {
    for (const unlocks of [{ ...NEW_USER, owned: true }, { ...NEW_USER, legacy: true }, ALL_OPEN]) {
      expect(run(unlocks, ["fortid"])).toBe(true);
      cleanup();
    }
  });
});
