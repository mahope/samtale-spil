/**
 * The one place that knows how an answer is locked and where its bytes lie. The key model is not chosen
 * yet, so everything else goes through these two interfaces and never looks inside an answer.
 *
 * An AnswerLock can run in the browser (keys with the two people), on the server (key with us) or both:
 * the bytes pass the browser's lock, travel, pass the server's lock and are stored. Every stored answer
 * carries its lock's scheme, so answers locked in different ways can live side by side.
 */
import type { AnswerKind } from "./core/limits.ts";

export interface AnswerInfo {
  ref: string;
  kind: AnswerKind;
  /** Media type of the open answer, e.g. "video/mp4" */
  mime: string;
}

export interface AnswerLock {
  /** Stored with every answer and never reused for another way of locking */
  readonly scheme: string;
  /**
   * What the lock keeps out. Texts on the screen may promise no more than this:
   * "nothing", "stolen-storage" (somebody with a copy of the files) or "us" (whoever runs the server).
   */
  readonly protectsAgainst: "nothing" | "stolen-storage" | "us";
  seal(open: Blob, info: AnswerInfo): Promise<Blob>;
  unseal(sealed: Blob, info: AnswerInfo): Promise<Blob>;
}

export interface AnswerStore {
  create(ref: string): Promise<void>;
  /** Adds bytes at an offset and returns the new size. A piece sent twice is not stored twice */
  append(ref: string, offset: number, bytes: Uint8Array): Promise<number>;
  size(ref: string): Promise<number>;
  read(ref: string): Promise<Blob>;
  remove(ref: string): Promise<void>;
}

/**
 * No lock at all, for the test version with made-up people and made-up answers. The server refuses it
 * outside demo mode (service.ts), and the page shows a banner that says so.
 */
export const demoLock: AnswerLock = {
  scheme: "demo-unlocked",
  protectsAgainst: "nothing",
  seal: async (blob) => blob,
  unseal: async (blob) => blob,
};

export class WrongOffset extends Error {
  constructor(readonly size: number) {
    super("wrong offset");
    this.name = "WrongOffset";
  }
}

/** Keeps the bytes in memory: they are gone when the server stops, which is the point in the test version */
export class MemoryStore implements AnswerStore {
  private files = new Map<string, Uint8Array[]>();
  private total = 0;

  /** Full at half a gigabyte, so a test cannot take the memory from everything else on the machine */
  constructor(private readonly limit = 512 * 1024 * 1024) {}

  private pieces(ref: string) {
    const pieces = this.files.get(ref);
    if (!pieces) throw new Error("no such answer");
    return pieces;
  }

  async create(ref: string) {
    this.files.set(ref, []);
  }

  async size(ref: string) {
    return this.pieces(ref).reduce((n, piece) => n + piece.byteLength, 0);
  }

  async append(ref: string, offset: number, bytes: Uint8Array) {
    const size = await this.size(ref);
    // The reply to the last piece was lost and it came again
    if (offset + bytes.byteLength === size) return size;
    if (offset !== size) throw new WrongOffset(size);
    if (this.total + bytes.byteLength > this.limit) throw new Error("the test version is full");
    this.total += bytes.byteLength;
    this.pieces(ref).push(bytes.slice());
    return size + bytes.byteLength;
  }

  async read(ref: string) {
    return new Blob(this.pieces(ref) as BlobPart[]);
  }

  async remove(ref: string) {
    if (this.files.has(ref)) this.total -= await this.size(ref);
    this.files.delete(ref);
  }

  /** For tests: how many answers lie here */
  get count() {
    return this.files.size;
  }
}
