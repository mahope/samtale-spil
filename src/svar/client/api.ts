/** Calls to the server. The address is only the name of the call; everything private is in the body */
import type { AnswerKind } from "../core/limits.ts";
import type { Person, Reason, StateView } from "../server/service.ts";
import type { Sealed } from "./age.ts";

const API = "/api/svar/";
/** Has to stay at or below PIECE_BYTES in server/handler.ts */
const PIECE = 512 * 1024;
type Grants = Partial<Record<"host" | "guest", string>>;

export type CallProblem =
  | Reason
  | "offline"
  | "server-error"
  /** The key does not fit, or the locked key was changed on the way */
  | "wrong-key"
  /** The answer was changed or cut short after it was locked */
  | "changed"
  /** The code cannot be worked out here: the link was made in another browser */
  | "compare-lost"
  | "too-many-links"
  /** This browser no longer has the person's keys */
  | "keys-missing";

export class CallFailed extends Error {
  constructor(
    readonly reason: CallProblem,
    readonly size?: number
  ) {
    super(reason);
    this.name = "CallFailed";
  }
}

async function post(name: string, body: BodyInit, headers: Record<string, string> = {}, signal?: AbortSignal): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${API}${name}`, { method: "POST", body, headers, signal, credentials: "same-origin", cache: "no-store", referrerPolicy: "no-referrer" });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new CallFailed("offline");
  }
  if (response.ok) return response;
  const problem = (await response.json().catch(() => null)) as { reason?: CallProblem; size?: number } | null;
  throw new CallFailed(problem?.reason ?? "server-error", problem?.size);
}

const call = async <T>(name: string, body: object = {}) => (await post(name, JSON.stringify(body), { "content-type": "application/json" })).json() as Promise<T>;

export const api = {
  state: () => call<StateView>("state"),
  start: (person: Person, replace = false) => call("start", { person, replace }),
  invite: (card: string) => call<{ invitation: string; expiresAt: number }>("invite", { card }),
  peek: (invitation: string) => call<{ host: string; expired: boolean; place: "host" | "guest" | "answering" | null; card: string }>("peek", { invitation }),
  question: (invitation: string) => call<{ text: string }>("question", { invitation }),
  join: (invitation: string, person: Person, card: string, replace: boolean) => call("join", { invitation, person, card, replace }),
  reveal: (card: string, nonce: string) => call("reveal", { card, nonce }),
  key: (round: string, whose: "mine" | "theirs") => call<{ grant: string; answer: string }>("key", { round, whose }),
  confirm: (round: string, yes: { card: string; answer?: string; grant?: string }) => call("confirm", { round, ...yes }),
  reject: (round: string) => call("reject", { round }),
  remove: (round: string) => call("remove", { round }),
  stop: () => call("stop"),
  leave: () => call("leave"),
  daily: () => call<{ started: boolean; reason?: string }>("daily"),
  returnLink: (bundle: string) => call<{ returnLink: string }>("return-link", { bundle }),
  keepBundle: (bundle: string) => call("keep-bundle", { bundle }),
  /** Without a bundle somebody was let in since, and the link can only delete and stop */
  peekReturn: (returnLink: string) => call<{ bundle?: string }>("peek-return", { returnLink }),
  arrived: () => call("arrived"),
  useReturnLink: (returnLink: string, replace = false) => call<{ bundle?: string }>("use-return-link", { returnLink, replace }),
  reopenLink: (card: string) => call<{ reopenLink: string }>("reopen-link", { card }),
  peekReopen: (reopenLink: string) => call<{ partner: string; me: string; seat: "host" | "guest"; card: string }>("peek-reopen", { reopenLink }),
  askReopen: (reopenLink: string, card: string, replace: boolean) => call("ask-reopen", { reopenLink, card, replace }),
  /** The key to every answer, locked to this person, so this browser can lock them to the other's new key */
  keysForOther: () => call<{ keys: { round: string; from: "host" | "guest"; answer: string; grant: string }[] }>("keys-for-other"),
  letIn: (card: string, grants: { round: string; from: "host" | "guest"; answer: string; grant: string }[]) => call("let-in", { card, grants }),
  /** Whose place the no is about */
  refuseReopen: (whose: "mine" | "theirs") => call("refuse-reopen", { whose }),
  trustOld: () => call("trust-old"),
  allowAgain: () => call("allow-again"),
};

export interface Draft {
  kind: AnswerKind;
  mime: string;
  blob: Blob;
  seconds: number;
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(timer), reject(signal.reason)), { once: true });
  });

export interface SendOptions {
  onProgress: (part: number) => void;
  onWaiting?: (waiting: boolean) => void;
  signal?: AbortSignal;
  patience?: number;
  /** The link in front of a guest. The server refuses when the login belongs to another */
  invitation?: string;
}

/** The next half megabyte or so of the locked answer, or null at the end */
async function nextPiece(reader: ReadableStreamDefaultReader<Uint8Array>): Promise<Uint8Array<ArrayBuffer> | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  while (size < PIECE) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.byteLength;
  }
  if (!size) return null;
  const piece = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    piece.set(part, at);
    at += part.byteLength;
  }
  return piece;
}

/**
 * Sends one locked answer in pieces. Goes on by itself when the net comes back; "sent" means the server has it all.
 * Only the piece on its way is held, so a long video does not fill the phone's memory.
 */
export async function sendAnswer(round: string, draft: Pick<Draft, "kind" | "seconds">, sealed: Sealed, grants: Grants, { onProgress, onWaiting = () => {}, signal, patience = 10, invitation }: SendOptions) {
  /** Tries again after a lost connection, with longer and longer waits. A refusal is final */
  const steady = async <T>(attempt: () => Promise<T>): Promise<T> => {
    for (let n = 0; ; n++) {
      try {
        const result = await attempt();
        onWaiting(false);
        return result;
      } catch (error) {
        if (!(error instanceof CallFailed) || !["offline", "server-error"].includes(error.reason) || n >= patience) throw error;
        onWaiting(true);
        await wait(Math.min(500 * 2 ** n, 15_000), signal);
      }
    }
  };

  const about = { kind: draft.kind, seconds: draft.seconds, bytes: sealed.size };
  const { ref } = await steady(() => call<{ ref: string }>("begin", { round, about, invitation }));
  const reader = sealed.stream.getReader();
  let at = 0;
  try {
    for (let piece = await nextPiece(reader); piece; piece = await nextPiece(reader)) {
      const from = at;
      const to = from + piece.byteLength;
      while (at < to) {
        const rest = piece.subarray(at - from);
        try {
          const response = await steady(() => post("send", rest, { "x-svar-ref": ref, "x-svar-offset": String(at) }, signal));
          at = ((await response.json()) as { size: number }).size;
        } catch (error) {
          // The server has another part of this piece than we thought: go on from there
          if (!(error instanceof CallFailed) || error.reason !== "wrong-offset" || error.size === undefined || error.size === at || error.size < from || error.size > to) throw error;
          at = error.size;
        }
        onProgress(at / sealed.size);
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
  await steady(() => call("finish", { ref, grants }));
}

/** The locked answer as it comes in */
export async function fetchAnswer(round: string, whose: "mine" | "theirs"): Promise<ReadableStream<Uint8Array>> {
  return (await post("answer", JSON.stringify({ round, whose }), { "content-type": "application/json" })).body!;
}
