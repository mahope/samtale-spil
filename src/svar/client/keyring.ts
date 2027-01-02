/**
 * This person's keys, in this browser and nowhere else in the open. The server only ever gets them locked with
 * the code in a return link. Whoever can read this browser's storage can open the answers: that is what a login is.
 * So nothing else may run on this address: it stays an address of its own, with the strict policy in demo-server.ts.
 */
import type { Hand } from "./proof.ts";

/** Somebody this browser has worked out a code with */
export interface Met extends Hand {
  /** Name of the card they came with (cardName) */
  card: string;
  /** The code both screens show */
  code: string;
}

/** A link this person made, until its work is done */
export interface Made {
  /** The secret part, which the server never gets */
  code: string;
  /** Shown to one person and never to a second */
  nonce: string;
  met?: Met;
  /** This person said yes to "met", and the server has perhaps not heard it */
  yes?: true;
}

/** A link this person opened */
export interface Came {
  code: string;
  nonce: string;
  /** The one who made it, as the link told */
  maker: Hand;
  /** Name of the maker's card */
  card: string;
  commitment: string;
  /** The code this person said yes to, when the server has perhaps not heard it */
  yes?: string;
}

export interface Keys {
  /** The conversation they belong to */
  talk: string;
  /** This person's own secret key */
  me: string;
  /** This person's own keys for showing who an answer is from: the secret one and the public one */
  sign: string;
  signs: string;
  /** The other person. Known when this person has compared the code and said yes, and never before */
  partner?: Met;
  /** Everybody whose word on an answer counts: this person, the other, and the keys the other had before */
  signers: string[];
  /** The invitation this person made */
  link?: Made;
  /** The same for a link that lets the other person in again */
  again?: Made;
  /** The link this person came with */
  came?: Came;
  /** How many links have been made here. Each one is a guess for whoever sits in between */
  links: number;
  /** The code in this person's return link, so what is saved behind it can follow along */
  code?: string;
}

const SHELF = "svar-noegler";
/** For a browser that will not store anything: the keys last as long as the page */
let held: string | null = null;

/** One conversation at a time, like the login */
export function readKeys(talk: string): Keys | null {
  let saved = held;
  try {
    // What was cleared from the storage is gone, also when the page remembers it
    saved ??= localStorage.getItem(SHELF);
  } catch {
    // Storage is closed
  }
  const keys = saved ? (JSON.parse(saved) as Keys) : null;
  return keys?.talk === talk ? keys : null;
}

/**
 * One tab at a time: without it two tabs could each keep a card of their own for the same link, and show the nonce
 * to both. A browser without the Web Locks API (Safari before 15.4) goes on without it.
 */
export async function alone<T>(work: () => T): Promise<T> {
  const { locks } = navigator as { locks?: LockManager };
  if (!locks) return work();
  let result: T;
  await locks.request(SHELF, () => {
    result = work();
  });
  return result!;
}

/** False when the browser will not store them, and they go with the page */
export function storeKeys(keys: Keys): boolean {
  const saved = JSON.stringify(keys);
  try {
    localStorage.setItem(SHELF, saved);
    held = null;
    return true;
  } catch {
    held = saved;
    return false;
  }
}
