import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { categories } from "@/data/categories";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), replace: vi.fn(), push: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/multiplayer/",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/purchases/access", async (original) => ({
  ...(await original<typeof import("@/purchases/access")>()),
  useIsDeckLocked: () => (id: string) => id === "tak",
}));

import { PassThePhone } from "@/app/multiplayer/PassThePhone";

describe("Send telefonen rundt with a locked deck", () => {
  it.each(["app", "site"] as const)("does not offer it in the %s setup", (variant) => {
    render(<PassThePhone variant={variant} />);
    const offered = screen.getAllByRole("radio").map((r) => (r as HTMLInputElement).value);
    expect(offered).toContain("parforhold");
    expect(categories.some((c) => c.id === "tak")).toBe(true);
    expect(offered).not.toContain("tak");
  });
});
