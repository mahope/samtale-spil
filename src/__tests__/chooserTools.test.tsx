import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ push: vi.fn(), unlocks: { selling: false, owned: false, legacy: false } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: h.push }) }));
vi.mock("@/purchases/runtime", async (original) => ({
  ...(await original<typeof import("@/purchases/runtime")>()),
  currentUnlocks: () => h.unlocks,
}));

import { ChooserTools } from "@/app/spil/ChooserTools";
import { deckIndex } from "@/data/deckIndex";
import { LOCKED_DECK_IDS } from "@/purchases/entitlements";

beforeEach(() => {
  localStorage.clear();
  h.push.mockClear();
  h.unlocks = { selling: false, owned: false, legacy: false };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("search on /spil/", () => {
  it("opens when asked for before the page was idle, and finds cards from the decks", async () => {
    render(<ChooserTools />);
    fireEvent.click(screen.getByRole("button", { name: "Søg i spørgsmål" }));
    const field = await screen.findByPlaceholderText("Søg i alle spørgsmål");
    fireEvent.change(field, { target: { value: "lagde mærke til ved mig" } });
    fireEvent.click(await screen.findByText("Hvad er det første du lagde mærke til ved mig?"));
    expect(h.push).toHaveBeenCalledWith("/spil/parforhold?question=par-1");
  });
});

describe("search that cannot be fetched", () => {
  it("says so instead of doing nothing, and the page still works", async () => {
    vi.resetModules();
    vi.doMock("@/components/SearchOverlay", () => {
      throw new Error("offline");
    });
    const { ChooserTools: Tools } = await import("@/app/spil/ChooserTools");
    render(<Tools />);
    fireEvent.click(screen.getByRole("button", { name: "Søg i spørgsmål" }));
    expect(screen.getByRole("status").textContent).toBe("Henter søgning");
    expect(await screen.findByText(/Søgningen kunne ikke hentes/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Vælg for os" }));
    expect(h.push).toHaveBeenCalledTimes(1);
    vi.doUnmock("@/components/SearchOverlay");
  });
});

describe("Vælg for os", () => {
  const decksPicked = () => {
    render(<ChooserTools />);
    deckIndex.forEach((_, i) => {
      vi.spyOn(Math, "random").mockReturnValue(i / deckIndex.length);
      fireEvent.click(screen.getByRole("button", { name: "Vælg for os" }));
    });
    return new Set(h.push.mock.calls.map(([href]) => /^\/spil\/([a-z0-9-]+)\/$/.exec(href)![1]));
  };

  it("can pick every deck on the website", () => {
    expect(decksPicked().size).toBe(deckIndex.length);
  });

  it("never picks a locked deck in the app", () => {
    h.unlocks = { selling: true, owned: false, legacy: false };
    const picked = decksPicked();
    expect(picked.size).toBe(deckIndex.length - LOCKED_DECK_IDS.length);
    for (const id of LOCKED_DECK_IDS) expect(picked.has(id), id).toBe(false);
  });
});
