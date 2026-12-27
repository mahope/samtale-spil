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
const live = vi.hoisted(() => ({ on: true }));
vi.mock("@/purchases/products", async (original) => {
  const real = await original<typeof import("@/purchases/products")>();
  return { ...real, get WORK_PACK_LIVE() { return live.on; } };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }), usePathname: () => "/arbejdsplads/" }));

import ArbejdspladsSkaerm from "@/app/arbejdsplads/page.app";
import ArbejdspladsBunke from "@/app/spil/arbejdsplads/[bunke]/page.app";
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
  live.on = true;
});

describe("a deck of the workplace pack", () => {
  it("shows the lock and not a single card without the purchase, also when opened by its address", () => {
    const { container } = render(<WorkDeck deckId={deck.id} name={deck.name} questions={deck.questions} />);
    expect(screen.getByRole("heading").textContent).toContain("hører til Arbejdspladspakken");
    expect(hrefs()).toContain("/arbejdsplads");
    for (const q of deck.questions) expect(container.textContent).not.toContain(q.text);
  });

  it("deals the cards with the purchase", () => {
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
  it("offers a one-time purchase at the store's price and links to no deck", () => {
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true, price: "49,00 kr." };
    const { container } = render(<WorkPackScreen decks={screenDecks} />);
    expect(container.textContent).toContain("49,00 kr.");
    expect(container.textContent).toContain("Engangskøb. Intet abonnement");
    expect(screen.getByRole("button", { name: "Gendan køb" })).toBeTruthy();
    expect(hrefs()).toEqual(["/privatliv"]);
    fireEvent.click(screen.getByRole("button", { name: "Køb pakken" }));
    expect(buy).toHaveBeenCalledOnce();
  });

  it("cannot be bought before the store has given a price", () => {
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true };
    render(<WorkPackScreen decks={screenDecks} />);
    expect(screen.getByRole("button", { name: "Køb pakken" })).toHaveProperty("disabled", true);
  });

  it("links to every deck for an owner and offers nothing", () => {
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true, active: true };
    render(<WorkPackScreen decks={screenDecks} />);
    expect(hrefs()).toEqual(workDecks.map((d) => `/spil/arbejdsplads/${d.id}`));
    expect(screen.queryByRole("button", { name: "Køb pakken" })).toBeNull();
  });
});

describe("the pack's own addresses while it is switched off", () => {
  it("answer like any unknown screen, also for someone who owns the pack", async () => {
    live.on = false;
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true, active: true, price: "49,00 kr." };
    const pages = [<ArbejdspladsSkaerm key="pack" />, ...(await Promise.all(workDecks.map((d) => ArbejdspladsBunke({ params: Promise.resolve({ bunke: d.id }) }))))];
    expect(pages).toHaveLength(1 + workDecks.length);
    for (const page of pages) {
      const { container, unmount } = render(page);
      expect(container.textContent).toContain("Skærmen findes ikke i appen");
      expect(container.textContent).not.toMatch(/arbejdsplads|kr\./i);
      for (const d of workDecks) expect(container.textContent).not.toContain(d.name);
      unmount();
    }
  });

  it("show the pack when it is switched on", () => {
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true, price: "49,00 kr." };
    const { container } = render(<ArbejdspladsSkaerm />);
    expect(container.textContent).toContain("Arbejdspladspakken");
    expect(screen.getByRole("button", { name: "Køb pakken" })).toBeTruthy();
  });
});

describe("the row on the Spil and Mere tabs", () => {
  it("is hidden when the store does not have the pack, but never for an owner", () => {
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true, offered: false };
    const { rerender } = render(<WorkPackRow />);
    expect(hrefs()).toEqual([]);
    state = { ...state, active: true };
    rerender(<WorkPackRow />);
    expect(hrefs()).toEqual(["/arbejdsplads"]);
  });

  it("takes the sentence about the pack with it on the Mere tab", () => {
    const { container, rerender } = render(<WorkPackPriceNote />);
    expect(container.textContent).toContain("Arbejdspladspakken er et særskilt engangskøb");
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true, offered: false };
    rerender(<WorkPackPriceNote />);
    expect(container.textContent).toBe("");
  });

  it("shows nothing at all while the pack is switched off, even for someone who owns it", () => {
    live.on = false;
    state = { ...INITIAL_WORK_STATE, ready: true, selling: true, active: true, price: "49,00 kr." };
    const { container } = render(
      <>
        <WorkPackRow />
        <WorkPackPriceNote />
      </>
    );
    expect(container.innerHTML).toBe("");
  });
});
