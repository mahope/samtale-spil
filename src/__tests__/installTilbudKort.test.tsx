import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ui } from "@/locale/ui";

const h = vi.hoisted(() => ({ track: vi.fn(), push: vi.fn() }));
const router = vi.hoisted(() => ({ push: h.push, back: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, useSearchParams: () => new URLSearchParams(), notFound: vi.fn() }));
vi.mock("@/utils/track", () => ({ track: h.track, platform: () => "web" }));
// The old card leaves at once: exit animations never finish under jsdom
vi.mock("motion/react", async (original) => ({
  ...(await original<typeof import("motion/react")>()),
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
}));

const TITLE = "Gem Snakkespil på hjemmeskærmen";
const ANDROID = "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const offer = () => screen.queryByRole("region", { name: TITLE });
const sent = () => h.track.mock.calls.filter(([name]) => String(name).startsWith("app_installation"));

/** A fresh page load: the module state (saved event, closed, counted) starts over */
async function load() {
  vi.resetModules();
  const [{ InstallTilbud }, { cardTurned }, { AppNudge }] = await Promise.all([
    import("@/components/InstallTilbud"),
    import("@/lib/appPromo"),
    import("@/components/site/AppNudge"),
  ]);
  return { InstallTilbud, AppNudge, turn: (n: number) => act(() => { for (let i = 0; i < n; i++) cardTurned(); }) };
}

function fireInstallEvent(outcome: "accepted" | "dismissed" = "accepted") {
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: vi.fn(async () => {}),
    userChoice: Promise.resolve({ outcome }),
  });
  act(() => void window.dispatchEvent(event));
  return event;
}

beforeEach(() => {
  h.track.mockClear();
  h.push.mockClear();
  window.sessionStorage.clear();
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ANDROID);
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("InstallTilbud", () => {
  it("shows on the third card, without taking focus, and is counted once across decks", async () => {
    const { InstallTilbud, turn } = await load();
    expect(fireInstallEvent().defaultPrevented).toBe(true);
    const first = render(<InstallTilbud />);
    turn(2);
    expect(offer()).toBeNull();
    turn(1);
    expect(offer()).not.toBeNull();
    expect(document.activeElement).toBe(document.body);
    expect(screen.queryByRole("dialog")).toBeNull();
    first.unmount();
    render(<InstallTilbud />); // the next deck
    expect(offer()).not.toBeNull();
    expect(sent()).toEqual([["app_installation_vist", { enhed: "android" }]]);
  });

  it("counts it only once it has scrolled into view", async () => {
    let seen: (visible: boolean) => void = () => {};
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        seen = (isIntersecting) => callback([{ isIntersecting }]);
      }
      observe() {}
      disconnect() {}
    });
    const { InstallTilbud, turn } = await load();
    fireInstallEvent();
    render(<InstallTilbud />);
    turn(3);
    seen(false);
    expect(sent()).toEqual([]);
    seen(true);
    seen(true);
    expect(sent()).toEqual([["app_installation_vist", { enhed: "android" }]]);
    vi.unstubAllGlobals();
  });

  it("opens the browser's dialog, and goes away without a pause when the answer is yes", async () => {
    const { InstallTilbud, turn } = await load();
    const event = fireInstallEvent("accepted");
    render(<InstallTilbud />);
    turn(3);
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Gem" })));
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(offer()).toBeNull();
    expect(sent().map(([name]) => name)).toEqual(["app_installation_vist", "app_installation_klik"]);
    expect(window.localStorage.getItem("samtale-spil-install-dismissed")).toBeNull();
  });

  it("counts a no in the browser's own dialog as dismissed", async () => {
    const { InstallTilbud, turn } = await load();
    fireInstallEvent("dismissed");
    render(<InstallTilbud />);
    turn(3);
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Gem" })));
    expect(offer()).toBeNull();
    expect(sent().at(-1)).toEqual(["app_installation_afvist", { enhed: "android", kilde: "browser" }]);
    expect(window.localStorage.getItem("samtale-spil-install-dismissed")).not.toBeNull();
  });

  it("explains the share menu in iOS Safari, with only a way to close it", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE);
    const { InstallTilbud, turn } = await load();
    render(<InstallTilbud />);
    turn(3);
    expect(screen.getByText(/Føj til hjemmeskærm/)).not.toBeNull();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Ikke nu"]);
  });

  it("leaves Chrome on a computer alone", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0 Safari/537.36");
    const { InstallTilbud, turn } = await load();
    expect(fireInstallEvent().defaultPrevented).toBe(false);
    render(<InstallTilbud />);
    turn(3);
    expect(offer()).toBeNull();
  });

  it("closes for the visit even when localStorage throws", async () => {
    const { InstallTilbud, turn } = await load();
    fireInstallEvent();
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    const first = render(<InstallTilbud />);
    turn(3);
    fireEvent.click(screen.getByRole("button", { name: "Ikke nu" }));
    expect(offer()).toBeNull();
    first.unmount();
    render(<InstallTilbud />);
    expect(offer()).toBeNull();
  });

  it("is never on the screen together with the box after ten cards", async () => {
    const { InstallTilbud, AppNudge, turn } = await load();
    fireInstallEvent();
    render(<><InstallTilbud /><AppNudge /></>);
    turn(9);
    expect(offer()).not.toBeNull();
    expect(screen.queryByText("Få kortene i appen")).toBeNull();
    turn(1);
    expect(screen.queryByText("Få kortene i appen")).not.toBeNull();
    expect(offer()).toBeNull();
  });

  it("does not exist in an app build, not even in iOS Safari after three cards", async () => {
    vi.stubEnv("APP_BUILD", "1");
    const listen = vi.spyOn(window, "addEventListener");
    const { InstallTilbud, turn } = await load();
    expect(listen.mock.calls.map(([type]) => type)).not.toContain("beforeinstallprompt");
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE);
    const { container } = render(<InstallTilbud />);
    turn(3);
    expect(container.innerHTML).toBe("");
    expect(sent()).toEqual([]);
  });
});

describe("on the game screens", () => {
  const games: [string, () => Promise<React.ReactElement>][] = [
    ["Danish", async () => {
      const { default: CategoryPlayClient } = await import("@/app/spil/[categoryId]/CategoryPlayClient");
      return <CategoryPlayClient categoryId="parforhold" />;
    }],
    ["international", async () => {
      const [{ PlayDeck }, { getCategory }] = await Promise.all([import("@/intl/PlayDeck"), import("@/data/categories")]);
      return <PlayDeck deckId="parforhold" name="Couples" sharePath="/x/" questions={getCategory("parforhold")!.questions} jokers={false} />;
    }],
  ];
  it.each(games)("%s: turning a third card shows it, and Space and Escape on it stay out of the game", async (_name, game) => {
    vi.resetModules();
    window.sessionStorage.setItem("samtale-spil-app-nudge-kort", "2"); // two cards in another deck
    const element = await game();
    fireInstallEvent();
    render(element);
    const card = await screen.findByRole("button", { name: ui.card.flip });
    expect(offer()).toBeNull();
    fireEvent.click(card);
    expect(offer()).not.toBeNull();
    const later = screen.getByRole("button", { name: "Ikke nu" });
    // not cancelled, so the browser presses the button instead of the game turning the card
    expect(fireEvent.keyDown(later, { key: " " })).toBe(true);
    fireEvent.keyDown(later, { key: "Escape" });
    expect(offer()).toBeNull();
    expect(h.push).not.toHaveBeenCalled();
  });
});
