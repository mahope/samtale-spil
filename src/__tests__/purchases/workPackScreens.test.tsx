import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INITIAL_WORK_STATE, type WorkPackState } from "@/purchases/workPack";
import { workDecks, workDeckHref } from "@/data/questions/arbejdsplads";

let state: WorkPackState = INITIAL_WORK_STATE;
const buy = vi.fn();
vi.mock("@/purchases/workPackAccess", () => ({
  useWorkPack: () => state,
  getWorkPackStore: () => ({ buy, restore: vi.fn(), loadPrice: vi.fn(), clearNotice: vi.fn() }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }), usePathname: () => "/arbejdsplads/" }));

import { WorkPackPriceNote, WorkPackRow } from "@/app/arbejdsplads/WorkPackRow";
import { WorkPackScreen } from "@/app/arbejdsplads/WorkPackScreen";
import { dealWorkDeck, WorkDeck } from "@/app/spil/arbejdsplads/[bunke]/WorkDeck";

const deck = workDecks[0];
const screenDecks = workDecks.map((d) => ({ id: d.id, name: d.name, description: d.description, count: d.questions.length, href: workDeckHref(d.id), sample: d.questions[0].text }));
// trailingSlash is a build setting, so next/link leaves the slash out in tests
const hrefs = () => screen.queryAllByRole("link").map((a) => a.getAttribute("href")!.replace(/(.)\/$/, "$1"));

afterEach(() => {
  cleanup();
  buy.mockClear();
  state = INITIAL_WORK_STATE;
});

describe("a deck of the workplace pack", () => {
  it("shows the lock and not a single card without the subscription, also when opened by its address", () => {
    const { container } = render(<WorkDeck deckId={deck.id} name={deck.name} questions={deck.questions} />);
    expect(screen.getByRole("heading").textContent).toContain("hører til Arbejdspladspakken");
    expect(hrefs()).toContain("/arbejdsplads");
    for (const q of deck.questions) expect(container.textContent).not.toContain(q.text);
  });

  it("deals the cards with the subscription", () => {
    state = { ...INITIAL_WORK_STATE, active: true };
    const { container } = render(<WorkDeck deckId={deck.id} name={deck.name} questions={deck.questions} />);
    expect(deck.questions.some((q) => container.textContent!.includes(q.text))).toBe(true);
    expect(screen.getByRole("button", { name: "Næste kort" })).toBeTruthy();
  });

  it("shuffles every card in and keeps the closing card last", () => {
    for (let i = 0; i < 20; i++) {
      const pile = dealWorkDeck(deck.questions);
      expect(pile.at(-1)).toBe(deck.questions.at(-1));
      expect(new Set(pile).size).toBe(deck.questions.length);
    }
  });
});

describe("the screen of the workplace pack", () => {
  it("offers the subscription at the store's price, with the renewal terms, and links to no deck", () => {
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true, price: "299,00 kr." };
    const { container } = render(<WorkPackScreen decks={screenDecks} />);
    expect(container.textContent).toContain("299,00 kr. om året");
    expect(container.textContent).toContain("fornyes automatisk");
    expect(screen.getByRole("button", { name: "Gendan køb" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Vilkår for brug" })).toBeTruthy();
    expect(hrefs()).toEqual(["/privatliv"]);
    fireEvent.click(screen.getByRole("button", { name: "Start abonnement" }));
    expect(buy).toHaveBeenCalledOnce();
  });

  it("cannot be bought before the store has given a price", () => {
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true };
    render(<WorkPackScreen decks={screenDecks} />);
    expect(screen.getByRole("button", { name: "Start abonnement" })).toHaveProperty("disabled", true);
  });

  it("links to every deck for a subscriber and offers nothing", () => {
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true, active: true };
    render(<WorkPackScreen decks={screenDecks} />);
    expect(hrefs()).toEqual(workDecks.map((d) => `/spil/arbejdsplads/${d.id}`));
    expect(screen.queryByRole("button", { name: "Start abonnement" })).toBeNull();
  });
});

describe("the row on the Spil and Mere tabs", () => {
  it("is hidden when the store does not have the subscription, but never for a subscriber", () => {
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true, offered: false };
    const { rerender } = render(<WorkPackRow />);
    expect(hrefs()).toEqual([]);
    state = { ...state, active: true };
    rerender(<WorkPackRow />);
    expect(hrefs()).toEqual(["/arbejdsplads"]);
  });

  it("takes the sentence about the subscription with it on the Mere tab", () => {
    const { container, rerender } = render(<WorkPackPriceNote />);
    expect(container.textContent).toContain("Arbejdspladspakken er et abonnement");
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true, offered: false };
    rerender(<WorkPackPriceNote />);
    expect(container.textContent).toBe("");
  });
});
