/**
 * This person's keys, in this browser and nowhere else in the open. The server only ever gets them locked with
 * the code in a return link. Whoever can read this browser's storage can open the answers: that is what a login is.
 */
export interface Keys {
  /** The conversation they belong to */
  talk: string;
  /** This person's own secret key */
  me: string;
  /** The other person's public key. Known when the link has brought it, never taken from the server in the open */
  partner?: string;
  /** The secret in the invitation this person made, until the other person's key has come */
  link?: string;
  /** The same for a link that lets the other person in again */
  again?: string;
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
