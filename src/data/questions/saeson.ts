import type { Category } from "@/types";
import type { CategoryText } from "@/data/categoryTexts";

/**
 * Two decks added for 2.3.0 (issue J1):
 * - "Nytår" (`nytaar`): looking back, looking ahead and the table on New Year's Eve. Free everywhere.
 *   Featured 26/12-6/1 and the source of "Dagens spørgsmål" 26/12-1/1 (src/lib/nytaar.ts).
 * - "36 spørgsmål" (`36-spoergsmaal`): the 36 questions from Aron et al. (1997), reworded, in three sets
 *   of rising depth. Free on the websites, locked in the apps (src/purchases/entitlements.ts).
 * Card ids are never changed or reused (favourites point at them).
 */

const nytaar = (n: number, text: string, depth: "let" | "medium" | "dyb" = "let") => ({
  id: `nytaar-${n}`,
  categoryId: "nytaar",
  text,
  depth,
});

const NYTAAR_KORT = [
  // Looking back
  nytaar(1, "Hvad var det bedste, der skete for dig i år?"),
  nytaar(2, "Hvilket øjeblik fra året vil du helst gemme og huske?"),
  nytaar(3, "Hvilken sang, serie eller bog blev årets for dig?"),
  nytaar(4, "Hvad fik dig til at grine allermest i år?"),
  nytaar(5, "Hvilken lille ting i hverdagen glædede dig mere, end du havde regnet med?"),
  nytaar(6, "Hvem er du kommet tættere på i år?", "medium"),
  nytaar(7, "Hvad har du lært om dig selv i år?", "medium"),
  nytaar(8, "Hvad er du stolt af fra året, som ikke så mange har lagt mærke til?", "medium"),
  nytaar(9, "Hvilken beslutning i år var rigtig, selv om den var svær at tage?", "medium"),
  nytaar(10, "Hvad ville du gøre anderledes, hvis du fik lov til at leve året om?", "medium"),
  nytaar(11, "Hvilken fejl i år endte med at lære dig noget?", "medium"),
  nytaar(12, "Hvem vil du gerne sige tak til for noget fra året, der gik?", "medium"),
  nytaar(13, "Hvad har været det sværeste i år, og hvad hjalp dig igennem?", "dyb"),
  nytaar(14, "Hvad har du sluppet i år, som du ikke savner?", "dyb"),
  // Looking ahead
  nytaar(15, "Hvad glæder du dig mest til i det nye år?"),
  nytaar(16, "Hvilket nytårsforsæt skal du aldrig nogensinde lave igen?"),
  nytaar(17, "Hvad vil du gerne lære i det nye år?"),
  nytaar(18, "Hvor vil du gerne hen i løbet af året?"),
  nytaar(19, "Hvilken ny vane vil du begynde på allerede i januar?"),
  nytaar(20, "Hvis det nye år fik en overskrift, hvad skulle der så stå?"),
  nytaar(21, "Hvilket forsæt har du, og hvad skal der til, for at det holder?", "medium"),
  nytaar(22, "Hvad vil du gøre mere af i det nye år, og hvad vil du gøre mindre af?", "medium"),
  nytaar(23, "Hvem vil du gerne bruge mere tid sammen med?", "medium"),
  nytaar(24, "Hvad skal du sige ja til i det nye år, og hvad skal du sige nej til?", "medium"),
  nytaar(25, "Hvad skal der til, for at det nye år bliver et godt år for dig?", "medium"),
  nytaar(26, "Hvilken drøm vil du gerne tage et skridt hen imod i det nye år?", "dyb"),
  nytaar(27, "Hvad er du lidt nervøs for i det nye år, og hvad kan hjælpe dig?", "dyb"),
  nytaar(28, "Hvad håber du, at du kan sige om dig selv næste nytårsaften?", "dyb"),
  // The table on New Year's Eve
  nytaar(29, "Hvad er din bedste nytårsaften nogensinde?"),
  nytaar(30, "Hvilken nytårstradition kunne du aldrig undvære?"),
  nytaar(31, "Hvad tror du, vi taler om, når vi sidder her igen om et år?"),
  nytaar(32, "Hvad tør du spå om det nye år, stort eller småt?"),
  nytaar(33, "Hvad er det bedste ved lige præcis den her aften?"),
  nytaar(34, "Hvilket øjeblik i år har vi haft sammen, som du vil huske?"),
  nytaar(35, "Hvad ønsker du til den, der sidder til højre for dig?", "medium"),
  nytaar(36, "Hvad har du lært af en af os ved bordet i år?", "medium"),
  nytaar(37, "Hvad vil du gerne have, at vi gør sammen i det nye år?", "medium"),
  nytaar(38, "Hvad skal vi gøre næste nytårsaften, så den bliver endnu bedre?", "medium"),
  nytaar(39, "Hvad vil du gerne sige til hver enkelt her ved bordet, nu hvor året slutter?", "dyb"),
  nytaar(40, "Hvis vi alle skulle love hinanden én ting i det nye år, hvad skulle det så være?", "dyb"),
];

const trekseks = (n: number, text: string, depth: "let" | "medium" | "dyb", opgave = false) => ({
  id: `s36-${n}`,
  categoryId: "36-spoergsmaal",
  text,
  depth,
  ...(opgave ? { type: "opgave" as const } : {}),
});

/**
 * The 36 questions of Aron, Melinat, Aron, Vallone and Bator (1997), "The Experimental Generation of
 * Interpersonal Closeness", in our own words. Set I (1-12) is light, set II (13-24) goes deeper, set III (25-36) deepest.
 */
const TREKSEKS_KORT = [
  // Set I
  trekseks(1, "Hvis du kunne vælge frit blandt alle levende mennesker, hvem skulle så sidde ved bordet til aftensmaden?", "let"),
  trekseks(2, "Vil du gerne være kendt? Hvad skulle du i givet fald være kendt for?", "let"),
  trekseks(3, "Øver du dig i, hvad du vil sige, før du ringer til nogen? Hvorfor?", "let"),
  trekseks(4, "Hvordan ser en helt perfekt dag ud for dig?", "let"),
  trekseks(5, "Hvornår sang du sidst for dig selv? Og for en anden?", "let"),
  trekseks(6, "Du kan blive 90 år og beholde enten en 30-åris krop eller en 30-åris hjerne resten af livet. Hvad vælger du?", "let"),
  trekseks(7, "Har du en fornemmelse af, hvordan du kommer til at dø?", "let"),
  trekseks(8, "Nævn tre ting, som I to har til fælles.", "let", true),
  trekseks(9, "Hvad i dit liv er du mest taknemmelig for?", "let"),
  trekseks(10, "Hvis du kunne ændre noget ved din opvækst, hvad skulle det så være?", "let"),
  trekseks(11, "Fortæl din livshistorie på fire minutter, så detaljeret som du kan nå.", "let", true),
  trekseks(12, "Hvis du i morgen kunne vågne op med en ny egenskab eller evne, hvilken skulle det så være?", "let"),
  // Set II
  trekseks(13, "En krystalkugle kan fortælle dig sandheden om dig selv, dit liv eller fremtiden. Hvad vil du vide?", "medium"),
  trekseks(14, "Er der noget, du længe har drømt om at gøre? Hvorfor har du ikke gjort det?", "medium"),
  trekseks(15, "Hvad er det største, du har nået i dit liv?", "medium"),
  trekseks(16, "Hvad sætter du højest i et venskab?", "medium"),
  trekseks(17, "Hvad er dit kæreste minde?", "medium"),
  trekseks(18, "Hvad er dit værste minde?", "medium"),
  trekseks(19, "Hvis du vidste, at du døde om et år, ville du så ændre noget ved den måde, du lever på nu? Hvorfor?", "medium"),
  trekseks(20, "Hvad betyder venskab for dig?", "medium"),
  trekseks(21, "Hvilken plads har kærlighed og ømhed i dit liv?", "medium"),
  trekseks(22, "Skiftes til at fortælle noget, du sætter pris på ved den anden. Fortæl fem ting hver.", "medium", true),
  trekseks(23, "Hvor tæt og varm er din familie? Var din barndom gladere end de fleste andres?", "medium"),
  trekseks(24, "Hvordan har du det med dit forhold til din mor?", "medium"),
  // Set III
  trekseks(25, "Sig tre sande sætninger, der begynder med »vi«. For eksempel: »Vi sidder begge her og føler …«", "dyb", true),
  trekseks(26, "Gør denne sætning færdig: »Jeg ville ønske, jeg havde nogen at dele … med.«", "dyb"),
  trekseks(27, "Hvis du skulle være tæt ven med den anden, hvad skulle vedkommende så vide om dig?", "dyb", true),
  trekseks(28, "Sig til den anden, hvad du kan lide ved vedkommende. Vær mere ærlig, end man plejer at være over for en, man lige har mødt.", "dyb", true),
  trekseks(29, "Fortæl om et pinligt øjeblik i dit liv.", "dyb"),
  trekseks(30, "Hvornår græd du sidst foran en anden? Og alene?", "dyb"),
  trekseks(31, "Fortæl den anden om noget, du allerede nu kan lide ved vedkommende.", "dyb", true),
  trekseks(32, "Er der noget, der er for alvorligt til at lave sjov med? Hvad?", "dyb"),
  trekseks(33, "Hvis du skulle dø i aften uden mulighed for at tale med nogen, hvad ville du så mest fortryde ikke at have sagt til nogen? Hvorfor har du ikke sagt det endnu?", "dyb"),
  trekseks(34, "Dit hjem brænder med alt, hvad du ejer. Efter at du har reddet dem, du holder af, og dyrene, kan du nå at redde én ting. Hvad vælger du, og hvorfor?", "dyb"),
  trekseks(35, "Hvem i din familie ville det være sværest for dig at miste? Hvorfor?", "dyb"),
  trekseks(36, "Fortæl om et problem, du går med, og spørg den anden, hvordan vedkommende ville tackle det. Bed bagefter om at få sagt, hvordan det lyder, som om du har det med det.", "dyb", true),
];

export const saesonCategories: Category[] = [
  {
    id: "nytaar",
    name: "Nytår",
    description: "Til nytårsaften og årsskiftet: året der gik, forsæt og ønsker og samtalen ved bordet",
    emoji: "🎆",
    color: "from-indigo-500 to-violet-700",
    questions: NYTAAR_KORT,
  },
  {
    id: "36-spoergsmaal",
    name: "36 spørgsmål",
    description: "Tre sæt, der bliver dybere, efter Aron m.fl. (1997). Til to, der vil komme tæt på",
    emoji: "💞",
    color: "from-fuchsia-500 to-rose-600",
    questions: TREKSEKS_KORT,
  },
];

export const saesonTexts: Record<string, CategoryText> = {
  "nytaar": {
    seoTitle: "Nytårsspørgsmål: 40 samtalekort til nytårsaften",
    metaDescription: "40 spørgsmål til nytårsaften: kig tilbage på året, tal om forsæt og ønsker for det nye år, og få en god snak ved bordet, før klokken slår tolv.",
    intro: "Mellem middagen og midnat er der tid til mere end at vente på fyrværkeriet. Kortene her tager jer med tilbage gennem året, frem mod det nye og rundt om bordet, så alle kommer til orde. Brug dem til familien, vennerne eller jer to.",
    passerTil: "Familier, vennegrupper og par, der fejrer nytår sammen. Spørgsmålene er lette at svare på, også for børn.",
    tips: ["Læg et kort ved hver tallerken, og lad gæsterne trække selv.", "Gem de dybe spørgsmål til lige før midnat, når der er faldet ro på.", "Skriv jeres ønsker ned, og læs dem op næste nytårsaften."],
  },
  "36-spoergsmaal": {
    seoTitle: "36 spørgsmål, der får jer tættere: spil dem online",
    metaDescription: "De 36 spørgsmål, der skal få to mennesker til at komme tæt på hinanden, omformuleret på dansk og delt i tre sæt. Spil dem gratis, og læs om studiet bag.",
    intro: "I 1997 bad psykologen Arthur Aron og hans kolleger fremmede om at stille hinanden 36 spørgsmål, der blev gradvist mere personlige. Efter 45 minutter følte deltagerne sig tættere på hinanden, end par af fremmede gjorde, når de bare småsnakkede. Her er spørgsmålene med vores egne ord, i de tre sæt fra studiet.",
    passerTil: "Par, nye kærester og venner, der vil kende hinanden bedre. Sæt rigeligt af tid, og svar på skift.",
    tips: ["Tag spørgsmålene i rækkefølge, for sættene bliver dybere.", "Begge svarer på hvert spørgsmål, og den, der trækker kortet, svarer først.", "Det er helt i orden at springe et spørgsmål over eller tage resten en anden dag."],
    forskning: "Aron, Melinat, Aron, Vallone og Bator (1997): »The Experimental Generation of Interpersonal Closeness«, Personality and Social Psychology Bulletin 23(4).",
  },
};
