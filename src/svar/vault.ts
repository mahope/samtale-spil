/**
 * Where the locked answers lie. They are locked in the browser (client/age.ts), and the server has no key:
 * it can only see that something looks like a locked file, and refuses everything else.
 */

/** Every file in the age format begins with this line (age-encryption.org/v1) */
export const AGE_HEADER = "age-encryption.org/v1\n";
/** Small locked things travel in JSON as text, in the same format's text form */
export const AGE_TEXT_BEGIN = "-----BEGIN AGE ENCRYPTED FILE-----";

export interface AnswerStore {
  create(ref: string): Promise<void>;
  /** Adds bytes at an offset and returns the new size. A piece sent twice is not stored twice */
  append(ref: string, offset: number, bytes: Uint8Array): Promise<number>;
  size(ref: string): Promise<number>;
  read(ref: string): Promise<Blob>;
  remove(ref: string): Promise<void>;
}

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
