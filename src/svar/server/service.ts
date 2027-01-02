/**
 * The server's side of "Svar hver for sig": who is asking, and what the rules (core/round.ts) say they
 * may do. It holds no rules of its own about who sees what. State is in memory while this is a test version.
 *
 * It has no keys. Answers, the notes with their keys ("grants"), the two people's cards and the saved
 * bundle are locked before they get here, and it hands them out by the same rules as the answers.
 */
import { LOCK_ROOM, MAX_TEXT_BYTES, TIMES, checkMedia, type AnswerKind, type AnswerProblem } from "../core/limits.ts";
import { nextDaily } from "../core/daily.ts";
import { apply, canReadOwn, isExpired, lockedBecause, newRound, other, viewFor, waitedTooLong, type Command, type Refusal, type Round, type RoundView, type Seat } from "../core/round.ts";
import { nameOf } from "../core/name.ts";
import { AGE_HEADER, AGE_TEXT_BEGIN, WrongOffset, type AnswerStore } from "../vault.ts";

export type Reason =
  | Refusal
  | AnswerProblem
  | "bad-request"
  | "no-session"
  | "bad-link"
  | "link-expired"
  | "link-used"
  /** The host opened the invitation they made */
  | "own-link"
  /** This browser already has a place in another conversation, and there is room for one */
  | "would-replace"
  /** The page shows one link, and this browser is in the middle of answering another */
  | "wrong-link"
  /** The return link was used, and it was here */
  | "already-in"
  | "not-ready"
  /** The yes or the link was meant for another card than the one that is here now */
  | "someone-else"
  /** The other person's browser has not shown its half of the code */
  | "compare-first"
  /** The key belongs to an answer that has been replaced in the meantime */
  | "answer-changed"
  /** Nobody is let in before the person whose place it is has had time to say no */
  | "wait"
  /** That browser said no, and has not opened for a new link since */
  | "owner-said-no"
  /** Somebody asked for that place less than a week ago */
  | "asked-lately"
  /** Somebody was let in, in place of this browser. It can still delete and stop */
  | "replaced"
  /** Something came that is not locked */
  | "not-locked"
  /** This person's key to the answer went with an old browser, and the other person had not opened it */
  | "no-key"
  | "wrong-offset";

export class Refused extends Error {
  constructor(
    readonly reason: Reason,
    /** Where to go on, for "wrong-offset" */
    readonly size?: number
  ) {
    super(reason);
    this.name = "Refused";
  }
}

export interface Person {
  name: string;
  age: "15-17" | "18+";
}

type Grants = Partial<Record<Seat, string>>;

/** Somebody's public keys, locked with the code in a link */
interface Card {
  note: string;
  /** Says which card a yes is about, without sending it again */
  name: string;
}

interface Upload {
  owner: string;
  ref: string;
  kind: AnswerKind;
  /** The key to this answer, locked to each of the two. Handed out by the same rule as the answer */
  grants: Grants;
  expected: number;
  seconds: number;
  roundId: string;
  startedAt: number;
  touchedAt: number;
  done: boolean;
  /** At work: a second "finish" waits for the first */
  finishing?: Promise<void>;
}

interface Connection {
  id: string;
  people: Partial<Record<Seat, Person>>;
  /** The nonce of the one who made the link, locked, for the one who came with that card (client/proof.ts) */
  opening: { card: string; note: string } | null;
  invitation: { hash: string; expiresAt: number } | null;
  returnLinks: Partial<Record<Seat, string>>;
  /** The other person needs them to share answers and to work out the code */
  cards: Partial<Record<Seat, Card>>;
  /** Each one's own keys, locked with a code that is only in their return link */
  bundles: Partial<Record<Seat, string>>;
  /** Somebody lost their keys, and the other person made a link to let them in again. One at a time */
  reopening: Reopening | null;
  /** When somebody last asked for that place and was not let in */
  asked: Partial<Record<Seat, number>>;
  /**
   * The browser in that place said no. It is "open" until the other person has found out who was right: perhaps a
   * stranger asked, or perhaps a stranger has the old phone, and the server cannot tell. Then it is "settled", and
   * nobody can ask for the place before that browser opens for it
   */
  refused: Partial<Record<Seat, "open" | "settled">>;
  /** Return links to a place somebody was let in to since. They open nothing, but their owner can still delete and stop */
  retired: { hash: string; seat: Seat }[];
  rounds: { id: string; round: Round }[];
}

interface Reopening {
  place: Seat;
  hash: string;
  card: string;
  /** Until somebody asks with it. Who asks waits for an answer, however long it takes */
  expiresAt: number;
  asker?: { session: string; card: Card; opening: string | null; /** When the other person may let them in */ from: number };
}

/** Somebody with a cookie. A guest has no seat until their whole answer is here and was first */
interface Session {
  id: string;
  connectionId: string;
  seat: Seat | null;
  person: Person;
  /** It becomes the connection's when the guest gets the seat */
  card?: Card;
  /** The place this browser asks to be let in to again. It has nothing until the other person says yes */
  asking?: Seat;
  /** When this browser was last here */
  seenAt: number;
  /** Somebody was let in instead. This browser still sees its own answers, and can delete them and stop, and nothing else */
  replaced?: true;
  /** The keys to those answers, by their ref. They are not locked to the new browser's key */
  kept?: Record<string, string>;
  /** Hash of the link a guest came with. When the host makes a new one, this one is worth nothing */
  invitation: string | null;
  /** Came in with a return link, and has not said yet that it has kept its keys */
  returning?: true;
  /** The return link, or the link from the other person, this browser came in with */
  enteredBy?: string;
}

export interface StateView {
  /** Names the conversation, so a browser finds its own keys to it. Opens nothing */
  talk: string;
  seat: Seat | "answering" | "asking";
  me: Person["name"];
  /** The other person's name. The host only sees it when an answer has come */
  partner: string | null;
  /** The other person's keys, locked with the code in the link between the two */
  card: string | null;
  /** The nonce of the one who made that link. For the maker: that it has been shown */
  opening: string | null;
  rounds: (RoundView & { id: string })[];
  /** Came in with a return link and still has to say that the keys are kept ("arrived") */
  returning?: true;
  /** This person has made a link to let the other in again, and perhaps somebody asks */
  reopening: { asker: { card: string; opening: string | null; from: number; /** The wait is over */ ready: boolean } | null } | null;
  /** Somebody asks for this person's place, or this person asks and has to wait. Nothing happens before that time */
  taking: { from: number } | null;
  /** Somebody asked for the other person's place, and the browser that has it said no. This person has to find out why */
  refused?: true;
  /** One of the places is in dispute. Neither of the two sees the other's answers or sends new ones. Their own are still theirs */
  closed?: true;
  /** This browser said no, and that is settled. Nobody can be let in to this place before it opens for it */
  barred?: true;
  replaced?: true;
}

/** What is left to see and do when the other person's answers are closed */
const ownOnly = (view: RoundView): RoundView => ({
  ...view,
  theirs: null,
  canAnswer: false,
  mine: view.mine && { ...view.mine, canReplace: false },
  locked: view.locked === "stopped" ? "stopped" : "disputed",
});

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** Every secret starts with sv_, so filters and tests can look for it */
export const newSecret = (kind: "i" | "r" | "g" | "s") => `sv_${kind}_${b64url(crypto.getRandomValues(new Uint8Array(32)))}`;
/** Only this is kept: a copy of the database opens nothing. The secrets are 256 random bits, so a plain hash is enough */
export const hashSecret = nameOf;

const checkPerson = (person: Person): Person => {
  const name = typeof person?.name === "string" ? person.name.trim().replace(/\s+/g, " ") : "";
  if (!name || [...name].length > 30 || (person.age !== "15-17" && person.age !== "18+")) throw new Refused("bad-request");
  return { name, age: person.age };
};

/** The server cannot open it, but it can refuse what is plainly not locked */
const checkLocked = (value: unknown): string => {
  if (typeof value !== "string" || !value.startsWith(AGE_TEXT_BEGIN) || value.length > 12_000) throw new Refused("not-locked");
  return value;
};
const checkCard = async (value: unknown): Promise<Card> => {
  const note = checkLocked(value);
  return { note, name: await nameOf(note) };
};
const HEADER = new TextEncoder().encode(AGE_HEADER);
const isLocked = (bytes: Uint8Array) => bytes.byteLength > HEADER.byteLength && HEADER.every((byte, i) => bytes[i] === byte);

export interface ServiceOptions {
  store: AnswerStore;
  questions: readonly { id: string; text: string }[];
  now?: () => number;
}

export class SvarService {
  private connections = new Map<string, Connection>();
  private sessions = new Map<string, Session>();
  private uploads = new Map<string, Upload>();
  private readonly now: () => number;

  constructor(private readonly options: ServiceOptions) {
    this.now = options.now ?? Date.now;
  }

  // ---- who is asking ----

  private async session(secret: string | null, { replaced = false } = {}): Promise<{ session: Session; connection: Connection }> {
    await this.sweep();
    const session = secret ? this.sessions.get(await hashSecret(secret)) : undefined;
    const connection = session && this.connections.get(session.connectionId);
    if (!session || !connection) throw new Refused("no-session");
    session.seenAt = this.now();
    if (session.replaced && !replaced) throw new Refused("replaced");
    if (!session.seat && !connection.people.guest && session.invitation !== connection.invitation?.hash) throw new Refused("bad-link");
    return { session, connection };
  }

  /**
   * A browser holds one conversation. Before it gives its place up for another the person has to say so,
   * because without a return link the place is lost.
   */
  private async mayLeave(secret: string | null, replace: unknown, to?: Connection, as?: Seat) {
    const here = await this.session(secret).catch(() => null);
    if (!here?.session.seat) return;
    if (here.connection === to) {
      if (here.session.seat === as) return;
      if (!as) throw new Refused("own-link");
    }
    if (replace !== true) throw new Refused("would-replace");
  }

  /**
   * Deletes what is over: rounds after ninety days, a guest's answer after seven days without a yes, and
   * uploads nobody finished. Runs before every call that needs a login, and on a clock on the server.
   */
  async sweep(): Promise<void> {
    const now = this.now();
    const gone: string[] = [];
    for (const connection of this.connections.values()) {
      if (connection.reopening && !connection.reopening.asker && now >= connection.reopening.expiresAt) connection.reopening = null;
      for (const entry of connection.rounds) if (waitedTooLong(entry.round, now)) gone.push(...this.dropGuest(connection, entry));
      const over = connection.rounds.filter(({ round }) => isExpired(round, now));
      if (!over.length) continue;
      for (const { round } of over) for (const answers of [round.answers, round.arriving]) for (const answer of Object.values(answers)) gone.push(answer.ref);
      connection.rounds = connection.rounds.filter((entry) => !over.includes(entry));
      if (connection.rounds.length) continue;
      this.connections.delete(connection.id);
      this.closeSessions((s) => s.connectionId === connection.id);
    }
    const owners = new Set([...this.sessions.values()].map((s) => s.id));
    for (const [ref, upload] of this.uploads) {
      if (upload.done || upload.finishing || (owners.has(upload.owner) && now < upload.touchedAt + TIMES.sendGrace)) continue;
      for (const connection of this.connections.values()) {
        for (const entry of connection.rounds) {
          for (const seat of ["host", "guest"] as const) {
            const result = apply(entry.round, seat, { type: "cancel", ref }, now);
            if (result.ok) entry.round = result.round;
          }
        }
      }
      gone.push(ref);
    }
    await this.discard(gone);
  }

  /** For tests: what is left in memory */
  get size() {
    return { connections: this.connections.size, sessions: this.sessions.size, uploads: this.uploads.size };
  }

  private async newSession(connection: Connection, seat: Seat | null, person: Person, more: Pick<Session, "returning" | "enteredBy" | "card" | "asking" | "replaced"> = {}): Promise<string> {
    const secret = newSecret("s");
    this.sessions.set(await hashSecret(secret), { id: crypto.randomUUID(), connectionId: connection.id, seat, person, invitation: connection.invitation?.hash ?? null, seenAt: this.now(), ...more });
    return secret;
  }

  private closeSessions(match: (session: Session) => boolean) {
    for (const [hash, session] of this.sessions) if (match(session)) this.sessions.delete(hash);
  }

  private entry(connection: Connection, roundId: unknown) {
    const entry = connection.rounds.find((r) => r.id === roundId);
    if (!entry) throw new Refused("bad-request");
    return entry;
  }

  private async run(entry: { round: Round }, seat: Seat, command: Command) {
    const result = apply(entry.round, seat, command, this.now());
    if (!result.ok) throw new Refused(result.reason);
    entry.round = result.round;
    await this.discard(result.discard);
  }

  private async discard(refs: string[]) {
    for (const ref of refs) {
      this.uploads.delete(ref);
      await this.options.store.remove(ref);
    }
  }

  // ---- the host begins, the guest arrives with a link ----

  async start(secret: string | null, person: Person, { replace, questionId }: { replace?: unknown; questionId?: string } = {}): Promise<{ session: string }> {
    const host = checkPerson(person);
    await this.mayLeave(secret, replace);
    const question = questionId ? this.options.questions.find((q) => q.id === questionId) : this.options.questions[0];
    if (!question) throw new Refused("bad-request");
    const connection: Connection = {
      id: crypto.randomUUID(),
      people: { host },
      opening: null,
      invitation: null,
      returnLinks: {},
      cards: {},
      bundles: {},
      reopening: null,
      asked: {},
      refused: {},
      retired: [],
      rounds: [{ id: crypto.randomUUID(), round: newRound(question, this.now()) }],
    };
    this.connections.set(connection.id, connection);
    return { session: await this.newSession(connection, "host", host) };
  }

  /** A link for one person. A new one closes the old. The host answers first, so something is waiting */
  async invite(secret: string | null, card: unknown): Promise<{ invitation: string; expiresAt: number }> {
    const { session, connection } = await this.session(secret);
    if (session.seat !== "host") throw new Refused("not-host");
    const round = connection.rounds[0].round;
    if (connection.people.guest) throw new Refused("link-used");
    if (round.stopped) throw new Refused("stopped");
    if (!canReadOwn(round, "host", this.now())) throw new Refused("answer-first");
    connection.cards.host = await checkCard(card);
    connection.opening = null;
    const invitation = newSecret("i");
    connection.invitation = { hash: await hashSecret(invitation), expiresAt: this.now() + TIMES.invitation };
    return { invitation, expiresAt: connection.invitation.expiresAt };
  }

  private async madeWith(invitation: unknown): Promise<Connection> {
    const hash = typeof invitation === "string" ? await hashSecret(invitation) : "";
    const connection = [...this.connections.values()].find((c) => c.invitation?.hash === hash);
    if (!connection) throw new Refused("bad-link");
    return connection;
  }

  private async byInvitation(invitation: unknown): Promise<Connection> {
    await this.sweep();
    const connection = await this.madeWith(invitation);
    if (connection.people.guest) throw new Refused("link-used");
    // The link promises that an answer is waiting
    if (connection.rounds[0].round.stopped || !canReadOwn(connection.rounds[0].round, "host", this.now())) throw new Refused("bad-link");
    return connection;
  }

  /** What a link shows before its reader has done anything: a name. Looking does not use the link up */
  async peek(secret: string | null, invitation: unknown): Promise<{ host: string; expired: boolean; /** What this browser already is to that link */ place: Seat | "answering" | null; /** The host's public key, locked with the code in the link */ card: string }> {
    const here = await this.session(secret).catch(() => null);
    const made = await this.madeWith(invitation);
    const place = here?.connection === made ? (here.session.seat ?? "answering") : null;
    // Somebody who has a seat may look at their old link; to everybody else it is used
    const connection = place && place !== "answering" ? made : await this.byInvitation(invitation);
    return { host: connection.people.host!.name, expired: this.now() >= connection.invitation!.expiresAt, place, card: connection.cards.host?.note ?? "" };
  }

  private async openInvitation(invitation: unknown) {
    const connection = await this.byInvitation(invitation);
    if (this.now() >= connection.invitation!.expiresAt) throw new Refused("link-expired");
    return connection;
  }

  /** The question, when the reader asks for it */
  async question(invitation: unknown): Promise<{ text: string }> {
    return { text: (await this.openInvitation(invitation)).rounds[0].round.question.text };
  }

  async join(secret: string | null, invitation: unknown, person: Person, card: unknown, replace?: unknown): Promise<{ session: string }> {
    const guest = checkPerson(person);
    const connection = await this.openInvitation(invitation);
    await this.mayLeave(secret, replace, connection);
    return { session: await this.newSession(connection, null, guest, { card: await checkCard(card) }) };
  }

  /**
   * The one who made a link shows their nonce to the one card their browser has accepted. The server only passes
   * it on: that no second card gets it is for that browser to see to.
   */
  async reveal(secret: string | null, card: unknown, nonce: unknown): Promise<void> {
    const { session, connection } = await this.session(secret);
    const seat = this.seat(session);
    const note = checkLocked(nonce);
    const { reopening, cards } = connection;
    const asker = reopening?.place === seat ? undefined : reopening?.asker;
    if (asker && asker.card.name === card) asker.opening ??= note;
    else if (seat === "host" && connection.people.guest && cards.guest && cards.guest.name === card) {
      if (connection.opening?.card !== card) connection.opening = { card: cards.guest.name, note };
    } else throw new Refused("someone-else");
  }

  // ---- an answer on its way ----

  async begin(secret: string | null, roundId: unknown, about: { kind: AnswerKind; bytes: number; seconds: number }, invitation?: unknown): Promise<{ ref: string }> {
    const { session, connection } = await this.session(secret);
    this.checkOpen(connection);
    // A guest answers the person whose link is open in front of them. The login alone could be from another link
    if (!session.seat && (typeof invitation !== "string" || (await hashSecret(invitation)) !== session.invitation)) throw new Refused("wrong-link");
    const entry = this.entry(connection, roundId);
    if (!about || !["video", "audio", "text"].includes(about.kind)) throw new Refused("bad-request");
    if (!Number.isSafeInteger(about.bytes) || about.bytes <= 0 || typeof about.seconds !== "number") throw new Refused("bad-request");
    // The seconds are the browser's own word, and the length of a text is the browser's to check; the bytes are counted here
    const problem = about.kind === "text" ? (about.bytes > MAX_TEXT_BYTES ? "too-big" : null) : checkMedia(about.kind, about.seconds, Math.max(1, about.bytes - LOCK_ROOM));
    if (problem) throw new Refused(problem);

    const ref = crypto.randomUUID();
    if (session.seat) {
      await this.run(entry, session.seat, { type: "begin", ref, kind: about.kind });
    } else {
      if (connection.people.guest) throw new Refused("link-used");
      if (!connection.invitation || this.now() >= connection.invitation.expiresAt) throw new Refused("link-expired");
      const closed = apply(entry.round, "guest", { type: "begin", ref, kind: about.kind }, this.now());
      if (!closed.ok) throw new Refused(closed.reason);
      await this.discard([...this.uploads].filter(([, u]) => u.owner === session.id).map(([old]) => old));
    }
    await this.options.store.create(ref);
    this.uploads.set(ref, {
      owner: session.id,
      ref,
      kind: about.kind,
      grants: {},
      expected: about.bytes,
      seconds: about.seconds,
      roundId: entry.id,
      startedAt: this.now(),
      touchedAt: this.now(),
      done: false,
    });
    return { ref };
  }

  private async upload(secret: string | null, ref: unknown) {
    const { session, connection } = await this.session(secret);
    const upload = typeof ref === "string" ? this.uploads.get(ref) : undefined;
    // The upload is gone (sent from another tab, stopped) or belongs to somebody else: the same answer to both
    if (!upload || upload.owner !== session.id) throw new Refused("nothing-arriving");
    return { session, connection, upload, ref: ref as string };
  }

  async append(secret: string | null, ref: unknown, offset: number, bytes: Uint8Array): Promise<{ size: number }> {
    const { upload, ref: name } = await this.upload(secret, ref);
    if (upload.done || upload.finishing) throw new Refused("nothing-arriving");
    if (!Number.isSafeInteger(offset) || offset < 0) throw new Refused("bad-request");
    if (offset + bytes.byteLength > upload.expected) throw new Refused("too-big");
    if (offset === 0 && !isLocked(bytes)) throw new Refused("not-locked");
    upload.touchedAt = this.now();
    try {
      return { size: await this.options.store.append(name, offset, bytes) };
    } catch (error) {
      if (error instanceof WrongOffset) throw new Refused("wrong-offset", error.size);
      throw error;
    }
  }

  /** The answer counts from here. For a guest this is also what uses the link: first whole answer wins */
  async finish(secret: string | null, ref: unknown, grants: unknown): Promise<void> {
    const { session, connection, upload } = await this.upload(secret, ref);
    // The reply was lost and the browser asked again
    if (upload.done) return;
    this.checkOpen(connection);
    const seat = session.seat ?? "guest";
    const given = (grants ?? {}) as Grants;
    // Once this person has said yes the answer has to be for both, or it would never open for the other person
    const { confirmed, yes } = this.entry(connection, upload.roundId).round;
    const both = confirmed || yes[seat] || given[other(seat)];
    upload.grants = { [seat]: checkLocked(given[seat]), ...(both && { [other(seat)]: checkLocked(given[other(seat)]) }) };
    upload.finishing ??= this.complete(session, connection, upload).finally(() => (upload.finishing = undefined));
    return upload.finishing;
  }

  private async complete(session: Session, connection: Connection, upload: Upload): Promise<void> {
    if ((await this.options.store.size(upload.ref)) !== upload.expected) throw new Refused("not-ready");
    try {
      const replaced = this.arrive(session, connection, upload);
      upload.done = true;
      await this.discard(replaced);
    } catch (error) {
      if (!upload.done) await this.discard([upload.ref]);
      throw error;
    }
  }

  /** No awaits in here: two people who finish at the same moment must not both get the seat */
  private arrive(session: Session, connection: Connection, upload: Upload): string[] {
    const entry = this.entry(connection, upload.roundId);
    const { ref, kind } = upload;
    const now = this.now();
    const seat = session.seat ?? "guest";
    let round = entry.round;
    if (!session.seat) {
      if (connection.people.guest) throw new Refused("link-used");
      if (!connection.invitation || connection.invitation.hash !== session.invitation) throw new Refused("bad-link");
      if (now >= connection.invitation.expiresAt && now >= upload.startedAt + TIMES.sendGrace) throw new Refused("link-expired");
      // Began before the link closed, so the rules see it from that moment
      const begun = apply(round, seat, { type: "begin", ref, kind }, upload.startedAt);
      if (!begun.ok) throw new Refused(begun.reason);
      round = begun.round;
    }
    const result = apply(round, seat, { type: "arrive", ref }, now);
    if (!result.ok) throw new Refused(result.reason);
    entry.round = result.round;
    if (!session.seat) {
      session.seat = seat;
      connection.people.guest = session.person;
      connection.cards.guest = session.card;
    }
    return result.discard;
  }

  async cancel(secret: string | null, ref: unknown): Promise<void> {
    const { session, connection, upload, ref: name } = await this.upload(secret, ref);
    if (upload.done || upload.finishing) throw new Refused("nothing-arriving");
    if (session.seat) await this.run(this.entry(connection, upload.roundId), session.seat, { type: "cancel", ref: name });
    else await this.discard([name]);
  }

  // ---- what each of them sees ----

  async state(secret: string | null): Promise<StateView> {
    const { session, connection } = await this.session(secret, { replaced: true });
    const now = this.now();
    const talk = connection.id;
    const nothing = { talk, me: session.person.name, card: null, opening: null, rounds: [], reopening: null, taking: null };
    if (session.replaced) return { ...nothing, seat: session.seat!, partner: connection.people[other(session.seat!)]!.name, replaced: true, rounds: connection.rounds.flatMap(({ id, round }) => (this.keptOf(session, round) ? [{ id, ...ownOnly(viewFor(round, session.seat!, now)) }] : [])) };
    if (session.asking) {
      const { opening, from } = connection.reopening!.asker!;
      return { ...nothing, seat: "asking", partner: connection.people[other(session.asking)]!.name, opening, taking: { from } };
    }
    if (!session.seat) {
      if (connection.people.guest) throw new Refused("link-used");
      const { id, round } = connection.rounds[0];
      // Answering, not in yet: the question and nothing about the host's answer beyond that it waits
      return { ...nothing, seat: "answering", partner: connection.people.host!.name, rounds: [{ id, ...viewFor(round, "guest", now) }] };
    }
    const them = other(session.seat);
    const partner = connection.people[them];
    const { opening, cards, reopening, refused } = connection;
    const asker = reopening?.asker;
    const made = reopening?.place === them;
    const closed = this.isDisputed(connection);
    // The nonce was for one card: the guest's, or the one somebody was let in with
    const shown = opening && [cards.host?.name, cards.guest?.name].includes(opening.card) ? opening.note : null;
    return {
      talk,
      card: cards[them]?.note ?? null,
      opening: shown,
      reopening: made ? { asker: asker ? { card: asker.card.note, opening: asker.opening, from: asker.from, ready: now >= asker.from } : null } : null,
      taking: asker && !made ? { from: asker.from } : null,
      refused: refused[them] === "open" || undefined,
      closed: closed || undefined,
      barred: refused[session.seat] === "settled" || undefined,
      seat: session.seat,
      me: session.person.name,
      partner: partner?.name ?? null,
      returning: session.returning,
      rounds: connection.rounds.map(({ id, round }) => {
        const view = viewFor(round, session.seat!, now);
        return { id, ...(closed ? ownOnly(view) : view) };
      }),
    };
  }

  /** The locked bytes of an answer */
  async read(secret: string | null, roundId: unknown, whose: unknown): Promise<Blob> {
    return this.options.store.read((await this.reach(secret, roundId, whose)).ref);
  }

  /** The key to it, locked to this person. "answer" names which answer it opens, so a yes is about that one */
  async key(secret: string | null, roundId: unknown, whose: unknown): Promise<{ grant: string; answer: string }> {
    const { ref, grant } = await this.reach(secret, roundId, whose);
    if (!grant) throw new Refused("no-key");
    return { grant, answer: ref };
  }

  /** The rule is asked here, for the answer and for its key, whatever the screen showed */
  private async reach(secret: string | null, roundId: unknown, whose: unknown): Promise<{ ref: string; grant?: string }> {
    const { session, connection } = await this.session(secret, { replaced: true });
    const entry = this.entry(connection, roundId);
    if (session.replaced) {
      const kept = whose === "mine" && this.keptOf(session, entry.round);
      if (!kept) throw new Refused("replaced");
      return kept;
    }
    if (!session.seat) throw new Refused("answer-first");
    if (whose !== "mine" && whose !== "theirs") throw new Refused("bad-request");
    if (whose === "theirs") {
      const locked = lockedBecause(entry.round, session.seat, this.now());
      if (locked) throw new Refused(locked);
      this.checkOpen(connection);
    } else if (!canReadOwn(entry.round, session.seat, this.now())) throw new Refused("no-answer");
    const ref = entry.round.answers[whose === "mine" ? session.seat : other(session.seat)]!.ref;
    // Marked as opened before anything leaves, so the owner cannot swap it while it is being watched
    if (whose === "theirs") await this.run(entry, session.seat, { type: "open" });
    return { ref, grant: this.uploads.get(ref)!.grants[session.seat] };
  }

  /** What a browser somebody was let in instead of may still see: the answers it had itself */
  private keptOf(session: Session, round: Round) {
    const ref = round.answers[session.seat!]?.ref;
    const grant = ref && session.kept?.[ref];
    return grant ? { ref, grant } : null;
  }

  // ---- decisions ----

  /**
   * One person's yes, after comparing the code. It is about one card, and comes with the key to one answer: this
   * browser had nobody to lock it to before.
   */
  async confirm(secret: string | null, roundId: unknown, { card, answer, grant }: { card?: unknown; answer?: unknown; grant?: unknown }) {
    const { session, connection } = await this.session(secret);
    const entry = this.entry(connection, roundId);
    const seat = this.seat(session);
    const theirs = connection.cards[other(seat)];
    if (!theirs || theirs.name !== card) throw new Refused(theirs ? "someone-else" : "other-has-not-answered");
    if (connection.opening?.card !== connection.cards.guest?.name) throw new Refused("compare-first");
    const mine = canReadOwn(entry.round, seat, this.now()) ? entry.round.answers[seat] : undefined;
    if (mine && mine.ref !== answer) throw new Refused("answer-changed");
    const locked = mine && checkLocked(grant);
    await this.run(entry, seat, { type: "confirm" });
    if (mine) this.uploads.get(mine.ref)!.grants[other(seat)] = locked;
  }

  /** "It is not him": the stranger's answer, name and access go, and the host can make a new link */
  async reject(secret: string | null, roundId: unknown) {
    const { session, connection } = await this.session(secret);
    const entry = this.entry(connection, roundId);
    this.seat(session);
    const result = apply(entry.round, session.seat!, { type: "reject" }, this.now());
    if (!result.ok) throw new Refused(result.reason);
    await this.discard(this.dropGuest(connection, entry));
  }

  /** Empties the guest's seat and closes the link. Returns the bytes to delete */
  private dropGuest(connection: Connection, entry: { round: Round }): string[] {
    const result = apply(entry.round, "host", { type: "reject" }, this.now());
    const gone = result.ok ? result.discard : [];
    if (result.ok) entry.round = result.round;
    delete connection.people.guest;
    this.forget(connection, "guest");
    connection.opening = null;
    connection.invitation = null;
    const strangers = new Set([...this.sessions.values()].filter((s) => s.connectionId === connection.id && s.seat !== "host").map((s) => s.id));
    this.closeSessions((s) => strangers.has(s.id));
    return [...new Set([...gone, ...[...this.uploads].filter(([, u]) => strangers.has(u.owner)).map(([ref]) => ref)])];
  }

  async remove(secret: string | null, roundId: unknown) {
    const { session, connection } = await this.session(secret);
    const entry = this.entry(connection, roundId);
    const seat = this.seat(session);
    await this.run(entry, seat, { type: "delete" });
    if (entry.round.confirmed) return;
    // Nothing is waiting behind the link any more
    if (seat === "host" && !connection.people.guest) connection.invitation = null;
    if (seat === "guest") {
      // Before the yes the seat is only borrowed: the link is open again, for this person or a new one
      delete connection.people.guest;
      this.forget(connection, "guest");
      for (const s of this.sessions.values()) if (s.connectionId === connection.id && s.seat === "guest") s.seat = null;
    }
  }

  /** One press closes both ways, in every round. Each keeps their own answers */
  async stop(secret: string | null) {
    const { session, connection } = await this.session(secret, { replaced: true });
    const seat = this.seat(session);
    connection.invitation = null;
    this.closeReopening(connection);
    connection.refused = {};
    for (const entry of connection.rounds) if (!entry.round.stopped) await this.run(entry, seat, { type: "stop" });
  }

  /** Deletes everything this person has sent and stops. The way out also for a browser somebody was let in instead of */
  async leave(secret: string | null) {
    const { session, connection } = await this.session(secret, { replaced: true });
    const seat = this.seat(session);
    await this.stop(secret);
    for (const entry of connection.rounds) if (entry.round.answers[seat]) await this.run(entry, seat, { type: "delete" });
  }

  /** Today's question, if it is time. Asking again the same day changes nothing */
  async daily(secret: string | null): Promise<{ started: boolean; reason?: string }> {
    const { session, connection } = await this.session(secret);
    this.seat(session);
    this.checkOpen(connection);
    if (connection.rounds.some((r) => r.round.stopped)) throw new Refused("stopped");
    const next = nextDaily(
      connection.rounds.map((r) => r.round),
      this.options.questions.map((q) => q.id),
      this.now()
    );
    if (!next.start) return { started: false, reason: next.reason };
    const question = this.options.questions.find((q) => q.id === next.questionId)!;
    connection.rounds.push({ id: crypto.randomUUID(), round: newRound(question, this.now(), true) });
    return { started: true };
  }

  private seat(session: Session): Seat {
    if (!session.seat) throw new Refused("answer-first");
    return session.seat;
  }

  // ---- finding back ----

  private forget(connection: Connection, seat: Seat) {
    delete connection.returnLinks[seat];
    delete connection.bundles[seat];
    delete connection.cards[seat];
  }

  /** As secret as a login. A new one closes the old. The person's keys lie here, locked with the code in the link */
  async makeReturnLink(secret: string | null, bundle: unknown): Promise<{ returnLink: string }> {
    const { session, connection } = await this.session(secret);
    const seat = this.seat(session);
    const locked = checkLocked(bundle);
    this.keep(session, connection);
    connection.bundles[seat] = locked;
    const returnLink = newSecret("r");
    connection.returnLinks[seat] = await hashSecret(returnLink);
    this.closeSessions((s) => s.connectionId === connection.id && s.seat === seat && Boolean(s.returning));
    return { returnLink };
  }

  /** The keys have changed since the return link was made */
  async keepBundle(secret: string | null, bundle: unknown): Promise<void> {
    const { session, connection } = await this.session(secret);
    const seat = this.seat(session);
    if (connection.returnLinks[seat]) connection.bundles[seat] = checkLocked(bundle);
  }

  private async byReturnLink(secret: string | null, returnLink: unknown): Promise<{ hash: string; connection: Connection; seat: Seat; bundle?: string }> {
    await this.sweep();
    const hash = typeof returnLink === "string" ? await hashSecret(returnLink) : "";
    for (const connection of this.connections.values()) {
      for (const seat of ["host", "guest"] as const) if (connection.returnLinks[seat] === hash) return { hash, connection, seat, bundle: connection.bundles[seat]! };
    }
    const here = await this.session(secret).catch(() => null);
    for (const connection of this.connections.values()) {
      const old = connection.retired.find((link) => link.hash === hash);
      // Pressed by the one who was let in: the link would only take away what they have
      if (old && here?.connection === connection && here.session.seat === old.seat) throw new Refused("already-in");
      if (old) return { ...old, connection };
    }
    throw new Refused(here?.session.enteredBy === hash ? "already-in" : "bad-link");
  }

  /** What is locked behind a return link, so the browser can try its code before anything changes. Nothing, when somebody was let in since */
  async peekReturn(secret: string | null, returnLink: unknown): Promise<{ bundle?: string }> {
    return { bundle: (await this.byReturnLink(secret, returnLink)).bundle };
  }

  /**
   * A new login. The link, the saved keys and the other browsers stay as they are until this browser says that
   * it has kept the keys (arrived()), so a reply lost on the way, or a closed tab, costs nobody their answers.
   */
  async useReturnLink(secret: string | null, returnLink: unknown, replace?: unknown): Promise<{ session: string; bundle?: string }> {
    const { hash, connection, seat, bundle } = await this.byReturnLink(secret, returnLink);
    await this.mayLeave(secret, replace, connection, seat);
    // Somebody was let in since. Then the link gives what the old browser has: to delete and to stop, as often as needed
    const as = bundle ? ({ returning: true, enteredBy: hash } as const) : ({ replaced: true } as const);
    return { session: await this.newSession(connection, seat, connection.people[seat]!, as), bundle };
  }

  /** The keys are kept in the new browser. From here the link is used, and the person's other browsers are signed out */
  async arrived(secret: string | null): Promise<void> {
    const { session, connection } = await this.session(secret);
    this.keep(session, connection);
  }

  private keep(session: Session, connection: Connection) {
    if (!session.returning) return;
    delete connection.returnLinks[session.seat!];
    delete connection.bundles[session.seat!];
    session.returning = undefined;
    // Not a browser somebody was let in instead of: it is the only place its owner can still delete from
    this.closeSessions((s) => s !== session && !s.replaced && s.connectionId === connection.id && s.seat === session.seat);
  }

  // ---- let in again by the other person, with new keys ----

  private closeReopening(connection: Connection) {
    const asker = connection.reopening?.asker;
    connection.reopening = null;
    if (asker) this.closeSessions((s) => s.id === asker.session);
  }

  /**
   * Two browsers say that one of the places is theirs: somebody asks for it, or the one who has it said no. Until it
   * is settled nobody gets the other's answers and nobody sends new ones, so neither a thief with a phone nor
   * somebody who asks for the other's place wins by it. Each still has their own, and can delete and stop.
   */
  private isDisputed({ reopening, refused }: Connection) {
    return Boolean(reopening?.asker || Object.values(refused).includes("open"));
  }

  private checkOpen(connection: Connection) {
    if (this.isDisputed(connection)) throw new Refused("disputed");
  }

  /** A link for the other person, who has lost their browser and their return link. A new one closes the old, until somebody has asked */
  async makeReopenLink(secret: string | null, card: unknown): Promise<{ reopenLink: string }> {
    const { session, connection } = await this.session(secret);
    const place = other(this.seat(session));
    if (connection.rounds.some((r) => r.round.stopped)) throw new Refused("stopped");
    if (!connection.rounds.some((r) => r.round.confirmed)) throw new Refused("not-confirmed");
    const locked = checkLocked(card);
    const reopenLink = newSecret("g");
    const hash = await hashSecret(reopenLink);
    this.checkOpen(connection);
    if (connection.refused[place]) throw new Refused("owner-said-no");
    if (this.now() < (connection.asked[place] ?? -Infinity) + TIMES.askAgain) throw new Refused("asked-lately");
    connection.reopening = { place, hash, card: locked, expiresAt: this.now() + TIMES.reopen };
    return { reopenLink };
  }

  private async byReopenLink(secret: string | null, link: unknown) {
    const here = await this.session(secret).catch(() => null);
    const hash = typeof link === "string" ? await hashSecret(link) : "";
    const connection = [...this.connections.values()].find((c) => c.reopening?.hash === hash);
    // Pressed again by the person who is waiting, or already in
    if (here?.session.enteredBy === hash) throw new Refused("already-in");
    if (!connection) throw new Refused("bad-link");
    const reopening = connection.reopening!;
    if (reopening.asker) throw new Refused("link-used");
    return { here, connection, reopening, place: reopening.place };
  }

  async peekReopen(secret: string | null, link: unknown): Promise<{ partner: string; me: string; seat: Seat; card: string }> {
    const { connection, place, reopening } = await this.byReopenLink(secret, link);
    return { partner: connection.people[other(place)]!.name, me: connection.people[place]!.name, seat: place, card: reopening.card };
  }

  /** The first who asks. Gets nothing yet. The person whose place it is sees it in their browser and can say no */
  async askReopen(secret: string | null, link: unknown, card: unknown, replace?: unknown): Promise<{ session: string }> {
    const { here, connection, place, reopening } = await this.byReopenLink(secret, link);
    const locked = await checkCard(card);
    if (here?.connection === connection && here.session.seat === other(place)) throw new Refused("own-link");
    await this.mayLeave(secret, replace, connection, place);
    const session = await this.newSession(connection, null, connection.people[place]!, { asking: place, enteredBy: reopening.hash });
    const id = this.sessions.get(await hashSecret(session))!.id;
    // Somebody else was faster while we were working
    if (reopening.asker || connection.reopening !== reopening) {
      this.closeSessions((s) => s.id === id);
      throw new Refused("link-used");
    }
    // Somebody who kept the login and only lost the keys asks from the old browser itself, so that one does not count
    const inUse = [...this.sessions.values()].some((s) => s !== here?.session && !s.replaced && s.connectionId === connection.id && s.seat === place && this.now() < s.seenAt + TIMES.inUse);
    const from = this.now() + (inUse ? TIMES.longObjection : TIMES.objection);
    reopening.asker = { session: id, card: locked, opening: null, from };
    connection.asked[place] = this.now();
    return { session };
  }

  /** The one who asks for the other person's place, when this person made the link */
  private askerFor(connection: Connection, seat: Seat) {
    const { reopening } = connection;
    const session = reopening?.place === other(seat) && [...this.sessions.values()].find((s) => s.id === reopening.asker?.session);
    if (!session) throw new Refused("bad-request");
    return { asker: reopening!.asker!, session };
  }

  private allGrants(connection: Connection) {
    return connection.rounds.flatMap(({ id, round }) =>
      (Object.entries(round.answers) as [Seat, { ref: string }][]).map(([from, { ref }]) => ({ round: id, from, answer: ref, grants: this.uploads.get(ref)!.grants }))
    );
  }

  /**
   * The keys this person's browser has to lock to the other's new key, after the wait. Also to answers this person may
   * not see: the key opens nothing without the answer, and that is handed out by the same rule as before (reach()).
   */
  async keysForOther(secret: string | null): Promise<{ keys: { round: string; from: Seat; answer: string; grant: string }[] }> {
    const { session, connection } = await this.session(secret);
    const seat = this.seat(session);
    if (this.now() < this.askerFor(connection, seat).asker.from) throw new Refused("wait");
    return { keys: this.allGrants(connection).flatMap(({ grants, ...about }) => (grants[seat] ? [{ ...about, grant: grants[seat] }] : [])) };
  }

  /**
   * "Yes, it is them", after comparing the code and after the wait. The answers get new locked keys, made by the
   * person who still had theirs. The old browser is out, but it keeps its own answers and can still delete and stop:
   * perhaps it was not them.
   */
  async letIn(secret: string | null, card: unknown, grants: unknown): Promise<void> {
    const { session, connection } = await this.session(secret);
    const seat = this.seat(session);
    const place = other(seat);
    const { asker, session: entering } = this.askerFor(connection, seat);
    if (!Array.isArray(grants)) throw new Refused("bad-request");
    if (asker.card.name !== card) throw new Refused("someone-else");
    if (!asker.opening) throw new Refused("compare-first");
    if (this.now() < asker.from) throw new Refused("wait");
    const given = new Map<unknown, string>();
    for (const { answer, grant } of grants as { answer: unknown; grant: unknown }[]) given.set(answer, checkLocked(grant));
    const answers = this.allGrants(connection);
    // Without its key an answer is lost for the one who comes in. One of them was replaced or added in the meantime
    if (answers.some((a) => a.grants[seat] && !given.has(a.answer))) throw new Refused("answer-changed");
    const kept = Object.fromEntries(answers.flatMap((a) => (a.from === place && a.grants[place] ? [[a.answer, a.grants[place]] as const] : [])));
    for (const a of answers) a.grants[place] = given.get(a.answer);
    for (const s of this.sessions.values()) if (!s.replaced && s.connectionId === connection.id && s.seat === place) Object.assign(s, { replaced: true, kept });
    const link = connection.returnLinks[place];
    if (link) connection.retired.push({ hash: link, seat: place });
    this.forget(connection, place);
    connection.cards[place] = asker.card;
    connection.opening = { card: asker.card.name, note: asker.opening };
    connection.reopening = null;
    delete connection.asked[place];
    entering.asking = undefined;
    entering.seat = place;
  }

  /**
   * No, from the one whose place it is ("mine") or from the one who made the link ("theirs"). Either way this request is
   * over for good. After the first nobody knows yet who was right, and the two stay closed to each other.
   */
  async refuseReopen(secret: string | null, whose: unknown): Promise<void> {
    const { session, connection } = await this.session(secret);
    const seat = this.seat(session);
    if (whose !== "mine" && whose !== "theirs") throw new Refused("bad-request");
    const place = whose === "mine" ? seat : other(seat);
    if (connection.reopening?.place !== place) return;
    if (whose === "mine" && connection.reopening.asker) connection.refused[place] = "open";
    this.closeReopening(connection);
  }

  /** "It was not them who asked": the other person's browser was right to say no, and the two are open to each other again */
  async trustOld(secret: string | null): Promise<void> {
    const { session, connection } = await this.session(secret);
    const place = other(this.seat(session));
    if (connection.refused[place]) connection.refused[place] = "settled";
  }

  /** The one who said no opens for a new link, for the day they lose their browser themselves */
  async allowAgain(secret: string | null): Promise<void> {
    const { session, connection } = await this.session(secret);
    const place = this.seat(session);
    if (connection.refused[place] === "settled") delete connection.refused[place];
  }
}
