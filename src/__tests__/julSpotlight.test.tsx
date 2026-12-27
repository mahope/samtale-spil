import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { JulSpotlight } from "@/components/JulSpotlight";

const props = {
  buildKey: "2026-06-01",
  title: "Juleaften",
  text: "To gratis bunker",
  decks: [
    { deckId: "juleaften-boern", href: "/spil/juleaften-boern/", name: "Juleaften med børn", text: "Til børn", play: "Spil" },
    { deckId: "juleaften-uden-boern", href: "/spil/juleaften-uden-boern/", name: "Juleaften uden børn", text: "Til voksne", play: "Spil" },
  ],
};

describe("the Juleaften spotlight", () => {
  for (const variant of ["site", "app"] as const) {
    it(`is shown 21/12 to 25/12 in the ${variant} variant, with a link to each deck`, () => {
      for (const today of ["2026-12-21", "2026-12-23", "2026-12-24", "2026-12-25"]) {
        const { container, unmount } = render(<JulSpotlight {...props} variant={variant} today={today} />);
        expect(container.querySelector("[data-jul-spotlight]"), today).not.toBeNull();
        const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
        expect(hrefs.some((h) => h?.includes("/spil/juleaften-boern")), today).toBe(true);
        expect(hrefs.some((h) => h?.includes("/spil/juleaften-uden-boern")), today).toBe(true);
        expect(container.textContent).toContain("Juleaften med børn");
        unmount();
      }
    });

    it(`is gone before 21/12 and from 26/12 in the ${variant} variant`, () => {
      for (const today of ["2026-12-20", "2026-12-26", "2027-01-02", "2026-07-01"]) {
        const { container, unmount } = render(<JulSpotlight {...props} variant={variant} today={today} />);
        expect(container.querySelector("[data-jul-spotlight]"), today).toBeNull();
        expect(container.textContent, today).toBe("");
        unmount();
      }
    });
  }
});
