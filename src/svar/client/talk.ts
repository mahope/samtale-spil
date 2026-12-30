/**
 * What the two people do, with the keys that go with it. The server passes locked things on and never gets a key:
 *
 * - each has a key of their own in their browser (keyring.ts)
 * - each answer has a key of its own, and a "grant" is that key locked to one of the two
 * - the secret part of a link never reaches the server. With it the two swap public keys, so the server can
 *   neither read them nor put one of its own in between
 *
 * What this does not promise: the page itself comes from us on every visit, the server sees names, times and sizes,
 * and it could hand out an older answer than the newest.
 */
import { other, type Seat } from "../core/round.ts";
import type { Person, StateView } from "../server/service.ts";
import { newCode, newKey, openAnswer, openNote, publicKey, sealAnswer, sealNote } from "./age.ts";
import { api, CallFailed, fetchAnswer, sendAnswer, type Draft, type SendOptions } from "./api.ts";
import { readKeys, storeKeys, type Keys } from "./keyring.ts";

/** Locked to one person, who can open the answer with it */
interface Grant {
  round: string;
  from: Seat;
  mime: string;
  key: string;
}
interface Card {
  seat: Seat;
  publicKey: string;
}

const TOKEN = "sv_x_".length + 43;
/** A link is a token for the server and a code it never gets */
function split(secret: string): [token: string, code: string] {
  if (secret.length !== TOKEN + 43) throw new CallFailed("bad-link");
  return [secret.slice(0, TOKEN), secret.slice(TOKEN)];
}

const sealCard = async (me: string, seat: Seat, code: string) => sealNote({ seat, publicKey: await publicKey(me) } satisfies Card, { code });
async function openCard(card: string, code: string | undefined, seat?: Seat): Promise<Card> {
  const open = await openNote<Card>(card, { code: code ?? "" });
  // One of ours sent back to us
  if (seat && open.seat !== seat) throw new CallFailed("wrong-key");
  return open;
}

const seatOf = (state: StateView): Seat => (state.seat === "host" ? "host" : "guest");

/** Has this browser what it takes to open the answers? Safari may clear the keys and keep the login */
export function hasKeys(state: StateView): boolean {
  if (state.seat === "asking" || (state.seat === "host" && !state.partner && !state.rounds.some((r) => r.mine))) return true;
  const keys = readKeys(state.talk);
  // The host learns the other person's key by saying yes
  const early = state.seat === "host" && (!state.partner || state.rounds.some((r) => r.waitingForYes || r.locked === "stopped"));
  return Boolean(keys && (early || keys.partner));
}

async function keysFor(state: StateView): Promise<Keys> {
  const keys = readKeys(state.talk);
  if (keys && hasKeys(state)) return keys;
  if (!hasKeys(state)) throw new CallFailed("keys-missing");
  const fresh = { talk: state.talk, me: await newKey() };
  storeKeys(fresh);
  return fresh;
}

/** Here and behind the return link, so an old return link does not bring back old keys */
async function save(keys: Keys) {
  storeKeys(keys);
  if (keys.code) await api.keepBundle(await sealNote(keys, { code: keys.code }));
}

export async function invite(state: StateView): Promise<string> {
  const keys = await keysFor(state);
  const link = newCode();
  const { invitation } = await api.invite(await sealCard(keys.me, "host", link));
  await save({ ...keys, link });
  return invitation + link;
}

export const peek = (secret: string) => api.peek(split(secret)[0]);
export const question = (secret: string) => api.question(split(secret)[0]);

export async function join(secret: string, person: Person, replace: boolean): Promise<StateView> {
  const [token, link] = split(secret);
  // Before anything is given up: a link that lost its last letters opens nothing
  const partner = (await openCard((await api.peek(token)).card, link, "host")).publicKey;
  const me = await newKey();
  await api.join(token, person, await sealCard(me, "guest", link), replace);
  const state = await api.state();
  storeKeys({ talk: state.talk, me, partner });
  return state;
}

export async function send(state: StateView, round: string, draft: Draft, options: SendOptions) {
  const keys = await keysFor(state);
  const seat = seatOf(state);
  const sealed = await sealAnswer(draft.blob);
  const grant: Grant = { round, from: seat, mime: draft.mime, key: sealed.key };
  const grants = {
    [seat]: await sealNote(grant, { publicKey: await publicKey(keys.me) }),
    ...(keys.partner && { [other(seat)]: await sealNote(grant, { publicKey: keys.partner }) }),
  };
  // The server gets its part of the link and not the code
  await sendAnswer(round, draft, sealed, grants, { ...options, invitation: options.invitation && split(options.invitation)[0] });
}

async function grantFor(state: StateView, keys: Keys, round: string, whose: "mine" | "theirs"): Promise<Grant> {
  const grant = await openNote<Grant>((await api.key(round, whose)).grant, { key: keys.me });
  const seat = seatOf(state);
  // The server may not pass one answer off as another
  if (grant.round !== round || grant.from !== (whose === "mine" ? seat : other(seat))) throw new CallFailed("wrong-key");
  return grant;
}

export async function read(state: StateView, round: string, whose: "mine" | "theirs"): Promise<Blob> {
  const grant = await grantFor(state, await keysFor(state), round, whose);
  const sealed = await fetchAnswer(round, whose);
  try {
    // The browser gathers the pieces, and may put them on its disk. We never hold the whole answer ourselves
    const open = await new Response(await openAnswer(sealed, grant.key)).blob();
    return open.slice(0, open.size, grant.mime);
  } catch (error) {
    throw new CallFailed(error instanceof TypeError ? "offline" : "changed");
  }
}

/** "Yes, it is them": now the host's browser has somebody to lock the key to */
export async function confirm(state: StateView, round: string) {
  const keys = await keysFor(state);
  const partner = (await openCard((await api.card()).card, keys.link, "guest")).publicKey;
  const mine = state.rounds.find((r) => r.id === round)?.mine;
  const grant = mine ? await sealNote(await grantFor(state, keys, round, "mine"), { publicKey: partner }) : undefined;
  await save({ ...keys, partner });
  await api.confirm(round, grant);
}

export async function makeReturnLink(): Promise<string> {
  const keys = { ...(await keysFor(await api.state())), code: newCode() };
  const { returnLink } = await api.returnLink(await sealNote(keys, { code: keys.code }));
  storeKeys(keys);
  return returnLink + keys.code;
}

/**
 * Nothing is used up before this browser has the keys: a wrong code, a lost reply or a closed tab only means
 * pressing the link again.
 */
export async function comeBack(secret: string, replace: boolean): Promise<StateView> {
  const [token, code] = split(secret);
  await openNote<Keys>((await api.peekReturn(token)).bundle, { code });
  const { bundle } = await api.useReturnLink(token, replace);
  // The link is used after this, so there is nothing behind it to keep up with
  const kept = storeKeys({ ...(await openNote<Keys>(bundle, { code })), code: undefined });
  // When this reply is lost, here() says it again. A browser that cannot store the keys leaves the link alive
  if (kept) await api.arrived().catch(() => {});
  return api.state();
}

/** Who this browser is. Finishes the way in through a return link, if it was cut off */
export async function here(): Promise<StateView> {
  const state = await api.state();
  if (state.returning && readKeys(state.talk)) await api.arrived();
  return state;
}

// ---- let in again by the other person ----

export async function makeReopenLink(state: StateView): Promise<string> {
  const keys = await keysFor(state);
  const again = newCode();
  const { reopenLink } = await api.reopenLink(await sealCard(keys.me, seatOf(state), again));
  await save({ ...keys, again });
  return reopenLink + again;
}

export const peekReopen = (secret: string) => api.peekReopen(split(secret)[0]);

export async function askReopen(secret: string, replace: boolean): Promise<StateView> {
  const [token, again] = split(secret);
  const partner = await openCard((await api.peekReopen(token)).card, again);
  const me = await newKey();
  await api.askReopen(token, await sealCard(me, other(partner.seat), again), replace);
  const state = await api.state();
  storeKeys({ talk: state.talk, me, partner: partner.publicKey });
  return state;
}

/** Locks every answer this browser can open to the other person's new key */
export async function letIn(state: StateView) {
  const keys = await keysFor(state);
  const seat = seatOf(state);
  const { publicKey: partner } = await openCard(state.reopening!.asker!.card, keys.again, other(seat));
  const grants: { round: string; from: Seat; grant: string }[] = [];
  for (const round of state.rounds) {
    for (const whose of ["mine", "theirs"] as const) {
      if (!round[whose]) continue;
      try {
        const grant = await grantFor(state, keys, round.id, whose);
        grants.push({ round: round.id, from: grant.from, grant: await sealNote(grant, { publicKey: partner }) });
      } catch (error) {
        // This person has been let in once themselves, and that answer was already lost
        if (!(error instanceof CallFailed) || error.reason !== "no-key") throw error;
      }
    }
  }
  await save({ ...keys, again: undefined, partner });
  await api.letIn(grants);
}
