import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NytaarSpotlight } from "@/components/NytaarSpotlight";

const props = { buildKey: "2026-06-01", href: "/spil/nytaar/", title: "Nytårsaften", text: "En bunke til årsskiftet", play: "Spil Nytår" };

describe("the New Year spotlight", () => {
  for (const variant of ["site", "app"] as const) {
    it(`is shown 26/12 to 6/1 in the ${variant} variant, with a link to the deck`, () => {
      for (const today of ["2026-12-26", "2026-12-31", "2027-01-01", "2027-01-06"]) {
        const { container, unmount } = render(<NytaarSpotlight {...props} variant={variant} today={today} />);
        expect(container.querySelector("[data-nytaar-spotlight]"), today).not.toBeNull();
        expect(container.querySelector("a")?.getAttribute("href"), today).toContain("/spil/nytaar/");
        expect(container.textContent).toContain("Nytårsaften");
        unmount();
      }
    });

    it(`is gone on 25/12 and from 7/1 in the ${variant} variant`, () => {
      for (const today of ["2026-12-25", "2027-01-07", "2027-03-15", "2026-07-01"]) {
        const { container, unmount } = render(<NytaarSpotlight {...props} variant={variant} today={today} />);
        expect(container.querySelector("[data-nytaar-spotlight]"), today).toBeNull();
        expect(container.textContent, today).toBe("");
        unmount();
      }
    });
  }
});
