/**
 * How the two find out that nobody sits between them, and how an answer shows who it is from.
 * Only the browser's own WebCrypto is used here (SHA-256 and ECDSA P-256).
 *
 * The code they read aloud is a "short authentication string" with a commitment before anything is shown. The
 * pattern is not ours:
 * - Bluetooth Core 5.4, Vol 3, Part H, 2.3.5.6.2 (Numeric Comparison): hash of public keys and a nonce first, then
 *   the nonces, then a number both screens show. This is the one we follow, with SHA-256 for its AES functions
 * - ZRTP, RFC 6189, 4.4.1.1: why the commitment leaves an attacker one guess, however fast the computer is
 * - Matrix client-server API, "Short Authentication String (SAS) verification": the form of the code, three
 *   numbers of 13 bits plus 1000, so 39 bits
 *
 * The order here, with M the one who made the link and A the one who opened it:
 * 1. M's card in the link: M's keys and commitment(M's keys, M's nonce)
 * 2. A's card: A's keys and A's nonce
 * 3. M's browser accepts one card for each link and only then shows M's nonce (talk.ts, "meet")
 * 4. A's browser checks the nonce against the commitment, and both work out the code
 * Whoever sits in between has to choose keys and nonces before the last one is known, and gets one guess in
 * 2^39 for every link somebody makes and sends. The two have to compare by voice or face to face: whoever has
 * taken over the account that carried the link can answer in writing.
 */
import type { Seat } from "../core/round.ts";

/** What one of the two asks the other to trust */
export interface Hand {
  seat: Seat;
  /** Locks answers to this person */
  publicKey: string;
  /** Shows that a key to an answer is from this person */
  signs: string;
}

const bytesOf = (text: string) => new TextEncoder().encode(text);
const toText = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromText = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/** JSON of a list of texts can only be read one way, so no two lists give the same bytes */
const digest = async (...parts: string[]) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytesOf(JSON.stringify(parts))));

/** Names a locked card without repeating it */
export const cardName = async (card: string) => toText(await digest("snakkespil svar card 1", card));

const parts = (hand: Hand, nonce: string) => [hand.seat, hand.publicKey, hand.signs, nonce];

/** Binds the one who made the link to their keys and a nonce nobody has seen yet */
export const commitment = async (talk: string, maker: Hand, nonce: string) => toText(await digest("snakkespil svar commitment 1", talk, ...parts(maker, nonce)));

/** The same on both screens when both have the same two hands and the same conversation */
export async function compareCode(talk: string, maker: Hand & { nonce: string }, answerer: Hand & { nonce: string }): Promise<string> {
  const [a, b, c, d, e] = await digest("snakkespil svar code 1", talk, ...parts(maker, maker.nonce), ...parts(answerer, answerer.nonce));
  return [(a << 5) | (b >> 3), ((b & 7) << 10) | (c << 2) | (d >> 6), ((d & 63) << 7) | (e >> 1)].map((n) => n + 1000).join(" ");
}

// ---- who an answer is from ----

const CURVE = { name: "ECDSA", namedCurve: "P-256" };
const SIGNATURE = { name: "ECDSA", hash: "SHA-256" };

export async function newSigner(): Promise<{ sign: string; signs: string }> {
  const { privateKey, publicKey } = await crypto.subtle.generateKey(CURVE, true, ["sign", "verify"]);
  return { sign: toText(await crypto.subtle.exportKey("pkcs8", privateKey)), signs: toText(await crypto.subtle.exportKey("raw", publicKey)) };
}

export async function signature(text: string, sign: string): Promise<string> {
  const key = await crypto.subtle.importKey("pkcs8", fromText(sign), CURVE, false, ["sign"]);
  return toText(await crypto.subtle.sign(SIGNATURE, key, bytesOf(text)));
}

/** Is this text from one of the people whose hands we trust? */
export async function isFrom(signers: string[], text: string, by: string): Promise<boolean> {
  for (const signs of signers) {
    const key = await crypto.subtle.importKey("raw", fromText(signs), CURVE, false, ["verify"]);
    if (await crypto.subtle.verify(SIGNATURE, key, fromText(by), bytesOf(text))) return true;
  }
  return false;
}
