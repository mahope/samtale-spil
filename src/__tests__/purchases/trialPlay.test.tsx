import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ui } from "@/locale/ui";
import { iap } from "@/locale/iap";
import { IAP_TRIAL_KEY } from "@/purchases/products";
import type { Question } from "@/types";

const h = vi.hoisted(() => ({ locked: true, push: vi.fn(), tracked: [] as [string, unknown][] }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: h.push, back: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/utils/track", () => ({ track: (event: string, props: unknown) => void h.tracked.push([event, props]), platform: () => "ios" }));
vi.mock("@/purchases/access", async (original) => {
  const real = await original<typeof import("@/purchases/access")>();
  return { ...real, useIsDeckLocked: () => () => h.locked };
});

import { PlayDeck } from "@/intl/PlayDeck";

const questions: Question[] = Array.from({ length: 8 }, (_, i) => ({ id: `q${i}`, categoryId: "intimitet", text: `Question number ${i}`, depth: "let" as const }));
const deck = () => <PlayDeck deckId="intimitet" name="Intimacy" sharePath="/x/" questions={questions} jokers={false} />;

const card = () => screen.getByRole("button", { name: ui.card.flip });
const next = () => screen.getByRole("button", { name: ui.play.next });

/** Turns the card face up and goes on, `times` times */
async function playCards(times: number) {
  for (let i = 0; i < times; i++) {
    fireEvent.click(await screen.findByRole("button", { name: ui.card.flip }));
    fireEvent.click(next());
  }
}

describe("trying three cards of a locked deck (apps)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    h.push.mockClear();
    h.tracked.length = 0;
    h.locked = true;
    vi.stubEnv("APP_BUILD", "1");
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it("lets the first three cards be turned, then sends the next press to the purchase screen", async () => {
    render(deck());
    await playCards(3);
    // Three cards turned and gone on twice; the third next-press is the 4th card
    expect(h.push).toHaveBeenCalledTimes(1);
    expect(h.push).toHaveBeenCalledWith("/unlock/?kilde=fjerde-kort");
    expect(JSON.parse(window.localStorage.getItem(IAP_TRIAL_KEY)!).intimitet).toHaveLength(3);
  });

  it("does not send to the purchase screen before the third card has been turned", async () => {
    render(deck());
    await playCards(2);
    expect(h.push).not.toHaveBeenCalled();
    // Two cards turned, one trial card left, and the deck is still on the table
    expect(screen.getByText(iap.trialLeft(1))).toBeTruthy();
    expect(screen.getByRole("button", { name: ui.play.next })).toBeTruthy();
  });

  it("reports the locked deck opened once and each trial card turned, numbered 1 to 3, with the deck only", async () => {
    render(deck());
    await playCards(3);
    expect(h.tracked.filter(([event]) => event === "laast_bunke_aabnet")).toEqual([["laast_bunke_aabnet", { bunke: "intimitet" }]]);
    const trial = h.tracked.filter(([event]) => event === "proevekort_vendt");
    expect(trial).toEqual([
      ["proevekort_vendt", { bunke: "intimitet", nr: 1 }],
      ["proevekort_vendt", { bunke: "intimitet", nr: 2 }],
      ["proevekort_vendt", { bunke: "intimitet", nr: 3 }],
    ]);
  });

  it("shows how many trial cards are left", async () => {
    render(deck());
    expect(screen.getByText(iap.trialLeft(3))).toBeTruthy();
    fireEvent.click(card());
    expect(screen.getByText(iap.trialLeft(2))).toBeTruthy();
  });

  it("shows the lock explanation, not the cards, when the deck is opened again with the trial used up", async () => {
    window.localStorage.setItem(IAP_TRIAL_KEY, JSON.stringify({ intimitet: ["q0", "q1", "q2"] }));
    render(deck());
    expect(screen.queryByRole("button", { name: ui.card.flip })).toBeNull();
    const cta = screen.getByRole("link", { name: iap.locked.cta });
    expect(cta.getAttribute("href")).toMatch(/^\/unlock\/?\?kilde=laast-bunke$/);
  });

  it("does not touch decks that are open (bought, grandfathered, free)", async () => {
    h.locked = false;
    render(deck());
    await playCards(5);
    expect(h.push).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(IAP_TRIAL_KEY)).toBeNull();
    expect(h.tracked.filter(([event]) => event === "proevekort_vendt" || event === "laast_bunke_aabnet")).toEqual([]);
  });

  it("never limits the websites, even if something marks a deck locked there", async () => {
    vi.stubEnv("APP_BUILD", "");
    render(deck());
    await playCards(5);
    expect(h.push).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(IAP_TRIAL_KEY)).toBeNull();
  });
});
