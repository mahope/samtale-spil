import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { LegeListe } from "@/app/lege/[slug]/LegeListe";
import type { LegeSide } from "@/data/lege";

afterEach(cleanup);

const side = (antal: string) =>
  ({ lege: [{ navn: "Leg", antal, tid: "15 min", alder: "Fra 8 år", saadan: ["Start"] }] }) as unknown as LegeSide;

it.each(["4-20", "2"])("writes players after the number %s", (antal) => {
  render(<LegeListe side={side(antal)} />);
  expect(screen.getByText(`${antal} spillere, 15 min, fra 8 år`)).toBeTruthy();
});

it.each(["Hele selskabet", "Alle", "1-3 talere", "4-12 pr. bord"])("leaves %s as it is", (antal) => {
  render(<LegeListe side={side(antal)} />);
  expect(screen.getByText(`${antal}, 15 min, fra 8 år`)).toBeTruthy();
});
