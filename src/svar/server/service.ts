/**
 * The server's side of "Svar hver for sig": who is asking, and what the rules (core/round.ts) say they
 * may do. It holds no rules of its own about who sees what. State is in memory while this is a test
 * version; the database comes when the key model is chosen.
 */
import { MAX_BYTES, TIMES, checkMedia, checkText, type AnswerKind, type AnswerProblem } from "../core/limits.ts";
import { nextDaily } from "../core/daily.ts";
import { apply, canReadOwn, lockedBecause, newRound, other, viewFor, type Command, type Refusal, type Round, type RoundView, type Seat } from "../core/round.ts";
import { WrongOffset, type AnswerInfo, type AnswerLock, type AnswerStore } from "../vault.ts";

export type Reason =
  | Refusal
  | AnswerProblem
  | "bad-request"
  | "no-session"
  | "bad-link"
  | "link-expired"
  | "link-used"
  | "not-ready"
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

interface Upload {
  owner: string;
  info: AnswerInfo;
  scheme: string;
  expected: number;
  seconds: number;
  roundId: string;
  startedAt: number;
  state: "open" | "finishing" | "done";
}

interface Connection {
  id: string;
  people: Partial<Record<Seat, Person>>;
  /** Two words both see, so the host can ask whether it is the right person */
  words: string | null;
  invitation: { hash: string; expiresAt: number } | null;
  returnLinks: Partial<Record<Seat, string>>;
  rounds: { id: string; round: Round }[];
}

/** Somebody with a cookie. A guest has no seat until their whole answer is here and was first */
interface Session {
  id: string;
  connectionId: string;
  seat: Seat | null;
  person: Person;
}

export interface StateView {
  seat: Seat | "answering";
  me: Person["name"];
  /** The other person's name. The host only sees it when an answer has come */
  partner: string | null;
  words: string | null;
  rounds: (RoundView & { id: string })[];
}

const ADJECTIVES = ["blå", "rød", "grøn", "gul", "stille", "lille", "rund", "varm", "skæv", "lodden", "blank", "sejlende"];
const NOUNS = ["gynge", "kande", "lygte", "cykel", "sky", "paraply", "trappe", "knap", "due", "kuffert", "trompet", "havelåge"];

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** Every secret starts with sv_, so filters and tests can look for it */
export const newSecret = (kind: "i" | "r" | "s") => `sv_${kind}_${b64url(crypto.getRandomValues(new Uint8Array(32)))}`;
/** Only this is kept: a copy of the database opens nothing. The secrets are 256 random bits, so a plain hash is enough */
export const hashSecret = async (secret: string) => b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret))));
const pickOne = (list: string[]) => list[crypto.getRandomValues(new Uint32Array(1))[0] % list.length];

const checkPerson = (person: Person): Person => {
  const name = typeof person?.name === "string" ? person.name.trim().replace(/\s+/g, " ") : "";
  if (!name || [...name].length > 30 || (person.age !== "15-17" && person.age !== "18+")) throw new Refused("bad-request");
  return { name, age: person.age };
};

export interface ServiceOptions {
  store: AnswerStore;
  /** The server's own lock, on top of whatever the browser did */
  lock: AnswerLock;
  /** Made-up people only. The one mode where an answer may lie unlocked */
  demo: boolean;
  questions: readonly { id: string; text: string }[];
  now?: () => number;
}

export class SvarService {
  private connections = new Map<string, Connection>();
  private sessions = new Map<string, Session>();
  private uploads = new Map<string, Upload>();
  private readonly now: () => number;

  constructor(private readonly options: ServiceOptions) {
    if (!options.demo && options.lock.protectsAgainst === "nothing") throw new Error("An unlocked store is only for the demo");
    this.now = options.now ?? Date.now;
  }

  // ---- who is asking ----

  private async session(secret: string | null): Promise<{ session: Session; connection: Connection }> {
    const session = secret ? this.sessions.get(await hashSecret(secret)) : undefined;
    const connection = session && this.connections.get(session.connectionId);
    if (!session || !connection) throw new Refused("no-session");
    return { session, connection };
  }

  private async newSession(connection: Connection, seat: Seat | null, person: Person): Promise<string> {
    const secret = newSecret("s");
    this.sessions.set(await hashSecret(secret), { id: crypto.randomUUID(), connectionId: connection.id, seat, person });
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

  async start(person: Person, questionId?: string): Promise<{ session: string }> {
    const host = checkPerson(person);
    const question = questionId ? this.options.questions.find((q) => q.id === questionId) : this.options.questions[0];
    if (!question) throw new Refused("bad-request");
    const connection: Connection = {
      id: crypto.randomUUID(),
      people: { host },
      words: null,
      invitation: null,
      returnLinks: {},
      rounds: [{ id: crypto.randomUUID(), round: newRound(question, this.now()) }],
    };
    this.connections.set(connection.id, connection);
    return { session: await this.newSession(connection, "host", host) };
  }

  /** A link for one person. A new one closes the old. The host answers first, so something is waiting */
  async invite(secret: string | null): Promise<{ invitation: string; expiresAt: number }> {
    const { session, connection } = await this.session(secret);
    if (session.seat !== "host") throw new Refused("not-host");
    const round = connection.rounds[0].round;
    if (connection.people.guest) throw new Refused("link-used");
    if (round.stopped) throw new Refused("stopped");
    if (!canReadOwn(round, "host", this.now())) throw new Refused("answer-first");
    const invitation = newSecret("i");
    connection.invitation = { hash: await hashSecret(invitation), expiresAt: this.now() + TIMES.invitation };
    return { invitation, expiresAt: connection.invitation.expiresAt };
  }

  private async byInvitation(invitation: unknown): Promise<Connection> {
    const hash = typeof invitation === "string" ? await hashSecret(invitation) : "";
    const connection = [...this.connections.values()].find((c) => c.invitation?.hash === hash);
    if (!connection || connection.rounds[0].round.stopped) throw new Refused("bad-link");
    if (connection.people.guest) throw new Refused("link-used");
    return connection;
  }

  /** What a link shows before its reader has done anything: a name. Looking does not use the link up */
  async peek(invitation: unknown): Promise<{ host: string; expired: boolean }> {
    const connection = await this.byInvitation(invitation);
    return { host: connection.people.host!.name, expired: this.now() >= connection.invitation!.expiresAt };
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

  async join(invitation: unknown, person: Person): Promise<{ session: string }> {
    const guest = checkPerson(person);
    return { session: await this.newSession(await this.openInvitation(invitation), null, guest) };
  }

  // ---- an answer on its way ----

  async begin(secret: string | null, roundId: unknown, about: { kind: AnswerKind; mime: string; bytes: number; seconds: number; scheme: string }): Promise<{ ref: string }> {
    const { session, connection } = await this.session(secret);
    const entry = this.entry(connection, roundId);
    if (!["video", "audio", "text"].includes(about.kind) || !/^(video|audio)\/(mp4|webm)|^text\/plain/.test(about.mime)) throw new Refused("bad-request");
    if (!Number.isSafeInteger(about.bytes) || typeof about.seconds !== "number" || typeof about.scheme !== "string") throw new Refused("bad-request");
    if (!this.options.demo && about.scheme === "demo-unlocked") throw new Refused("bad-request");
    // The seconds are the browser's own word; the bytes are counted here
    const problem = about.kind === "text" ? (about.bytes > MAX_BYTES ? "too-big" : null) : checkMedia(about.kind, about.seconds, about.bytes);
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
      info: { ref, kind: about.kind, mime: about.mime.split(";")[0] },
      scheme: about.scheme,
      expected: about.bytes,
      seconds: about.seconds,
      roundId: entry.id,
      startedAt: this.now(),
      state: "open",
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
    if (upload.state !== "open") throw new Refused("nothing-arriving");
    if (!Number.isSafeInteger(offset) || offset < 0) throw new Refused("bad-request");
    if (offset + bytes.byteLength > upload.expected) throw new Refused("too-big");
    try {
      return { size: await this.options.store.append(name, offset, bytes) };
    } catch (error) {
      if (error instanceof WrongOffset) throw new Refused("wrong-offset", error.size);
      throw error;
    }
  }

  /** The answer counts from here. For a guest this is also what uses the link: first whole answer wins */
  async finish(secret: string | null, ref: unknown): Promise<void> {
    const { session, connection, upload, ref: name } = await this.upload(secret, ref);
    const { store, lock } = this.options;
    // The reply was lost and the browser asked again
    if (upload.state === "done") return;
    if (upload.state === "finishing" || (await store.size(name)) !== upload.expected) throw new Refused("not-ready");
    upload.state = "finishing";
    try {
      const open = await store.read(name);
      if (upload.info.kind === "text" && upload.scheme === "demo-unlocked") {
        const problem = checkText(await open.text());
        if (problem) throw new Refused(problem);
      }
      // Locked before it counts, so nobody can ever fetch it in between
      const sealed = new Uint8Array(await (await lock.seal(open, upload.info)).arrayBuffer());
      await store.remove(name);
      await store.create(name);
      await store.append(name, 0, sealed);
      const replaced = this.arrive(session, connection, upload);
      upload.state = "done";
      await this.discard(replaced);
    } catch (error) {
      if (upload.state !== "done") await this.discard([name]);
      throw error;
    }
  }

  /** No awaits in here: two people who finish at the same moment must not both get the seat */
  private arrive(session: Session, connection: Connection, upload: Upload): string[] {
    const entry = this.entry(connection, upload.roundId);
    const { ref, kind } = upload.info;
    const now = this.now();
    const seat = session.seat ?? "guest";
    let round = entry.round;
    if (!session.seat) {
      if (connection.people.guest) throw new Refused("link-used");
      if (!connection.invitation) throw new Refused("bad-link");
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
      connection.words = `${pickOne(ADJECTIVES)} ${pickOne(NOUNS)}`;
    }
    return result.discard;
  }

  async cancel(secret: string | null, ref: unknown): Promise<void> {
    const { session, connection, upload, ref: name } = await this.upload(secret, ref);
    if (upload.state !== "open") throw new Refused("nothing-arriving");
    if (session.seat) await this.run(this.entry(connection, upload.roundId), session.seat, { type: "cancel", ref: name });
    else await this.discard([name]);
  }

  // ---- what each of them sees ----

  async state(secret: string | null): Promise<StateView> {
    const { session, connection } = await this.session(secret);
    const now = this.now();
    if (!session.seat) {
      if (connection.people.guest) throw new Refused("link-used");
      const { id, round } = connection.rounds[0];
      // Answering, not in yet: the question and nothing about the host's answer beyond that it waits
      return { seat: "answering", me: session.person.name, partner: connection.people.host!.name, words: null, rounds: [{ id, ...viewFor(round, "guest", now) }] };
    }
    const partner = connection.people[other(session.seat)];
    return {
      seat: session.seat,
      me: session.person.name,
      partner: partner?.name ?? null,
      words: connection.words,
      rounds: connection.rounds.map(({ id, round }) => ({ id, ...viewFor(round, session.seat!, now) })),
    };
  }

  /** The bytes of an answer. The rule is asked again here, whatever the screen showed */
  async read(secret: string | null, roundId: unknown, whose: unknown): Promise<{ bytes: Blob; mime: string; scheme: string }> {
    const { session, connection } = await this.session(secret);
    const entry = this.entry(connection, roundId);
    if (!session.seat) throw new Refused("answer-first");
    if (whose !== "mine" && whose !== "theirs") throw new Refused("bad-request");
    if (whose === "theirs") {
      const locked = lockedBecause(entry.round, session.seat, this.now());
      if (locked) throw new Refused(locked);
    } else if (!canReadOwn(entry.round, session.seat, this.now())) throw new Refused("no-answer");
    const ref = entry.round.answers[whose === "mine" ? session.seat : other(session.seat)]!.ref;
    const { info, scheme } = this.uploads.get(ref)!;
    // Marked as opened before the bytes leave, so the owner cannot swap it while it is being watched
    if (whose === "theirs") await this.run(entry, session.seat, { type: "open" });
    const bytes = await this.options.lock.unseal(await this.options.store.read(ref), info);
    return { bytes, mime: info.mime, scheme };
  }

  // ---- decisions ----

  async confirm(secret: string | null, roundId: unknown) {
    const { session, connection } = await this.session(secret);
    await this.run(this.entry(connection, roundId), this.seat(session), { type: "confirm" });
  }

  /** "It is not him": the stranger's answer, name and access go, and the host can make a new link */
  async reject(secret: string | null, roundId: unknown) {
    const { session, connection } = await this.session(secret);
    await this.run(this.entry(connection, roundId), this.seat(session), { type: "reject" });
    delete connection.people.guest;
    delete connection.returnLinks.guest;
    connection.words = null;
    connection.invitation = null;
    const strangers = new Set([...this.sessions.values()].filter((s) => s.connectionId === connection.id && s.seat !== "host").map((s) => s.id));
    await this.discard([...this.uploads].filter(([, u]) => strangers.has(u.owner)).map(([ref]) => ref));
    this.closeSessions((s) => strangers.has(s.id));
  }

  async remove(secret: string | null, roundId: unknown) {
    const { session, connection } = await this.session(secret);
    await this.run(this.entry(connection, roundId), this.seat(session), { type: "delete" });
  }

  /** One press closes both ways, in every round. Each keeps their own answers */
  async stop(secret: string | null) {
    const { session, connection } = await this.session(secret);
    connection.invitation = null;
    for (const entry of connection.rounds) if (!entry.round.stopped) await this.run(entry, this.seat(session), { type: "stop" });
  }

  /** Today's question, if it is time. Asking again the same day changes nothing */
  async daily(secret: string | null): Promise<{ started: boolean; reason?: string }> {
    const { session, connection } = await this.session(secret);
    this.seat(session);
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

  /** As secret as a login. A new one closes the old */
  async makeReturnLink(secret: string | null): Promise<{ returnLink: string }> {
    const { session, connection } = await this.session(secret);
    const returnLink = newSecret("r");
    connection.returnLinks[this.seat(session)] = await hashSecret(returnLink);
    return { returnLink };
  }

  /** Works once: every other browser for that person is signed out, and a new link has to be made */
  async useReturnLink(returnLink: unknown): Promise<{ session: string }> {
    const hash = typeof returnLink === "string" ? await hashSecret(returnLink) : "";
    for (const connection of this.connections.values()) {
      for (const seat of ["host", "guest"] as const) {
        if (connection.returnLinks[seat] !== hash) continue;
        delete connection.returnLinks[seat];
        this.closeSessions((s) => s.connectionId === connection.id && s.seat === seat);
        return { session: await this.newSession(connection, seat, connection.people[seat]!) };
      }
    }
    throw new Refused("bad-link");
  }
}
