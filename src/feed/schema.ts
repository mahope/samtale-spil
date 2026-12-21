import { verifyAsync } from "@noble/ed25519";
import { decks } from "@/data/decks";
import type { Question } from "@/types";

export const PUBLIC_KEY = "NPK2Rm1v8j/A57tbYXLtyGPrb3uwKdfknad7Ugo3klw=";

export interface SourceDeck {
  id: string;
  name: string;
  description: string;
  group: string;
  color: string;
  access: "gratis" | "alle";
  questions: Question[];
}
export interface Entry extends Omit<SourceDeck, "questions"> {
  addedAt: string | null;
  hash: string;
}
export interface Manifest {
  contentVersion: number;
  contentHash: string;
  locales: Record<string, Entry[]>;
}
export type FeedDeck = Entry & { questions: Question[] };

export const pathFor = (lang: string, d: Entry) => `decks/${lang}/${d.id}.${d.hash}.json`;
const bytes = (s: string) => new TextEncoder().encode(s);
const decode = (s: string) => Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0));
export async function digest(text: string) {
  const hash = await crypto.subtle.digest("SHA-256", bytes(text));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

const id = /^[a-z0-9][a-z0-9-]{0,79}$/;
const hash = /^[a-f0-9]{64}$/;
export function validateEntry(d: Entry) {
  if (
    !id.test(d.id) ||
    ["ny", "new", "voksne", "udfordringer", "custom", "shuffle-all", "gaet"].includes(d.id) ||
    !id.test(d.group) ||
    !hash.test(d.hash) ||
    !Object.hasOwn(decks, d.color) ||
    !["gratis", "alle"].includes(d.access) ||
    !d.name.trim() ||
    !d.description.trim() ||
    (d.addedAt !== null && !/^\d{4}-\d{2}-\d{2}$/.test(d.addedAt))
  )
    throw Error("Invalid deck metadata");
}

export function validateCards(deckId: string, cards: Question[], seen: Set<string>) {
  if (!Array.isArray(cards) || !cards.length) throw Error("Empty deck");
  for (const q of cards) {
    if (
      !id.test(q.id) ||
      /^(adult|hot)-/.test(q.id) ||
      seen.has(q.id) ||
      q.categoryId !== deckId ||
      !q.text.trim() ||
      !["let", "medium", "dyb"].includes(q.depth) ||
      (q.type !== undefined && !["spoergsmaal", "opgave", "peg", "jeg-har-aldrig"].includes(q.type))
    ) {
      throw Error(`Invalid card ${q.id}`);
    }
    seen.add(q.id);
  }
}

export async function verifyManifest(raw: string, signature: string, key = PUBLIC_KEY): Promise<Manifest> {
  if (!(await verifyAsync(decode(signature), bytes(raw), decode(key), { zip215: false }))) throw Error("Invalid signature");
  const m: Manifest = JSON.parse(raw);
  if (
    !Number.isSafeInteger(m.contentVersion) ||
    m.contentVersion < 1 ||
    (await digest(JSON.stringify(m.locales))) !== m.contentHash
  )
    throw Error("Invalid manifest");
  return m;
}
