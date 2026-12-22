import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ push: vi.fn(), open: null as null | ((e: { url: string }) => void), plugin: async () => {} }));
const router = vi.hoisted(() => ({ push: h.push, replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/platform", () => ({ isNative: () => true }));
vi.mock("@/purchases/access", () => ({ startPurchases: vi.fn() }));
vi.mock("@/lib/review", () => ({ noteAppDay: vi.fn() }));
vi.mock("@capacitor/status-bar", () => ({ StatusBar: { setOverlaysWebView: h.plugin, setBackgroundColor: h.plugin, setStyle: h.plugin }, Style: {} }));
vi.mock("@capacitor/splash-screen", () => ({ SplashScreen: { hide: h.plugin } }));
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: { addListener: async () => ({ remove: h.plugin }) } }));
vi.mock("@capacitor/app", () => ({
  App: {
    addListener: async (event: string, fn: (e: { url: string }) => void) => {
      if (event === "appUrlOpen") h.open = fn;
      return { remove: h.plugin };
    },
  },
}));

/** The app's web server answers a missing file with 404 (Android) or a failed request (iOS) */
const FILES = ["/da/spil/trappen/index.html"];
const has = (url: string) => FILES.includes(url.split("?")[0]);
const servers = {
  Android: async (url: string) => new Response("", { status: has(url) ? 200 : 404 }),
  iOS: async (url: string) => (has(url) ? new Response("") : Promise.reject(new TypeError("Load failed"))),
};

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("APP_BASE_PATH", "/da");
  h.push.mockClear();
  h.open = null;
  const { NativeBoot } = await import("@/components/NativeBoot");
  render(<NativeBoot />);
  await waitFor(() => expect(h.open).not.toBeNull());
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

for (const [name, server] of Object.entries(servers)) {
  it(`${name}: a website link to a game the app has opens it`, async () => {
    vi.stubGlobal("fetch", vi.fn(server));
    h.open!({ url: "https://snakkespil.dk/spil/trappen/?question=x" });
    await waitFor(() => expect(h.push).toHaveBeenCalledWith("/spil/trappen/?question=x"));
  });

  // The chooser and the 18+ deck exist on the website only; the app would end on a page it does not have
  it.each(["https://snakkespil.dk/spil/", "https://snakkespil.dk/spil/voksne/"])(`${name}: %s opens the first tab`, async (url) => {
    vi.stubGlobal("fetch", vi.fn(server));
    h.open!({ url });
    await waitFor(() => expect(h.push).toHaveBeenCalled());
    expect(h.push.mock.calls).toEqual([["/"]]);
  });
}
