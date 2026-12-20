import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { track, umamiTrack } from "./track";

describe("track", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    delete window.umami;
  });

  it("sends the event and the platform to Umami", () => {
    const umami = vi.fn();
    window.umami = { track: umami };
    track("spil_startet", { kategori: "par" });
    expect(umami).toHaveBeenCalledWith("spil_startet", { kategori: "par", platform: "web" });
  });

  it("retries Umami until the script has loaded", () => {
    const umami = vi.fn();
    umamiTrack("e", { a: 1 });
    vi.advanceTimersByTime(2000);
    expect(umami).not.toHaveBeenCalled();
    window.umami = { track: umami };
    vi.advanceTimersByTime(500);
    expect(umami).toHaveBeenCalledWith("e", { a: 1 });
  });

  it("gives up after 15 s", () => {
    umamiTrack("e");
    vi.advanceTimersByTime(20000);
    const umami = vi.fn();
    window.umami = { track: umami };
    vi.advanceTimersByTime(5000);
    expect(umami).not.toHaveBeenCalled();
  });

  it("never throws when Umami fails", () => {
    window.umami = { track: () => { throw new Error("x"); } };
    expect(() => track("e")).not.toThrow();
  });

  it("does nothing when Umami never loads (ad blocker)", () => {
    expect(() => track("e")).not.toThrow();
    expect(() => vi.advanceTimersByTime(20000)).not.toThrow();
  });
});
