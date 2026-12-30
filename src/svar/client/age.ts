/**
 * The only file that touches the age library (the format is described at age-encryption.org/v1).
 * There is no cryptography of our own here: the format, the keys and the way a stream is cut up are age's.
 *
 * - an answer is locked as a stream to a key made for that answer alone
 * - a note is a small locked piece of JSON, for one person's key or for a secret from a link
 */
import { armor, Decrypter, Encrypter, generateIdentity, identityToRecipient } from "age-encryption";
import { CallFailed } from "./api.ts";

/**
 * age stretches a passphrase, so a short one is slow to guess. Ours are 256 random bits that nobody can guess,
 * so the stretching is kept low and an old phone does not have to wait.
 */
const STRETCH = 10;

/** A secret for a link: 32 random bytes in 43 letters that an address can hold */
export const newCode = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const newKey = generateIdentity;
export const publicKey = identityToRecipient;

export async function sealNote(note: object, to: { publicKey: string } | { code: string }): Promise<string> {
  const encrypter = new Encrypter();
  if ("code" in to) {
    encrypter.setPassphrase(to.code);
    encrypter.setScryptWorkFactor(STRETCH);
  } else encrypter.addRecipient(to.publicKey);
  return armor.encode(await encrypter.encrypt(JSON.stringify(note)));
}

export async function openNote<T>(sealed: string, by: { key: string } | { code: string }): Promise<T> {
  try {
    const decrypter = new Decrypter();
    if ("code" in by) decrypter.addPassphrase(by.code);
    else decrypter.addIdentity(by.key);
    return JSON.parse(await decrypter.decrypt(armor.decode(sealed), "text")) as T;
  } catch {
    // Wrong key and changed on the way look the same from here, and neither may be used
    throw new CallFailed("wrong-key");
  }
}

export interface Sealed {
  /** Opens this one answer and nothing else */
  key: string;
  size: number;
  stream: ReadableStream<Uint8Array>;
}

/** Locks while it is read: only the piece on its way is in memory, however long the video is */
export async function sealAnswer(open: Pick<Blob, "size" | "stream">): Promise<Sealed> {
  const key = await newKey();
  const encrypter = new Encrypter();
  encrypter.addRecipient(await publicKey(key));
  const stream = await encrypter.encrypt(open.stream() as ReadableStream<Uint8Array>);
  return { key, size: stream.size(open.size), stream };
}

/** Every piece is checked before it comes out. A changed, moved or missing piece makes the stream fail */
export async function openAnswer(sealed: ReadableStream<Uint8Array>, key: string): Promise<ReadableStream<Uint8Array>> {
  const decrypter = new Decrypter();
  decrypter.addIdentity(key);
  return decrypter.decrypt(sealed);
}
