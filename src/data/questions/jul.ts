import type { Category } from "@/types";
import type { CategoryText } from "@/data/categoryTexts";

/**
 * Two Christmas Eve decks added for 2.3.0 (issue J6), free everywhere:
 * - "Juleaften med børn" (`juleaften-boern`): for families with children from about 5. At the table, while waiting
 *   and after dinner. Some cards the children answer, some they put to the grown-ups ("Spørg en voksen").
 * - "Juleaften uden børn" (`juleaften-uden-boern`): couples, friends and grown-up families. Traditions, memories,
 *   the year that went, gratitude and what Christmas means. Not 18+, fit for a table with in-laws.
 * Featured 21/12-25/12 and the source of "Dagens spørgsmål" on 24/12 (25/12 on the international sites), src/lib/jul.ts.
 * Nothing about gifts, the existence of Father Christmas, money or loss as a forced subject.
 * Card ids are never changed or reused (favourites point at them).
 */

const boern = (n: number, text: string, depth: "let" | "medium" = "let", opgave = false) => ({
  id: `julboern-${n}`,
  categoryId: "juleaften-boern",
  text,
  depth,
  ...(opgave ? { type: "opgave" as const } : {}),
});

const JULEAFTEN_BOERN_KORT = [
  // At the table: the children answer
  boern(1, "Hvad er det bedste ved juleaften?"),
  boern(2, "Hvad er din yndlingsjulemad, og hvad smager bedst ved den?"),
  boern(3, "Hvilken julesang er din favorit?"),
  boern(4, "Hvad lugter mest af jul for dig?"),
  boern(5, "Hvem tror du finder mandlen i risalamanden i år, og hvad gør du, hvis det bliver dig?"),
  boern(6, "Hvad er det hyggeligste ved at sidde sammen om bordet i aften?"),
  boern(7, "Hvis nissen kom forbi til middag, hvad skulle vi så give ham at spise?"),
  boern(8, "Hvis du kunne bestemme en ny juletradition for hele familien, hvad skulle den så være?"),
  boern(9, "Hvilket dyr ville du helst have siddende ved bordet i aften, og hvad skulle det have at spise?"),
  boern(10, "Hvis du var en julefigur, for eksempel en snemand, en nisse, en stjerne eller en engel, hvilken ville du så være?"),
  boern(11, "Hvad er det pæneste ved vores juletræ i år?"),
  boern(12, "Hvis du skulle finde på en ny julemad, hvad skulle den så hedde?"),
  boern(13, "Hvad er det sjoveste, du har set nogen gøre til jul?"),
  // The children put the question to the grown-ups
  boern(14, "Spørg en voksen ved bordet: Hvad var din bedste juleaften, da du var lille?", "medium"),
  boern(15, "Spørg en voksen: Hvad fik I at spise juleaften, da du var barn, og hvad kunne du ikke lide?", "medium"),
  boern(16, "Spørg en voksen: Hvad lavede du, mens du ventede på, at maden blev færdig, da du var barn?", "medium"),
  boern(17, "Spørg en voksen: Hvad var det sjoveste, der skete en jul, da du var på min alder?", "medium"),
  boern(18, "Spørg en voksen: Hvilken julekalender eller julefilm så du som barn, og hvad kan du huske ved den?", "medium"),
  boern(19, "Spørg en voksen: Hvilken juletradition fra din barndom vil du gerne give videre til os?", "medium"),
  boern(20, "Spørg en voksen: Hvordan pyntede I juletræet, da du var lille?", "medium"),
  boern(21, "Spørg en voksen: Hvilken julesang lærte du som barn, og vil du synge et vers for os?", "medium"),
  // Everyone
  boern(22, "Hvad er det bedste, vi har lavet sammen i julen?"),
  boern(23, "Sig én ting, du er glad for ved personen til højre for dig."),
  boern(24, "Hvem er bedst til at synge højt, når vi går rundt om juletræet?"),
  boern(25, "Hvad skal vi altid gøre juleaften, når vi har spist?"),
  boern(26, "Hvad er det sjoveste, nogen i familien har sagt eller gjort i julen?"),
  boern(27, "Hvem vil du gerne sige tak til i aften, og for hvad?", "medium"),
  boern(28, "Hvis du kunne ønske noget godt til alle mennesker i verden, hvad skulle det så være?", "medium"),
  boern(29, "Hvad skal vi finde på i morgen, når det er juledag?"),
  boern(30, "Hvilken sang skal vi alle sammen synge, før aftenen er slut?"),
  // While waiting: small tasks
  boern(31, "Syng første linje af en julesang, og lad de andre gætte, hvilken det er.", "let", true),
  boern(32, "Vis en julefigur uden at sige noget, og lad de andre gætte, hvem du er.", "let", true),
  boern(33, "Fortæl en historie om en nisse, hvor I siger ét ord hver, rundt om bordet.", "let", true),
  boern(34, "Find på så mange ord som muligt, der rimer på »jul«. Skiftes til I løber tør.", "let", true),
  boern(35, "Sid helt stille som et juletræ i ti sekunder, mens de andre prøver at få dig til at le uden at røre dig.", "let", true),
  boern(36, "Luk øjnene, og lyt i ti sekunder. Hvor mange lyde af jul kan I høre?", "let", true),
  boern(37, "Alle siger én ting ved bordet, der er rød eller grøn. Ingen må sige det samme som en anden.", "let", true),
  boern(38, "Spil »jeg kan se noget«, men kun med ting, der er røde. Skiftes til alle har haft en tur.", "let", true),
];

const uden = (n: number, text: string, depth: "let" | "medium" | "dyb" = "let") => ({
  id: `julvoksne-${n}`,
  categoryId: "juleaften-uden-boern",
  text,
  depth,
});

const JULEAFTEN_UDEN_BOERN_KORT = [
  // Traditions and the table
  uden(1, "Hvad er din bedste juletradition, og hvor kommer den fra?"),
  uden(2, "Hvad er den bedste julemad, du nogensinde har smagt, og hvem lavede den?"),
  uden(3, "Hvad har du de mest stædige meninger om ved julemaden?"),
  uden(4, "Hvilken julesang kan du ikke lade være med at synge med på?"),
  uden(5, "Hvad hører til en rigtig juleaften, og hvad kunne du godt undvære?"),
  uden(6, "Hvad gør I til jul, som andre måske synes er lidt mærkeligt?"),
  uden(7, "Hvilken tradition ville du savne mest, hvis den forsvandt?", "medium"),
  uden(8, "Hvilken ny tradition skulle vi starte næste år?"),
  // Memories and anecdotes
  uden(9, "Hvad er dit tidligste juleminde?"),
  uden(10, "Hvordan var juleaften hos dig, da du var barn?"),
  uden(11, "Hvilken juleaften husker du bedst, og hvorfor?", "medium"),
  uden(12, "Hvad er det sjoveste, der er sket til en jul i din familie?"),
  uden(13, "Fortæl om en jul, der ikke gik, som den skulle, men som du griner af i dag."),
  uden(14, "Hvad er din bedste juleanekdote?"),
  uden(15, "Hvem har gjort jul ekstra god for dig gennem årene?", "medium"),
  uden(16, "Hvad har du lært af de juletraditioner, du voksede op med?", "medium"),
  uden(17, "Hvad har du lavet juleaften, som du aldrig har lavet hverken før eller siden?"),
  uden(18, "Hvilken julestemning fra din barndom kan du finde igen i dag?", "medium"),
  // The year that went
  uden(19, "Hvad var det bedste, der skete for dig i år?"),
  uden(20, "Hvad er du stolt af at have fået gjort i år?", "medium"),
  uden(21, "Hvad har overrasket dig mest i år?"),
  uden(22, "Hvilket øjeblik fra året vil du gerne huske?"),
  uden(23, "Hvad har du lært i år, som du vil tage med ind i det nye?", "medium"),
  uden(24, "Hvem har gjort en forskel for dig i år?", "medium"),
  // Gratitude
  uden(25, "Hvad er du mest taknemmelig for lige nu?", "medium"),
  uden(26, "Hvem ved bordet vil du gerne sige tak til, og for hvad?", "medium"),
  uden(27, "Hvilken lille ting ved julen sætter du stor pris på?"),
  uden(28, "Hvad har nogen gjort for dig i år, som du ikke glemmer?", "medium"),
  // What Christmas means
  uden(29, "Hvad betyder julen for dig i dag, og hvordan er det ændret, siden du var barn?", "medium"),
  uden(30, "Hvis julen skulle handle om én ting, hvad skulle det så være?", "medium"),
  uden(31, "Hvad er det, der får en jul til at føles som jul?"),
  uden(32, "Hvad skal der til, for at du føler dig rigtig hjemme juleaften?", "medium"),
  uden(33, "Hvad vil du gerne gøre mere af i julen, og hvad mindre?"),
  uden(34, "Hvad hjælper dig, når julen bliver lidt for travl eller for meget?", "medium"),
  uden(35, "Julen er ikke let for alle. Hvad kunne vi gøre for at gøre den lidt lettere for dem, vi kender?", "dyb"),
  uden(36, "Hvad ønsker du til personen til venstre for dig i det nye år?", "medium"),
  uden(37, "Hvad håber du, at vi kan sige om den her aften om ti år?", "medium"),
  uden(38, "Hvad er det bedste ved lige præcis den her juleaften?"),
];

export const julCategories: Category[] = [
  {
    id: "juleaften-boern",
    name: "Juleaften med børn",
    description: "Til juleaften med børn: ved middagen, mens I venter og efter gaverne. Både børn og voksne svarer",
    emoji: "🎄",
    color: "from-red-600 to-rose-800",
    questions: JULEAFTEN_BOERN_KORT,
  },
  {
    id: "juleaften-uden-boern",
    name: "Juleaften uden børn",
    description: "Til par, venner og voksne familier: traditioner, minder, året der gik og hvad jul betyder",
    emoji: "🕯️",
    color: "from-emerald-700 to-green-900",
    questions: JULEAFTEN_UDEN_BOERN_KORT,
  },
];

export const julTexts: Record<string, CategoryText> = {
  "juleaften-boern": {
    seoTitle: "Juleaften med børn: 38 samtalekort og julespil til familien",
    metaDescription: "38 gratis samtalekort til juleaften med børn: spørgsmål, børn kan svare på, minder fra de voksnes barndom og små julespil, mens I venter. Uden spørgsmål om gaver.",
    intro: "Juleaften kan være lang, når man er lille: først maden, så træet, så ventetiden. Kortene her gør tiden til noget, I gør sammen. Nogle spørgsmål svarer børnene på, andre stiller de til de voksne om deres egen barndoms jul, og nogle er små julespil, der kan klares ved bordet.",
    passerTil: "Familier med børn fra ca. 5 år, og alle, der skal sidde ved et juleaftensbord med dem. Spørgsmålene er lette og varme.",
    tips: ["Læg bunken midt på bordet, og lad børnene trække kortene.", "Gem de små julespil til ventetiden før og efter dansen om træet.", "Lad børnene spørge de voksne: det er dér, de bedste historier kommer."],
  },
  "juleaften-uden-boern": {
    seoTitle: "Juleaften uden børn: 38 samtalekort til voksne, par og venner",
    metaDescription: "38 gratis samtalekort til juleaften for voksne: traditioner, minder, året der gik og taknemmelighed. Ikke 18+, så de kan også bruges ved et bord med svigerforældre.",
    intro: "Når julebordet er dækket for voksne, er der plads til lidt mere end smalltalk. Kortene her handler om traditioner, minder og sjove juleanekdoter, om året der gik og om, hvad jul egentlig betyder for den enkelte. Spørgsmålene er varme og ligetil og kan bruges ved et bord med svigerforældre.",
    passerTil: "Par, venner, voksne familier og alle, der holder jul sammen uden børn. Ikke 18+: ingen drilske eller frække spørgsmål.",
    tips: ["Læg et kort ved hver tallerken, og lad gæsterne trække selv.", "Start med traditioner og anekdoter, og gem året der gik og taknemmeligheden til efter hovedretten.", "Det er helt i orden at sige »pas«. Nogle har det svært med julen."],
  },
};
