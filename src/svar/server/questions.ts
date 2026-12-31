/**
 * Questions for two people who are not together right now, light ones first. Ids never change: a round
 * keeps its question's id and text. None of them are only for couples: people from 15 get them too. "svar-N" is only used here; the decks on the site have their own ids.
 */
export const DEMO_QUESTIONS = [
  "Hvilken lyd hører til dit hjem lige nu?",
  "Hvad har du grinet af siden i går?",
  "Hvad lå der altid i din skoletaske?",
  "Hvem lærte dig noget uden at vide det?",
  "Hvornår i denne uge kunne du have brugt selskab?",
  "Hvad tog du med hjemmefra, som du er glad for?",
].map((text, i) => ({ id: `svar-${i + 1}`, text }));
