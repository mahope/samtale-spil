import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { publish } from "@/feed/store";
import { FeedGame } from "@/app/spil/ny/FeedGame";
import { isNew } from "@/feed/useFeed";
import { PlayDeck } from "@/intl/PlayDeck";
import { STORAGE_KEYS } from "@/constants";
import { ui } from "@/locale/ui";
import { DailyCard } from "@/app/daily-question/DailyCard";
import { englishReminderCard } from "@/intl/app/reminders";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("id=ekstra&question=extra-1"),
  useRouter: () => ({ push: vi.fn() }),
  notFound: () => {
    throw Error("not found");
  },
}));

it("plays an unexported deck by id in the Danish game", async () => {
  publish([
    {
      id: "ekstra",
      name: "Ekstra",
      group: "par",
      description: "Til os",
      access: "gratis",
      color: "familie",
      hash: "abc",
      addedAt: null,
      questions: [{ id: "extra-1", categoryId: "ekstra", text: "Hvor mødes vi?", depth: "let" }],
    },
  ]);
  render(<FeedGame />);
  expect(await screen.findByText("Hvor mødes vi?")).toBeTruthy();
});
it("shows new decks for exactly two weeks", () => {
  expect(isNew("2026-12-01", Date.parse("2026-12-14T23:59Z"))).toBe(true);
  expect(isNew("2026-12-01", Date.parse("2026-12-15T00:00Z"))).toBe(false);
});

it("resumes only unanswered international cards and clears saved progress on reset", () => {
  vi.stubEnv("APP_BUILD", "1");
  try {
    publish([]);
    const questions = ["a", "b", "c"].map(id => ({ id, categoryId: "familie", text: "Card " + id, depth: "let" as const }));
    localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify({ familie: { answeredIds: ["a", "removed", "b"] } }));
    render(<PlayDeck deckId="familie" name="Family" sharePath="/" questions={questions} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("2");
    expect(screen.getByText("Card c")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: ui.play.reshuffle }));
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.PROGRESS)!)).not.toHaveProperty("familie");
  } finally {
    vi.unstubAllEnvs();
  }
});

it("replaces the full international daily pool for the screen and reminders", () => {
  const q = { id: "old", categoryId: "familie", text: "Old text", depth: "let" as const };
  publish([{
    id: "familie", name: "Family", group: "par", description: "Together", access: "gratis",
    color: "familie", hash: "def", addedAt: null,
    questions: [{ ...q, depth: "dyb" }, { ...q, id: "new", text: "New text" }],
  }]);
  render(<DailyCard app buildKey="2026-12-01" pool={[{ q, deck: { name: "Family", slug: "family" } }]} />);
  expect(screen.queryAllByText(/New text/).length).toBeGreaterThan(0);
  expect(englishReminderCard(new Date(), "dag", [{ ...q, deck: q.categoryId }])).toMatchObject({
    body: "New text", url: expect.stringContaining("?card=new"),
  });
});
