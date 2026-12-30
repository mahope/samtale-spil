/**
 * Records one answer with the browser's own MediaRecorder. No React and no network here: the screen
 * subscribes to the state, and nothing leaves this class except the take the person has seen.
 */
import { MAX_BYTES, MEDIA_LIMITS, type MediaKind } from "../core/limits.ts";

/**
 * The one format every phone can play: MP4 with H.264 and AAC. The answer is locked on the way, so nobody
 * can convert it for the other person afterwards. Opus sound is left out because iPhones before 18.4 cannot
 * be counted on to play it, and plain "video/mp4" because Chrome may then choose VP9 or AV1. Without any of
 * these the screen offers sound or text before anything is recorded.
 */
const FORMATS: Record<MediaKind, string[]> = {
  video: [
    "video/mp4;codecs=avc1.42E01F,mp4a.40.2",
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  ],
  audio: ["audio/mp4;codecs=mp4a.40.2"],
};

/** What the browser says it really made. One that names nothing else than MP4 cannot be told apart, and passes */
export const isPlayable = (type: string) => /^(video|audio)\/mp4\b/.test(type) && (/codecs="?([^"]*)/.exec(type)?.[1] ?? "").split(",").every((codec) => /^\s*(avc1\..*|mp4a\.40\..*|)$/i.test(codec));

export const chooseFormat = (kind: MediaKind, supported: (type: string) => boolean) => FORMATS[kind].find(supported) ?? null;

/** Can this browser record something the other person can play? Asked before the choice is offered */
export function canRecord(kind: MediaKind): "yes" | "format" | "unsupported" {
  if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder) return "unsupported";
  return chooseFormat(kind, (type) => MediaRecorder.isTypeSupported(type)) ? "yes" : "format";
}

export type Blocked =
  /** The person or the phone said no */
  | "denied"
  /** No camera or microphone here */
  | "missing"
  /** Another app or tab has it */
  | "busy"
  /** This browser cannot record, often because the link was opened inside a message app */
  | "unsupported"
  /** It can record, but only in a format the other phone may not play */
  | "format"
  | "failed";

export function whyBlocked(error: unknown): Blocked {
  switch ((error as { name?: string } | null)?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
      return "missing";
    case "NotReadableError":
    case "AbortError":
      return "busy";
    case "TypeError":
      return "unsupported";
    default:
      return "failed";
  }
}

export interface Take {
  blob: Blob;
  mime: string;
  seconds: number;
}

/** Why a recording stopped without the person pressing stop */
export type StoppedBy = "limit" | "size" | "interrupted" | null;

export type RecorderState =
  | { phase: "idle" }
  | { phase: "asking" }
  | { phase: "blocked"; why: Blocked }
  | { phase: "ready"; stream: MediaStream }
  /** Turned off because the page was left before a recording */
  | { phase: "resting" }
  | { phase: "recording"; stream: MediaStream; seconds: number }
  | { phase: "review"; take: Take; stoppedBy: StoppedBy }
  /** Under three seconds: there is nothing to look at */
  | { phase: "too-short"; stoppedBy: StoppedBy };

export interface RecorderEnv {
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  MediaRecorder?: typeof MediaRecorder;
  /** Tells when the page is hidden: a call, a locked screen or another app */
  onHidden: (then: () => void) => () => void;
  now: () => number;
}

const browserEnv = (): RecorderEnv => ({
  getUserMedia: navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices),
  MediaRecorder: globalThis.MediaRecorder,
  onHidden: (then) => {
    const check = () => document.visibilityState === "hidden" && then();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pagehide", then);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pagehide", then);
    };
  },
  now: () => performance.now(),
});

/** Silence from the recorder: first we ask it for what it has, then we call it dead */
const STALLED = 5000;
const DEAD = 8000;

/** Portrait 720p: what the limits are worked out from. "ideal", so a simple camera is still good enough */
const CONSTRAINTS: Record<MediaKind, MediaStreamConstraints> = {
  video: {
    video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } },
    audio: { echoCancellation: true, noiseSuppression: true },
  },
  audio: { audio: { echoCancellation: true, noiseSuppression: true } },
};
/** A muted track can come back at once (a notification sound); a call does not */
const MUTE_PATIENCE = 1000;

export class Recorder {
  private state: RecorderState = { phase: "idle" };
  private listeners = new Set<() => void>();
  private stream: MediaStream | null = null;
  private recording: { stop: (by: StoppedBy) => void; drop: () => void } | null = null;
  /** Counts the times we asked, so a late answer to an old question is thrown away */
  private turn = 0;
  private stopWatching: (() => void) | null = null;

  constructor(
    readonly kind: MediaKind,
    private readonly env: RecorderEnv = browserEnv()
  ) {}

  getState = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  private set(state: RecorderState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }

  /** Asks for camera and microphone. Has to come from a tap, so the browser's question makes sense */
  async ask() {
    if (this.state.phase === "asking" || this.recording) return;
    const turn = ++this.turn;
    const { getUserMedia, MediaRecorder: Media } = this.env;
    if (!getUserMedia || !Media) return this.set({ phase: "blocked", why: "unsupported" });
    if (!chooseFormat(this.kind, (type) => Media.isTypeSupported(type))) return this.set({ phase: "blocked", why: "format" });
    this.set({ phase: "asking" });
    this.release();
    try {
      const stream = await getUserMedia(CONSTRAINTS[this.kind]);
      // Left the screen while the browser was asking: the camera light must not stay on
      if (turn !== this.turn) return stream.getTracks().forEach((track) => track.stop());
      this.stream = stream;
      this.stopWatching = this.env.onHidden(() => this.lose({ phase: "resting" }));
      for (const track of stream.getTracks()) track.onended = () => this.lose({ phase: "blocked", why: "busy" });
      this.set({ phase: "ready", stream });
    } catch (error) {
      if (turn === this.turn) this.set({ phase: "blocked", why: whyBlocked(error) });
    }
  }

  private lose(state: RecorderState) {
    this.release();
    this.set(state);
  }

  start() {
    const stream = this.stream;
    const Media = this.env.MediaRecorder!;
    if (this.state.phase !== "ready" || this.recording || !stream) return;
    const mimeType = chooseFormat(this.kind, (type) => Media.isTypeSupported(type))!;
    let media: MediaRecorder;
    try {
      media = new Media(stream, { mimeType, videoBitsPerSecond: 2_500_000, audioBitsPerSecond: 128_000 });
    } catch {
      this.release();
      return this.set({ phase: "blocked", why: "failed" });
    }

    // Set when the browser says that it records. Until then the screen does not say so either
    let began: number | null = null;
    let heard = this.env.now();
    let asked = false;
    const seconds = () => (began === null ? 0 : (this.env.now() - began) / 1000);
    const pieces: Blob[] = [];
    let bytes = 0;
    let largest = 0;
    let stoppedBy: StoppedBy | undefined;
    let length = 0;
    let dropped = false;
    let dead = false;
    let muted: ReturnType<typeof setTimeout> | undefined;

    const stop = (by: StoppedBy) => {
      if (stoppedBy !== undefined) return;
      stoppedBy = by;
      length = Math.min(seconds(), MEDIA_LIMITS[this.kind].maxSeconds);
      if (media.state === "inactive") finish();
      else media.stop();
    };
    const finish = () => {
      if (!this.recording) return;
      // The browser stopped by itself: the camera was taken away
      if (stoppedBy === undefined) {
        stoppedBy = "interrupted";
        length = seconds();
      }
      clearInterval(clock);
      clearTimeout(muted);
      this.recording = null;
      // The camera is off while the person looks at the take
      this.release();
      if (dropped) return;
      if (dead) return this.set({ phase: "blocked", why: "failed" });
      // It said yes to one format and made another: better here than on the other person's phone
      if (!isPlayable(media.mimeType || mimeType)) return this.set({ phase: "blocked", why: "format" });
      const mime = (media.mimeType || mimeType).split(";")[0];
      const take = { blob: new Blob(pieces, { type: mime }), mime, seconds: length };
      this.set(length < MEDIA_LIMITS[this.kind].minSeconds || !take.blob.size ? { phase: "too-short", stoppedBy } : { phase: "review", take, stoppedBy });
    };

    media.ondataavailable = ({ data }) => {
      if (!data.size) return;
      heard = this.env.now();
      asked = false;
      pieces.push(data);
      bytes += data.size;
      largest = Math.max(largest, data.size);
      // Room for one more piece while we decide, and for the one that comes after we ask it to stop
      if (bytes + 2 * largest > MAX_BYTES) stop("size");
    };
    media.onstop = finish;
    media.onerror = () => stop("interrupted");
    this.stopWatching?.();
    this.stopWatching = this.env.onHidden(() => stop("interrupted"));
    for (const track of stream.getTracks()) {
      track.onended = () => stop("interrupted");
      track.onmute = () => {
        clearTimeout(muted);
        muted = setTimeout(() => stop("interrupted"), MUTE_PATIENCE);
      };
      track.onunmute = () => clearTimeout(muted);
    }
    const clock = setInterval(() => {
      if (stoppedBy !== undefined) return;
      const silence = this.env.now() - heard;
      if (silence > DEAD) {
        dead = !pieces.length;
        return stop("interrupted");
      }
      if (began === null) return;
      if (silence > STALLED && !asked) {
        asked = true;
        media.requestData();
      }
      const s = seconds();
      if (s >= MEDIA_LIMITS[this.kind].maxSeconds) stop("limit");
      else this.set({ phase: "recording", stream, seconds: s });
    }, 200);

    this.recording = {
      stop,
      drop: () => {
        dropped = true;
        stop(null);
        finish();
      },
    };
    // In pieces, so an interruption keeps what came before it
    media.onstart = () => {
      if (stoppedBy !== undefined) return;
      began = heard = this.env.now();
      this.set({ phase: "recording", stream, seconds: 0 });
    };
    try {
      media.start(1000);
    } catch {
      // The camera went away between "ready" and the press
      dead = true;
      stop("interrupted");
    }
  }

  stop() {
    this.recording?.stop(null);
  }

  /** Leaves nothing running and nothing kept */
  close() {
    this.turn++;
    this.recording?.drop();
    this.release();
    this.set({ phase: "idle" });
  }

  private release() {
    for (const track of this.stream?.getTracks() ?? []) {
      track.onended = track.onmute = track.onunmute = null;
      track.stop();
    }
    this.stream = null;
    this.stopWatching?.();
    this.stopWatching = null;
  }
}
