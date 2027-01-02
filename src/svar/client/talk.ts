/**
 * What the two people do, with the keys that go with it. The server passes locked things on and never gets a key:
 *
 * - each has a key of their own in their browser (keyring.ts)
 * - each answer has a key of its own, and a "grant" is that key locked to one of the two and signed by the other
 * - the secret part of a link never reaches the server. With it the two swap public keys, so the server can
 *   neither read them nor put one of its own in between
 * - whoever took the link on its way could. So before anything is locked to the other person, both compare a code
 *   made of both people's keys (proof.ts) and say yes, each for themselves
 *
 * What this does not promise: the page itself comes from us on every visit, the server sees names, times and rough
 * sizes, it could hand out an older answer than the newest, and the code only helps the two who really compare it.
 */
import { nameOf } from "../core/name.ts";
import { other, type Seat } from "../core/round.ts";
import type { AnswerKind } from "../core/limits.ts";
import type { Person, StateView } from "../server/service.ts";
import { newCode, newKey, openAnswer, openNote, publicKey, sealAnswer, sealNote } from "./age.ts";
import { api, CallFailed, fetchAnswer, sendAnswer, type Draft, type SendOptions } from "./api.ts";
import { alone, readKeys, storeKeys, type Came, type Keys, type Made, type Met } from "./keyring.ts";
import { commitment, compareCode, isFrom, newSigner, signature, type Hand } from "./proof.ts";

/** What an answer is and the key to it. Signed by the one who gives it, and locked to the one who gets it */
interface Grant {
  talk: string;
  round: string;
  question: string;
  from: Seat;
  kind: AnswerKind;
  /** Without what was added to hide the length */
  size: number;
  key: string;
}
interface MakerCard extends Hand {
  talk: string;
  commitment: string;
}
interface AnswererCard extends Hand {
  nonce: string;
}

/** The type of what is shown comes from here and never from the other person */
const MIME: Record<AnswerKind, string> = { video: "video/mp4", audio: "audio/mp4", text: "text/plain" };
/** Nearly every written answer gets the same size, so its length tells nothing */
const TEXT_STEP = 4096;
/** Each link is one guess in 2^39 for somebody in between. Nobody needs this many */
const MAX_LINKS = 20;

const TOKEN = "sv_x_".length + 43;
/** A link is a token for the server and a code it never gets */
function split(secret: string): [token: string, code: string] {
  if (secret.length !== TOKEN + 43) throw new CallFailed("bad-link");
  return [secret.slice(0, TOKEN), secret.slice(TOKEN)];
}

const seatOf = (state: StateView): Seat => (state.seat === "host" ? "host" : "guest");
const handOf = async (keys: Keys, seat: Seat): Promise<Hand> => ({ seat, publicKey: await publicKey(keys.me), signs: keys.signs });

async function openCard<T extends Hand>(card: string, code: string, seat: Seat): Promise<T> {
  const open = await openNote<T>(card, { code });
  // One of ours sent back to us
  if (open.seat !== seat) throw new CallFailed("wrong-key");
  return open;
}

/** Has this browser what it takes to open the answers? Safari may clear the keys and keep the login */
export function hasKeys(state: StateView): boolean {
  if (state.replaced || (state.seat === "host" && !state.partner && !state.rounds.some((r) => r.mine))) return true;
  const keys = readKeys(state.talk);
  // The host learns the other person's key by saying yes
  const early = state.seat === "host" && (!state.partner || state.rounds.some((r) => r.waitingForYes || r.locked === "stopped"));
  return Boolean(keys && (early || keys.partner || keys.came || keys.link?.yes));
}

/** Changes the keys as they are now, one tab at a time, and then what is saved behind the return link */
async function save(talk: string, change: (keys: Keys) => Partial<Keys>): Promise<Keys> {
  const keys = await alone(() => {
    const now = readKeys(talk);
    if (!now) throw new CallFailed("keys-missing");
    const changed = { ...now, ...change(now) };
    storeKeys(changed);
    return changed;
  });
  if (keys.code) await api.keepBundle(await sealNote(keys, { code: keys.code }));
  return keys;
}

const fresh = async (talk: string): Promise<Keys> => {
  const signer = await newSigner();
  return { talk, me: await newKey(), ...signer, signers: [signer.signs], links: 0 };
};

/** From here answers are locked to this person, and their word on an answer counts. The link has done its work */
const take = (talk: string, hand: Met, from?: "link" | "again" | "came") =>
  save(talk, (keys) => ({ partner: hand, signers: [...new Set([...keys.signers, hand.signs])], ...(from && { [from]: undefined }) }));

const asMet = (came: Came, code: string): Met => ({ ...came.maker, card: came.card, code });

async function keysFor(state: StateView): Promise<Keys> {
  const keys = readKeys(state.talk);
  if (!hasKeys(state)) throw new CallFailed("keys-missing");
  if (!keys) {
    const made = await fresh(state.talk);
    return alone(() => {
      const first = readKeys(state.talk);
      if (!first) storeKeys(made);
      return first ?? made;
    });
  }
  // This person said yes, and the reply was lost. The server says that it went through
  const { link, came, again } = keys;
  if (again?.yes && state.card && (await nameOf(state.card)) === again.met!.card) return take(state.talk, again.met!, "again");
  if (state.partner && !state.rounds.some((r) => r.waitingForYes)) {
    if (link?.yes) return take(state.talk, link.met!, "link");
    if (came?.yes) return take(state.talk, asMet(came, came.yes), "came");
  }
  return keys;
}

// ---- links and the code to compare ----

async function make(state: StateView, seat: Seat): Promise<{ made: Made; card: string }> {
  const keys = await keysFor(state);
  if (keys.links >= MAX_LINKS) throw new CallFailed("too-many-links");
  const made = { code: newCode(), nonce: newCode() };
  const hand = await handOf(keys, seat);
  const card: MakerCard = { ...hand, talk: state.talk, commitment: await commitment(state.talk, hand, made.nonce) };
  return { made, card: await sealNote(card, { code: made.code }) };
}

export async function invite(state: StateView): Promise<string> {
  const { made, card } = await make(state, "host");
  const { invitation } = await api.invite(card);
  // Whoever was here before is gone, and the next one has to be compared too
  await save(state.talk, ({ links }) => ({ link: made, partner: undefined, links: links + 1 }));
  return invitation + made.code;
}

export const peek = (secret: string) => api.peek(split(secret)[0]);
export const question = (secret: string) => api.question(split(secret)[0]);

/** What both who open a link do: read the maker's card before anything is given up, and send one back */
async function answerCard(card: string, code: string, seat: Seat) {
  const { talk, commitment: bound, ...maker } = await openCard<MakerCard>(card, code, other(seat));
  const keys = await fresh(talk);
  const came: Came = { code, nonce: newCode(), maker, card: await nameOf(card), commitment: bound };
  const mine: AnswererCard = { ...(await handOf(keys, seat)), nonce: came.nonce };
  return { keys: { ...keys, came }, card: await sealNote(mine, { code }) };
}
async function arriveWith(keys: Keys): Promise<StateView> {
  const state = await api.state();
  if (state.talk !== keys.talk) throw new CallFailed("wrong-key");
  storeKeys(keys);
  return state;
}

export async function join(secret: string, person: Person, replace: boolean): Promise<StateView> {
  const [token, code] = split(secret);
  const { keys, card } = await answerCard((await api.peek(token)).card, code, "guest");
  await api.join(token, person, card, replace);
  return arriveWith(keys);
}

/**
 * The code for the two to read aloud, or null while the other person's browser has not been here yet.
 * A browser that made a link shows its nonce to one card and never to a second: that is what leaves whoever sits
 * in between one guess (proof.ts).
 */
export async function compare(state: StateView): Promise<string | null> {
  const keys = await keysFor(state);
  if (keys.came) return codeOfMaker(state, keys, keys.came);
  if (state.reopening?.asker) return (await meet(state, "again", state.reopening.asker)).code;
  if (!state.card) return null;
  // Said yes already. The other person may still be reading the code
  if (keys.partner) {
    if (keys.partner.card !== (await nameOf(state.card))) throw new CallFailed("someone-else");
    return keys.partner.code;
  }
  return (await meet(state, "link", { card: state.card, opening: state.opening })).code;
}

async function codeOfMaker(state: StateView, keys: Keys, came: Came): Promise<string | null> {
  if (!state.opening) return null;
  const { nonce } = await openNote<{ nonce: string }>(state.opening, { code: came.code });
  if ((await commitment(state.talk, came.maker, nonce)) !== came.commitment) throw new CallFailed("wrong-key");
  return compareCode(state.talk, { ...came.maker, nonce }, { ...(await handOf(keys, other(came.maker.seat))), nonce: came.nonce });
}

async function meet(state: StateView, which: "link" | "again", { card, opening }: { card: string; opening: string | null }): Promise<Met> {
  const keys = readKeys(state.talk);
  const made = keys?.[which];
  if (!keys || !made) throw new CallFailed("compare-lost");
  const name = await nameOf(card);
  let met = made.met;
  if (!met) {
    const mine = await handOf(keys, seatOf(state));
    const { nonce, ...hand } = await openCard<AnswererCard>(card, made.code, other(mine.seat));
    const code = await compareCode(state.talk, { ...mine, nonce: made.nonce }, { ...hand, nonce });
    // Kept before the nonce leaves, so no second card gets it, whatever happens in between
    met = (await save(state.talk, (now) => ({ [which]: { ...(now[which] ?? made), met: now[which]?.met ?? { ...hand, card: name, code } } })))[which]!.met!;
  }
  if (met.card !== name) throw new CallFailed("someone-else");
  if (!opening) await api.reveal(name, await sealNote({ nonce: made.nonce }, { code: made.code }));
  return met;
}

/** Somebody who was let in again has not said yet that the other person is the right one. Only this browser asks */
export function mustCompare(state: StateView): boolean {
  if (state.seat === "asking" || state.seat === "answering" || state.replaced) return false;
  const keys = readKeys(state.talk);
  return Boolean(keys?.came && !keys.came.yes && !keys.partner && !state.rounds.some((r) => r.waitingForYes || r.locked === "stopped"));
}

/** "Yes, the numbers are the same". It counts for the person behind the code that was on the screen, and nobody else */
export async function confirm(state: StateView, round: string, shown: string) {
  if ((await compare(state)) !== shown) throw new CallFailed("someone-else");
  const keys = await keysFor(state);
  const from = keys.came ? "came" : keys.partner ? undefined : "link";
  const hand = keys.came ? asMet(keys.came, shown) : (keys.partner ?? keys.link!.met!);
  const view = state.rounds.find((r) => r.id === round)!;
  if (view.waitingForYes) {
    const mine = view.mine && (await grantFor(state, keys, round, "mine"));
    const grant = mine ? await sealGrant(mine.grant, keys, hand.publicKey) : undefined;
    await save(state.talk, (now) => (from === "came" ? { came: { ...now.came!, yes: shown } } : from ? { link: { ...now.link!, yes: true } } : {}));
    await api.confirm(round, { card: hand.card, answer: mine?.answer, grant });
  }
  await take(state.talk, hand, from);
}

/** "It is somebody else": the next person needs a new link, and this one is forgotten */
export async function reject(state: StateView, round: string) {
  await api.reject(round);
  await save(state.talk, () => ({ link: undefined, partner: undefined }));
}

// ---- answers ----

const sealGrant = async (grant: Grant, keys: Keys, to: string) => {
  const text = JSON.stringify(grant);
  return sealNote({ text, by: await signature(text, keys.sign) }, { publicKey: to });
};

export async function send(state: StateView, round: string, draft: Draft, options: SendOptions) {
  if (mustCompare(state)) throw new CallFailed("compare-first");
  const keys = await keysFor(state);
  const seat = seatOf(state);
  const { kind, blob } = draft;
  const sealed = await sealAnswer(kind === "text" ? new Blob([blob, new Uint8Array(TEXT_STEP - (blob.size % TEXT_STEP))]) : blob);
  const grant: Grant = { talk: state.talk, round, question: state.rounds.find((r) => r.id === round)!.question.text, from: seat, kind, size: blob.size, key: sealed.key };
  const grants = {
    [seat]: await sealGrant(grant, keys, await publicKey(keys.me)),
    // Before this person has compared the code nobody else can open the answer
    ...(keys.partner && { [other(seat)]: await sealGrant(grant, keys, keys.partner.publicKey) }),
  };
  // The server gets its part of the link and not the code
  await sendAnswer(round, draft, sealed, grants, { ...options, invitation: options.invitation && split(options.invitation)[0] });
}

async function grantFor(state: StateView, keys: Keys, round: string, whose: "mine" | "theirs"): Promise<{ grant: Grant; answer: string }> {
  const { grant: sealed, answer } = await api.key(round, whose);
  const { text, by } = await openNote<{ text: string; by: string }>(sealed, { key: keys.me });
  if (!(await isFrom(keys.signers, text, by))) throw new CallFailed("wrong-key");
  const grant = JSON.parse(text) as Grant;
  const seat = seatOf(state);
  const view = state.rounds.find((r) => r.id === round);
  // The server may not pass one answer off as another, or as the answer to another question
  const right = grant.talk === state.talk && grant.round === round && grant.question === view?.question.text && grant.from === (whose === "mine" ? seat : other(seat));
  if (!right || !Object.hasOwn(MIME, grant.kind)) throw new CallFailed("wrong-key");
  return { grant, answer };
}

export async function read(state: StateView, round: string, whose: "mine" | "theirs"): Promise<Blob> {
  const { grant } = await grantFor(state, await keysFor(state), round, whose);
  const sealed = await fetchAnswer(round, whose);
  try {
    // The browser gathers the pieces, and may put them on its disk. We never hold the whole answer ourselves
    const open = await new Response(await openAnswer(sealed, grant.key)).blob();
    return open.slice(0, grant.size, MIME[grant.kind]);
  } catch (error) {
    throw new CallFailed(error instanceof TypeError ? "offline" : "changed");
  }
}

// ---- finding back ----

export async function makeReturnLink(): Promise<string> {
  const code = newCode();
  const keys = await keysFor(await api.state());
  const { returnLink } = await api.returnLink(await sealNote({ ...keys, code }, { code }));
  // The keys may have changed in the meantime, so only the code is added to them
  await save(keys.talk, () => ({ code }));
  return returnLink + code;
}

/** The server could have kept an older bundle back. A nonce that may have been shown is not used again */
const unspent = (made?: Made) => (made?.met ? made : undefined);

/**
 * Nothing is used up before this browser has the keys: a wrong code, a lost reply or a closed tab only means
 * pressing the link again.
 */
export async function comeBack(secret: string, replace: boolean): Promise<StateView> {
  const [token, code] = split(secret);
  const saved = (await api.peekReturn(token)).bundle;
  if (saved) await openNote<Keys>(saved, { code });
  const { bundle } = await api.useReturnLink(token, replace);
  // Somebody was let in since this link was made. It still deletes and stops
  if (!bundle) return api.state();
  const keys = await openNote<Keys>(bundle, { code });
  // The link is used after this, so there is nothing behind it to keep up with
  const kept = storeKeys({ ...keys, link: unspent(keys.link), again: unspent(keys.again), code: undefined });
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
  const { made, card } = await make(state, seatOf(state));
  const { reopenLink } = await api.reopenLink(card);
  await save(state.talk, ({ links }) => ({ again: made, links: links + 1 }));
  return reopenLink + made.code;
}

export const peekReopen = (secret: string) => api.peekReopen(split(secret)[0]);

export async function askReopen(secret: string, replace: boolean): Promise<StateView> {
  const [token, code] = split(secret);
  const { card: theirs, seat } = await api.peekReopen(token);
  const { keys, card } = await answerCard(theirs, code, seat);
  await api.askReopen(token, card, replace);
  return arriveWith(keys);
}

/** Locks every answer this browser can open to the other person's new key */
export async function letIn(state: StateView, shown: string) {
  if ((await compare(state)) !== shown) throw new CallFailed("someone-else");
  const keys = await keysFor(state);
  const met = keys.again!.met!;
  const grants: { round: string; from: Seat; answer: string; grant: string }[] = [];
  for (const round of state.rounds) {
    for (const whose of ["mine", "theirs"] as const) {
      if (!round[whose]) continue;
      try {
        const { grant, answer } = await grantFor(state, keys, round.id, whose);
        grants.push({ round: round.id, from: grant.from, answer, grant: await sealGrant(grant, keys, met.publicKey) });
      } catch (error) {
        // This person has been let in once themselves, and that answer was already lost
        if (!(error instanceof CallFailed) || error.reason !== "no-key") throw error;
      }
    }
  }
  await save(state.talk, (now) => ({ again: { ...now.again!, yes: true } }));
  await api.letIn(met.card, grants);
  await take(state.talk, met, "again");
}
