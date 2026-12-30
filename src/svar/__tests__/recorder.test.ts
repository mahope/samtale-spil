// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_BYTES } from "@/svar/core/limits";
import { Recorder, chooseFormat, isPlayable, whyBlocked, type RecorderEnv } from "@/svar/client/recorder";

class FakeTrack {
  stopped = false;
  onended: (() => void) | null = null;
  onmute: (() => void) | null = null;
  onunmute: (() => void) | null = null;
  stop() {
    this.stopped = true;
  }
}

let tracks: FakeTrack[];
let hide: () => void;
let watching: number;
let media: FakeMedia;
let pieceSize: number;
/** What the fake browser does wrong */
let broken: "start throws" | "never starts" | "no data" | null;
const SAFARI = (type: string) => type.includes("mp4a.40.2");

class FakeMedia {
  static isTypeSupported = SAFARI;
  state = "inactive";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onstart: (() => void) | null = null;
  private timer?: ReturnType<typeof setInterval>;
  mimeType: string;
  constructor(
    readonly stream: unknown,
    options: { mimeType: string }
  ) {
    this.mimeType = options.mimeType;
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    media = this;
  }
  requestData() {
    this.piece();
  }
  private piece = () => broken !== "no data" && this.ondataavailable?.({ data: { size: pieceSize, type: "" } as Blob });
  start(every: number) {
    if (broken === "start throws") throw new DOMException("no", "NotSupportedError");
    if (broken === "never starts") return;
    setTimeout(() => this.onstart?.(), 5);
    this.state = "recording";
    this.timer = setInterval(this.piece, every);
  }
  stop() {
    this.state = "inactive";
    clearInterval(this.timer);
    // The browser hands over the rest a moment later
    setTimeout(() => {
      this.piece();
      this.onstop?.();
    }, 5);
  }
}

const env = (change: Partial<RecorderEnv> = {}): RecorderEnv => ({
  getUserMedia: async () => {
    tracks = [new FakeTrack(), new FakeTrack()];
    return { getTracks: () => tracks } as unknown as MediaStream;
  },
  MediaRecorder: FakeMedia as unknown as typeof MediaRecorder,
  onHidden: (then) => {
    hide = then;
    watching++;
    return () => void watching--;
  },
  now: () => Date.now(),
  ...change,
});

beforeEach(() => {
  vi.useFakeTimers();
  // Fake pieces have a size but no bytes
  vi.stubGlobal(
    "Blob",
    class {
      size: number;
      type: string;
      constructor(parts: { size: number }[], options: { type: string }) {
        this.size = parts.reduce((n, p) => n + p.size, 0);
        this.type = options.type;
      }
    }
  );
  watching = 0;
  pieceSize = 300_000;
  broken = null;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function recording(kind: "video" | "audio" = "video", seconds = 10) {
  const recorder = new Recorder(kind, env());
  await recorder.ask();
  recorder.start();
  await vi.advanceTimersByTimeAsync(seconds * 1000);
  return recorder;
}
const settle = () => vi.advanceTimersByTimeAsync(10);

describe("format", () => {
  it("takes H.264 in MP4 from Safari and Chrome, and never a format old iPhones cannot show", () => {
    expect(chooseFormat("video", SAFARI)).toBe("video/mp4;codecs=avc1.42E01F,mp4a.40.2");
    // Chrome on Linux: H.264, but only Opus sound, which older iPhones may not play
    expect(chooseFormat("video", (t) => t.includes("opus"))).toBeNull();
    expect(chooseFormat("audio", (t) => t.includes("opus"))).toBeNull();
    // Firefox records WebM only; "video/mp4" alone could be AV1
    expect(chooseFormat("video", (t) => t === "video/mp4" || t.includes("webm"))).toBeNull();
    expect(chooseFormat("audio", SAFARI)).toBe("audio/mp4;codecs=mp4a.40.2");
  });
});

describe("permission", () => {
  it.each([
    ["NotAllowedError", "denied"],
    ["NotFoundError", "missing"],
    ["NotReadableError", "busy"],
    ["Whatever", "failed"],
  ] as const)("says why: %s is %s", async (name, why) => {
    const recorder = new Recorder("video", env({ getUserMedia: async () => Promise.reject({ name }) }));
    await recorder.ask();
    expect(recorder.getState()).toEqual({ phase: "blocked", why });
    expect(whyBlocked({ name })).toBe(why);
  });

  it("can ask again after a no", async () => {
    let answer = false;
    const base = env();
    const recorder = new Recorder("audio", env({ getUserMedia: (c) => (answer ? base.getUserMedia!(c) : Promise.reject({ name: "NotAllowedError" })) }));
    await recorder.ask();
    answer = true;
    await recorder.ask();
    expect(recorder.getState().phase).toBe("ready");
  });

  it("tells a browser that cannot record apart from one with the wrong format", async () => {
    const none = new Recorder("video", env({ getUserMedia: undefined }));
    await none.ask();
    expect(none.getState()).toEqual({ phase: "blocked", why: "unsupported" });
    const webm = { isTypeSupported: (t: string) => t.includes("webm") } as unknown as typeof MediaRecorder;
    const firefox = new Recorder("video", env({ MediaRecorder: webm }));
    await firefox.ask();
    expect(firefox.getState()).toEqual({ phase: "blocked", why: "format" });
  });

  it("turns the camera off when the person left while the browser was asking", async () => {
    let answer!: (stream: MediaStream) => void;
    const recorder = new Recorder("video", env({ getUserMedia: () => new Promise((resolve) => (answer = resolve)) }));
    const asked = recorder.ask();
    recorder.close();
    const track = new FakeTrack();
    answer({ getTracks: () => [track] } as unknown as MediaStream);
    await asked;
    expect(track.stopped).toBe(true);
    expect(recorder.getState().phase).toBe("idle");
  });
});

describe("recording", () => {
  it("ends in something to look at, with the camera off", async () => {
    const recorder = await recording();
    recorder.stop();
    await settle();
    expect(recorder.getState()).toMatchObject({ phase: "review", stoppedBy: null, take: { mime: "video/mp4", seconds: expect.closeTo(10, 1) } });
    expect(tracks.every((t) => t.stopped)).toBe(true);
    expect(watching).toBe(0);
  });

  it("stops by itself after two minutes of video and five of sound", async () => {
    const video = await recording("video", 119);
    expect(video.getState().phase).toBe("recording");
    await vi.advanceTimersByTimeAsync(1300);
    expect(video.getState()).toMatchObject({ phase: "review", stoppedBy: "limit", take: { seconds: 120 } });
    pieceSize = 20_000;
    const audio = await recording("audio", 299);
    expect(audio.getState().phase).toBe("recording");
    await vi.advanceTimersByTimeAsync(1300);
    expect(audio.getState()).toMatchObject({ stoppedBy: "limit", take: { seconds: 300 } });
  });

  it("stops before 80 MB, whatever the camera delivers", async () => {
    pieceSize = 1_900_000;
    const recorder = await recording("video", 60);
    const state = recorder.getState();
    expect(state).toMatchObject({ phase: "review", stoppedBy: "size" });
    expect(state.phase === "review" && state.take.blob.size).toBeLessThanOrEqual(MAX_BYTES);
  });

  it.each([
    ["the page is hidden", () => hide()],
    ["the camera is taken away", () => tracks[0].onended!()],
    ["the recorder fails", () => media.onerror!()],
    ["the browser stops the recorder itself", () => media.stop()],
  ])("keeps what came before, and does not go on, when %s", async (_, happens) => {
    const recorder = await recording();
    happens();
    await settle();
    expect(recorder.getState()).toMatchObject({ phase: "review", stoppedBy: "interrupted" });
    expect(tracks.every((t) => t.stopped)).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(recorder.getState().phase).toBe("review");
  });

  it("never shows a recording that is not running", async () => {
    broken = "start throws";
    let recorder = await recording("video", 0);
    expect(recorder.getState()).toEqual({ phase: "blocked", why: "failed" });
    expect(tracks.every((t) => t.stopped)).toBe(true);
    await vi.advanceTimersByTimeAsync(5000);
    expect(recorder.getState().phase).toBe("blocked");
    recorder.close();

    // The clock begins when the browser says that it records, not when we ask
    broken = "never starts";
    recorder = await recording("video", 2);
    expect(recorder.getState().phase).not.toBe("recording");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(recorder.getState()).toEqual({ phase: "blocked", why: "failed" });
    recorder.close();

    broken = "no data";
    recorder = await recording("video", 15);
    expect(recorder.getState()).toEqual({ phase: "blocked", why: "failed" });
    expect(tracks.every((t) => t.stopped)).toBe(true);
    expect(watching).toBe(0);
  });

  it("notices that the camera is taken away before the person presses record", async () => {
    const recorder = new Recorder("video", env());
    await recorder.ask();
    tracks[0].onended!();
    expect(recorder.getState()).toEqual({ phase: "blocked", why: "busy" });
    recorder.start();
    expect(recorder.getState().phase).toBe("blocked");
  });

  it("turns the camera off when the page is hidden before a recording", async () => {
    const recorder = new Recorder("video", env());
    await recorder.ask();
    hide();
    expect(recorder.getState()).toEqual({ phase: "resting" });
    expect(tracks.every((t) => t.stopped)).toBe(true);
    expect(watching).toBe(0);
    await recorder.ask();
    expect(recorder.getState().phase).toBe("ready");
  });

  it("leaves no camera on when it is asked, closed and asked again", async () => {
    const answers: ((stream: MediaStream) => void)[] = [];
    const recorder = new Recorder("video", env({ getUserMedia: () => new Promise((resolve) => answers.push(resolve)) }));
    void recorder.ask();
    recorder.close();
    void recorder.ask();
    const [first, second] = [new FakeTrack(), new FakeTrack()];
    answers[0]({ getTracks: () => [first] } as unknown as MediaStream);
    answers[1]({ getTracks: () => [second] } as unknown as MediaStream);
    await vi.advanceTimersByTimeAsync(1);
    expect(first.stopped).toBe(true);
    expect(second.stopped).toBe(false);
    expect(recorder.getState().phase).toBe("ready");
  });

  it("lets a moment of silence from the phone pass, but not a call", async () => {
    const recorder = await recording();
    tracks[1].onmute!();
    await vi.advanceTimersByTimeAsync(500);
    tracks[1].onunmute!();
    await vi.advanceTimersByTimeAsync(3000);
    expect(recorder.getState().phase).toBe("recording");
    tracks[1].onmute!();
    await vi.advanceTimersByTimeAsync(1100);
    expect(recorder.getState()).toMatchObject({ phase: "review", stoppedBy: "interrupted" });
  });

  it("says when there is too little to use", async () => {
    const recorder = await recording("video", 2);
    recorder.stop();
    await settle();
    expect(recorder.getState()).toEqual({ phase: "too-short", stoppedBy: null });
    await recorder.ask();
    expect(recorder.getState().phase).toBe("ready");
  });

  it("keeps nothing when the person leaves in the middle", async () => {
    const recorder = await recording();
    recorder.close();
    await settle();
    expect(recorder.getState()).toEqual({ phase: "idle" });
    expect(tracks.every((t) => t.stopped)).toBe(true);
    expect(watching).toBe(0);
  });
});

describe("what the browser really made", () => {
  it.each([
    ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", true],
    ['video/mp4; codecs="avc1.42000a, mp4a.40.2"', true],
    ["audio/mp4", true],
    ["video/mp4;codecs=avc1.42E01F,opus", false],
    ["video/mp4;codecs=vp09.00.10.08,mp4a.40.2", false],
    ["video/webm", false],
  ])("%s: %s", (type, playable) => expect(isPlayable(type)).toBe(playable));

  it("says so when it promised AAC and made Opus, instead of sending it", async () => {
    const recorder = new Recorder("audio", env());
    await recorder.ask();
    recorder.start();
    media.mimeType = "audio/mp4;codecs=opus";
    await vi.advanceTimersByTimeAsync(5000);
    recorder.stop();
    await vi.advanceTimersByTimeAsync(100);
    expect(recorder.getState()).toEqual({ phase: "blocked", why: "format" });
  });
});
