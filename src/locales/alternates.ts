import { localeDecks as en } from "@/locales/en/decks";
import { categoryTexts } from "@/data/categoryTexts";
import { SITES } from "@/locales/sites";

export { homeLanguages } from "@/locales/sites";

/**
 * hreflang links between snakkespil.dk and goodtalkcards.com (issue #30). Both sites import
 * this in server metadata only, so the English card texts never reach a Danish client bundle.
 */
const enSlug: Record<string, string> = Object.fromEntries(Object.entries(en).map(([id, d]) => [id, d.slug]));

/** The landing pages for the 36 questions (Aron et al. 1997), one per site: hreflang between the two */
export const trekseksLanguages = { da: `${SITES.da}/36-spoergsmaal/`, en: `${SITES.en}/36-questions/` };

/** The Juleaften landing pages (J6), one per site: hreflang between the two */
export const julLanguages = { da: `${SITES.da}/juleaften/`, en: `${SITES.en}/christmas/` };

/** The New Year quiz pages (J4), one per site: hreflang between the two */
export const quizLanguages = { da: `${SITES.da}/nytaarsquiz/`, en: `${SITES.en}/new-years-quiz/` };

export const quizPrintLanguages = { da: `${SITES.da}/nytaarsquiz/print/`, en: `${SITES.en}/new-years-quiz/print/` };

/** The same deck on both sites, or undefined when it only exists in Danish */
export function deckLanguages(deckId: string): Record<string, string> | undefined {
  const slug = enSlug[deckId];
  // Both ends must exist: the Danish landing page needs its texts (spoergsmaal/[slug] only builds those)
  if (!slug || !categoryTexts[deckId]) return undefined;
  return { da: `${SITES.da}/spoergsmaal/${deckId}/`, en: `${SITES.en}/questions/${slug}/` };
}
