import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const homeLink = async (base: string) => {
  vi.stubEnv("APP_BASE_PATH", base);
  vi.resetModules();
  const { ErrorScreen } = await import("@/components/ErrorScreen");
  render(<ErrorScreen error={new Error("test")} reset={() => {}} />);
  return screen.getByRole("link", { name: "Til forsiden" }).getAttribute("href");
};

describe("ErrorScreen: the way home", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("goes to the front page on the website", async () => {
    expect(await homeLink("")).toBe("/");
  });

  // The app's web server answers "/da/" with the language picker, which may open another language
  it("names the file of the same language in the app", async () => {
    expect(await homeLink("/da")).toBe("/da/index.html");
  });
});
