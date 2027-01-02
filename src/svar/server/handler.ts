/**
 * HTTP for SvarService. Three rules hold for every call:
 * - the address is only the name of the call: links, ids and answers travel in the body or the cookie
 * - the log line is the name of the call and the status, nothing else
 * - nothing may be cached
 */
import { Refused, type Reason, type SvarService } from "./service.ts";

export const API = "/api/svar/";
const JSON_LIMIT = 64 * 1024;
/** "let-in" brings a new locked key for every answer the two have: at most ninety rounds */
const LET_IN_LIMIT = 1024 * 1024;
/** One piece of an answer. nginx in front needs client_max_body_size above this */
export const PIECE_BYTES = 1024 * 1024;

const STATUS: Partial<Record<Reason, number>> = { "no-session": 401, "bad-link": 404, "link-expired": 410, "link-used": 410, "own-link": 409, "would-replace": 409, "wrong-link": 409, "already-in": 409, "wrong-offset": 409, "bad-request": 400, "too-big": 413 };

const HEADERS = {
  "cache-control": "no-store",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex",
};

type Body = Record<string, unknown>;
interface Call {
  service: SvarService;
  session: string | null;
  body: Body;
}

const CALLS: Record<string, (call: Call) => Promise<object | void>> = {
  start: ({ service, session, body }) => service.start(session, body.person as never, { replace: body.replace, questionId: body.questionId as string | undefined }),
  invite: ({ service, session, body }) => service.invite(session, body.card),
  peek: ({ service, session, body }) => service.peek(session, body.invitation),
  question: ({ service, body }) => service.question(body.invitation),
  join: ({ service, session, body }) => service.join(session, body.invitation, body.person as never, body.card, body.replace),
  reveal: ({ service, session, body }) => service.reveal(session, body.card, body.nonce),
  begin: ({ service, session, body }) => service.begin(session, body.round, body.about as never, body.invitation),
  finish: ({ service, session, body }) => service.finish(session, body.ref, body.grants),
  cancel: ({ service, session, body }) => service.cancel(session, body.ref),
  state: ({ service, session }) => service.state(session),
  key: ({ service, session, body }) => service.key(session, body.round, body.whose),
  confirm: ({ service, session, body }) => service.confirm(session, body.round, body),
  reject: ({ service, session, body }) => service.reject(session, body.round),
  remove: ({ service, session, body }) => service.remove(session, body.round),
  stop: ({ service, session }) => service.stop(session),
  leave: ({ service, session }) => service.leave(session),
  daily: ({ service, session }) => service.daily(session),
  "return-link": ({ service, session, body }) => service.makeReturnLink(session, body.bundle),
  "keep-bundle": ({ service, session, body }) => service.keepBundle(session, body.bundle),
  "peek-return": ({ service, session, body }) => service.peekReturn(session, body.returnLink),
  arrived: ({ service, session }) => service.arrived(session),
  "use-return-link": ({ service, session, body }) => service.useReturnLink(session, body.returnLink, body.replace),
  "reopen-link": ({ service, session, body }) => service.makeReopenLink(session, body.card),
  "peek-reopen": ({ service, session, body }) => service.peekReopen(session, body.reopenLink),
  "ask-reopen": ({ service, session, body }) => service.askReopen(session, body.reopenLink, body.card, body.replace),
  "keys-for-other": ({ service, session }) => service.keysForOther(session),
  "let-in": ({ service, session, body }) => service.letIn(session, body.card, body.grants),
  "refuse-reopen": ({ service, session, body }) => service.refuseReopen(session, body.whose),
  "trust-old": ({ service, session }) => service.trustOld(session),
  "allow-again": ({ service, session }) => service.allowAgain(session),
};

export interface HandlerOptions {
  /** Where the page itself lives, e.g. "https://svar.snakkespil.dk". Other sites are turned away */
  origin: string;
  log?: (line: { call: string; status: number }) => void;
}

/** Reads at most `limit` bytes, whatever the sender claims in Content-Length */
async function readBody(request: Request, limit: number): Promise<Uint8Array> {
  if (!request.body) return new Uint8Array();
  const pieces: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Refused("too-big");
    }
    pieces.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const piece of pieces) {
    all.set(piece, at);
    at += piece.byteLength;
  }
  return all;
}

export function createHandler(service: SvarService, { origin, log = () => {} }: HandlerOptions) {
  const secure = origin.startsWith("https:");
  // __Host-: only this exact address gets the cookie, not other parts of snakkespil.dk
  const cookieName = secure ? "__Host-svar" : "svar";
  const setCookie = (session: string) => `${cookieName}=${session}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${90 * 86_400}${secure ? "; Secure" : ""}`;
  const readCookie = (request: Request) => {
    const cookies = request.headers.get("cookie")?.split(/;\s*/) ?? [];
    return cookies.find((c) => c.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1) ?? null;
  };

  return async function handle(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    const name = path.startsWith(API) ? path.slice(API.length) : "";
    const known = Object.hasOwn(CALLS, name) || name === "send" || name === "answer";
    const reply = (status: number, body: BodyInit | null, headers: Record<string, string> = {}) => {
      // An unknown address is not repeated in the log: somebody could have pasted a link into it
      log({ call: known ? name : "unknown", status });
      return new Response(body, { status, headers: { ...HEADERS, ...headers } });
    };
    const json = (status: number, body: object, headers?: Record<string, string>) => reply(status, JSON.stringify(body), { "content-type": "application/json", ...headers });

    if (!known) return json(404, { reason: "bad-request" });
    if (request.method !== "POST" || request.headers.get("origin") !== origin) return json(403, { reason: "bad-request" });

    try {
      const session = readCookie(request);
      if (name === "send") {
        const offset = Number(request.headers.get("x-svar-offset") ?? NaN);
        return json(200, await service.append(session, request.headers.get("x-svar-ref"), offset, await readBody(request, PIECE_BYTES)));
      }
      let body: unknown;
      try {
        body = JSON.parse(new TextDecoder().decode(await readBody(request, name === "let-in" ? LET_IN_LIMIT : JSON_LIMIT)) || "{}");
      } catch (error) {
        throw error instanceof Refused ? error : new Refused("bad-request");
      }
      if (!body || typeof body !== "object") throw new Refused("bad-request");
      if (name === "answer") {
        const { round, whose } = body as Body;
        return reply(200, await service.read(session, round, whose), { "content-type": "application/octet-stream" });
      }
      const result = (await CALLS[name]({ service, session, body: body as Body })) ?? {};
      if ("session" in result) {
        const { session: secret, ...rest } = result as { session: string };
        return json(200, rest, { "set-cookie": setCookie(secret) });
      }
      return json(200, result);
    } catch (error) {
      if (error instanceof Refused) return json(STATUS[error.reason] ?? 403, { reason: error.reason, size: error.size });
      // The error itself is not logged: its text could quote an answer
      return json(500, { reason: "server-error" });
    }
  };
}
