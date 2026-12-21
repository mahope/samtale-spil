import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { publish } from "@/feed/store";
import { FeedGame } from "@/app/spil/ny/FeedGame";
import { isNew } from "@/feed/useFeed";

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
