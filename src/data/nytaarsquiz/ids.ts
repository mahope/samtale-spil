/**
 * The cards of the New Year quiz by id, in the order they are played and printed. Ids never change and are
 * the same in every language (src/__tests__/nytaarsquiz.test.ts). The adult track has one list for the Danish
 * and one for the English site; every other app language plays the English one, translated.
 */
import { AARET_DA, AARET_EN } from "./aaret-ids";
import type { Spor } from "./types";

const nr = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}-${i + 1}`);

export const BOERN_IDS = nr("boern", 20);
export const PAR_IDS = nr("par", 20);

/** The ids of every track in a language */
export function quizIds(code: string): Record<Spor, string[]> {
  return { aaret: code === "da" ? AARET_DA : AARET_EN, boern: BOERN_IDS, par: PAR_IDS };
}
