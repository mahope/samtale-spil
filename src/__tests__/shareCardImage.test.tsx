import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const native = vi.hoisted(() => ({ on: false }));
const tracked = vi.hoisted(() => [] as [string, unknown][]);
const nativeShared = vi.hoisted(() => [] as unknown[]);
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => native.on, getPlatform: () => (native.on ? "ios" : "web") } }));
vi.mock("@capacitor/share", () => ({ Share: { share: async (o: unknown) => void nativeShared.push(o) } }));
vi.mock("@/utils/track", () => ({ track: (event: string, props: unknown) => void tracked.push([event, props]) }));
const renderCardImage = vi.hoisted(() => vi.fn());
vi.mock("@/lib/cardImage", () => ({ renderCardImage, IMAGE_WIDTH: 1080, IMAGE_HEIGHT: 1350 }));

const { ShareButton } = await import("@/components/ShareButton");

const TEXT = "Hvad gjorde dig glad i dag?";
const file = new File(["x"], "snakkespil-venner.png", { type: "image/png" });
const share = vi.fn();
const clicked: string[] = [];

const open = () => {
  render(<ShareButton text={TEXT} categoryName="Venner" path="/spil/venner/?question=ven-4" card={{ categoryId: "venner", categoryName: "Venner" }} />);
  fireEvent.click(screen.getByRole("button"));
};
const webShare = (files: boolean) => {
  Object.defineProperty(navigator, "share", { configurable: true, value: share });
  Object.defineProperty(navigator, "canShare", { configurable: true, value: () => files });
};

beforeEach(() => {
  native.on = false;
  tracked.length = nativeShared.length = clicked.length = 0;
  share.mockReset().mockResolvedValue(undefined);
  renderCardImage.mockReset().mockResolvedValue(file);
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  URL.createObjectURL = () => "blob:kort";
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { clicked.push(this.download); });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "canShare");
});

describe("Del som billede", () => {
  it("shares the image as a file and counts the deck, never the question", async () => {
    webShare(true);
    open();
    const button = await screen.findByRole("button", { name: "Del som billede" });
    await waitFor(() => expect(button).toHaveProperty("disabled", false));
    fireEvent.click(button);
    await waitFor(() => expect(tracked).toEqual([["Del-billede", { bunke: "venner" }]]));
    expect(share).toHaveBeenCalledWith({ files: [file] });
    expect(clicked).toEqual([]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("downloads the image where the browser cannot share files", async () => {
    webShare(false);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Hent som billede" }));
    await waitFor(() => expect(clicked).toEqual(["snakkespil-venner.png"]));
    expect(share).not.toHaveBeenCalled();
    expect(tracked).toEqual([["Del-billede", { bunke: "venner" }]]);
  });

  it("does not download or count when the person closes the share sheet", async () => {
    webShare(true);
    share.mockRejectedValue(new DOMException("closed", "AbortError"));
    open();
    const button = await screen.findByRole("button", { name: "Del som billede" });
    await waitFor(() => expect(button).toHaveProperty("disabled", false));
    fireEvent.click(button);
    await waitFor(() => expect(share).toHaveBeenCalled());
    await Promise.resolve();
    expect(clicked).toEqual([]);
    expect(tracked).toEqual([]);
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });

  it("downloads the image when the browser refuses to share it", async () => {
    webShare(true);
    share.mockRejectedValue(new DOMException("refused", "NotAllowedError"));
    open();
    const button = await screen.findByRole("button", { name: "Del som billede" });
    await waitFor(() => expect(button).toHaveProperty("disabled", false));
    fireEvent.click(button);
    await waitFor(() => expect(clicked).toEqual(["snakkespil-venner.png"]));
    expect(tracked).toEqual([["Del-billede", { bunke: "venner" }]]);
  });

  it("stays open when sharing as text was cancelled", async () => {
    webShare(true);
    share.mockRejectedValue(new DOMException("closed", "AbortError"));
    open();
    fireEvent.click(screen.getByRole("button", { name: "Del som tekst og link" }));
    await waitFor(() => expect(share).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("dialog")).not.toBeNull();
    expect(tracked).toEqual([]);
  });

  it("still shares text and link from the dialog", async () => {
    webShare(true);
    open();
    fireEvent.click(screen.getByRole("button", { name: "Del som tekst og link" }));
    await waitFor(() => expect(tracked).toEqual([["Del", { måde: "delt" }]]));
    expect(share).toHaveBeenCalledWith({ text: `»${TEXT}« (Venner, Snakkespil)`, url: "https://snakkespil.dk/spil/venner/?question=ven-4" });
  });

  it("offers the text when the image cannot be drawn", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderCardImage.mockRejectedValue(new Error("no canvas"));
    webShare(true);
    open();
    expect((await screen.findByRole("alert")).textContent).toContain("Billedet kunne ikke laves");
    expect(screen.queryByRole("button", { name: "Del som tekst og link" })).not.toBeNull();
  });

  it("opens the app's own share sheet at once, without the image choice", async () => {
    native.on = true;
    open();
    await waitFor(() => expect(nativeShared).toHaveLength(1));
    expect(renderCardImage).not.toHaveBeenCalled();
  });
});
