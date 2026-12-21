/**
 * Rules of the New Year quiz (J4): the cards of a track, the score board and the saved run.
 * Plain functions, no React, so they can be tested.
 */
import type { QuizKort, QuizSpoergsmaal, QuizTexts, Spor } from "@/data/nytaarsquiz/types";

/** localStorage key of the saved run */
export const QUIZ_KEY = "samtale-spil-nytaarsquiz";
export const MAX_SPILLERE = 8;
const SPOR_LISTE: Spor[] = ["aaret", "boern", "par"];

/** Replaces {key} in a text */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}

/** The cards of a track, in the order of `ids` (src/data/nytaarsquiz/ids.ts) */
export function kortFor(spor: Spor, texts: Pick<QuizTexts, "aaret" | "boern" | "par">, ids: string[]): QuizKort[] {
  if (spor === "par") return ids.map((id) => ({ id, text: texts.par[id], svar: [], rigtig: -1, forklaring: "" }));
  const list: Record<string, QuizSpoergsmaal> = texts[spor];
  return ids.map((id) => ({ id, text: list[id].spoergsmaal, svar: list[id].svar, rigtig: list[id].rigtig, forklaring: list[id].forklaring }));
}

/** One run of one track */
export interface Runde {
  spillere: number;
  /** Teams instead of players: only the words change */
  hold: boolean;
  /** The card on screen (0-based); the run is over when it equals the number of cards */
  indeks: number;
  point: number[];
  /** Quiz: the answer chosen. Couples: 1 when the guess was right, 0 when wrong. Null before */
  svaret: number | null;
}

export function minSpillere(spor: Spor): number {
  return spor === "par" ? 2 : 1;
}

export function nyRunde(spor: Spor, spillere: number, hold = false): Runde {
  const n = Math.min(MAX_SPILLERE, Math.max(minSpillere(spor), Math.round(spillere) || 0));
  return { spillere: n, hold, indeks: 0, point: Array(n).fill(0), svaret: null };
}

/** Whose turn it is: the one who answers (quiz) or who answers in secret (couples) */
export function iTur(r: Runde): number {
  return r.indeks % r.spillere;
}

/** Couples' track: the one who guesses is the next in line */
export function gaetter(r: Runde): number {
  return (r.indeks + 1) % r.spillere;
}

/** The player who can win a point on this card */
function modtager(r: Runde, spor: Spor): number {
  return spor === "par" ? gaetter(r) : iTur(r);
}

/** Answers the card on screen: `valg` is the answer index (quiz) or 1/0 for a right/wrong guess (couples). A second answer does nothing. */
export function besvar(r: Runde, spor: Spor, kort: QuizKort, valg: number): Runde {
  if (r.svaret !== null) return r;
  const rigtigt = spor === "par" ? valg === 1 : valg === kort.rigtig;
  const point = r.point.slice();
  if (rigtigt) point[modtager(r, spor)] += 1;
  return { ...r, svaret: valg, point };
}

export function erRigtigt(r: Runde, spor: Spor, kort: QuizKort): boolean {
  if (r.svaret === null) return false;
  return spor === "par" ? r.svaret === 1 : r.svaret === kort.rigtig;
}

export function naeste(r: Runde): Runde {
  return { ...r, indeks: r.indeks + 1, svaret: null };
}

export function erFaerdig(r: Runde, antal: number): boolean {
  return r.indeks >= antal;
}

/** Indexes of the players with the most points (all of them on a tie) */
export function vindere(point: number[]): number[] {
  const top = Math.max(...point);
  return point.flatMap((p, i) => (p === top ? [i] : []));
}

export type Gemt = Partial<Record<Spor, Runde>>;

const erTal = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;

function gyldig(v: unknown, spor: Spor, antal: number): v is Runde {
  if (!v || typeof v !== "object") return false;
  const r = v as Runde;
  return (
    erTal(r.spillere) &&
    r.spillere >= minSpillere(spor) &&
    r.spillere <= MAX_SPILLERE &&
    typeof r.hold === "boolean" &&
    erTal(r.indeks) &&
    r.indeks <= antal &&
    Array.isArray(r.point) &&
    r.point.length === r.spillere &&
    r.point.every(erTal) &&
    (r.svaret === null || erTal(r.svaret))
  );
}

/** The saved runs, with every broken or outdated entry dropped */
export function laes(raw: string | null, antal: Record<Spor, number>): { spor: Spor | null; runder: Gemt } {
  try {
    const data = raw ? JSON.parse(raw) : null;
    const runder: Gemt = {};
    for (const s of SPOR_LISTE) if (gyldig(data?.runder?.[s], s, antal[s])) runder[s] = data.runder[s];
    const spor = SPOR_LISTE.includes(data?.spor) ? (data.spor as Spor) : null;
    return { spor, runder };
  } catch {
    return { spor: null, runder: {} };
  }
}

export function gem(spor: Spor | null, runder: Gemt): string {
  return JSON.stringify({ spor, runder });
}
