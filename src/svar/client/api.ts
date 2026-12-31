/** Calls to the server. The address is only the name of the call; everything private is in the body */
import type { AnswerKind } from "../core/limits.ts";
import type { Person, Reason, StateView } from "../server/service.ts";
import type { AnswerInfo, AnswerLock } from "../vault.ts";

const API = "/api/svar/";
/** Has to stay at or below PIECE_BYTES in server/handler.ts */
const PIECE = 512 * 1024;

export type CallProblem = Reason | "offline" | "server-error";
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
  start: (person: Person) => call("start", { person }),
  invite: () => call<{ invitation: string; expiresAt: number }>("invite"),
  peek: (invitation: string) => call<{ host: string; expired: boolean; place: "host" | "guest" | "answering" | null }>("peek", { invitation }),
  question: (invitation: string) => call<{ text: string }>("question", { invitation }),
  join: (invitation: string, person: Person, replace: boolean) => call("join", { invitation, person, replace }),
  confirm: (round: string) => call("confirm", { round }),
  reject: (round: string) => call("reject", { round }),
  remove: (round: string) => call("remove", { round }),
  stop: () => call("stop"),
  daily: () => call<{ started: boolean; reason?: string }>("daily"),
  returnLink: () => call<{ returnLink: string }>("return-link"),
  useReturnLink: (returnLink: string, replace = false) => call("use-return-link", { returnLink, replace }),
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

/** Sends one answer in pieces. Goes on by itself when the net comes back; "sent" means the server has it all */
export async function sendAnswer(
  round: string,
  draft: Draft,
  lock: AnswerLock,
  { onProgress, onWaiting = () => {}, signal, patience = 10, invitation }: { onProgress: (part: number) => void; /** The link in front of a guest. The server refuses when the login belongs to another */ invitation?: string; onWaiting?: (waiting: boolean) => void; signal?: AbortSignal; patience?: number }
) {
  const info: AnswerInfo = { ref: "", kind: draft.kind, mime: draft.mime };
  const sealed = await lock.seal(draft.blob, info);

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

  const about = { kind: draft.kind, mime: draft.mime, seconds: draft.seconds, bytes: sealed.size, scheme: lock.scheme };
  const { ref } = await steady(() => call<{ ref: string }>("begin", { round, about, invitation }));
  let at = 0;
  while (at < sealed.size) {
    const piece = sealed.slice(at, at + PIECE);
    try {
      const response = await steady(() => post("send", piece, { "x-svar-ref": ref, "x-svar-offset": String(at) }, signal));
      at = ((await response.json()) as { size: number }).size;
    } catch (error) {
      // The server has more or less than we thought: go on from there
      if (!(error instanceof CallFailed) || error.reason !== "wrong-offset" || error.size === undefined || error.size === at) throw error;
      at = error.size;
    }
    onProgress(at / sealed.size);
  }
  await steady(() => call("finish", { ref }));
}

export async function readAnswer(round: string, whose: "mine" | "theirs", kind: AnswerKind, lock: AnswerLock): Promise<Blob> {
  const response = await post("answer", JSON.stringify({ round, whose }), { "content-type": "application/json" });
  const mime = response.headers.get("content-type") ?? "";
  const open = await lock.unseal(await response.blob(), { ref: "", kind, mime });
  return new Blob([open], { type: mime });
}
