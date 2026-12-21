import type { Metadata } from "next";
import { OG_BASE } from "@/config/site";
import { categories } from "@/data/categories";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { StudyLanding, type StudyLandingContent } from "@/components/site/StudyLanding";
import { trekseksLanguages } from "@/locales/alternates";

const title = "36 spørgsmål, der får jer tættere på hinanden";
const description =
  "De 36 spørgsmål fra psykologen Arthur Arons studie, på dansk og i tre sæt. Læs om, hvad studiet viste, og spil spørgsmålene gratis, to og to.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/36-spoergsmaal/", languages: trekseksLanguages },
  openGraph: { ...OG_BASE, url: "/36-spoergsmaal/", title, description },
};

const questions = categories.find((c) => c.id === "36-spoergsmaal")!.questions.map((q) => q.text);

const content: StudyLandingContent = {
  deckId: "36-spoergsmaal",
  h1: "36 spørgsmål, der får jer tættere på hinanden",
  lead: "I 1997 fik psykologen Arthur Aron og hans kolleger to fremmede ad gangen til at stille hinanden 36 spørgsmål, der blev mere og mere personlige. Her er spørgsmålene med vores egne ord, delt i de samme tre sæt, så I kan prøve det selv.",
  play: { href: "/spil/36-spoergsmaal/", label: "Spil de 36 spørgsmål" },
  sections: [
    {
      heading: "Hvad var studiet?",
      paragraphs: [
        "Aron og hans kolleger ville undersøge, om man kan skabe nærhed mellem to mennesker i et laboratorium. Deltagerne mødte en fremmed og fik 45 minutter sammen. Nogle par svarede på de 36 spørgsmål efter tur. Andre par fik spørgsmål til almindelig småsnak.",
        "Bagefter svarede deltagerne på, hvor tæt de følte sig på den anden. Parrene, der havde stillet de 36 spørgsmål, følte sig tættere på hinanden end dem, der havde småsnakket. Studiet hedder »The Experimental Generation of Interpersonal Closeness« og handler om nærhed, ikke om forelskelse.",
        "Spørgsmålene er blevet kendt som spørgsmålene, der får folk til at forelske sig, især efter en tekst i The New York Times i 2015. Det er en pæn historie, men studiet lovede ikke kærlighed. Det viste, at man kan komme hinanden nærmere ved at fortælle om sig selv efter tur og blive lidt mere personlig for hvert spørgsmål.",
      ],
    },
    {
      heading: "Sådan bruger I spørgsmålene",
      paragraphs: [
        "Tag spørgsmålene i rækkefølge. De bliver dybere, og det er meningen: man åbner sig lidt ad gangen, og det føles mindre skræmmende, når man har varmet op. Begge svarer på hvert spørgsmål, og I skiftes til at svare først.",
        "Sæt en times tid af. Det er helt i orden at springe et spørgsmål over eller tage det sidste sæt en anden dag. Hvis et spørgsmål rammer et ømt punkt, så læs rådene i Sådan spiller I, og husk, at spillet er til hygge og nærvær, ikke terapi.",
      ],
    },
  ],
  questionsHeading: "De 36 spørgsmål",
  sets: [
    { heading: "Sæt I: let og nysgerrigt", text: "Her varmer I op med dagen, drømmene og små valg.", questions: questions.slice(0, 12), startAt: 1 },
    { heading: "Sæt II: personligt", text: "Nu handler det om minder, venskab og det, der betyder noget.", questions: questions.slice(12, 24), startAt: 13 },
    { heading: "Sæt III: tæt på", text: "De sidste spørgsmål er de mest sårbare. Tag jer god tid.", questions: questions.slice(24, 36), startAt: 25 },
  ],
  faqHeading: "Spørgsmål og svar",
  faq: [
    { q: "Koster det noget at spille de 36 spørgsmål?", a: "Nej. På websitet er bunken gratis, uden konto og uden reklamer." },
    { q: "Får man virkelig lyst til at forelske sig af dem?", a: "Studiet målte nærhed mellem fremmede, ikke forelskelse. Spørgsmålene kan gøre det lettere at tale om det vigtige, men de kan ikke love noget." },
    { q: "Hvor lang tid tager det?", a: "I studiet gik der 45 minutter med spørgsmålene. Regn med en times tid, hvis I vil have ro til at svare ordentligt." },
    { q: "Er det de oprindelige spørgsmål?", a: "De er omformuleret med vores egne ord, men rækkefølgen og indholdet følger de tre sæt fra studiet." },
  ],
  sourceHeading: "Kilde",
  source:
    "Aron, A., Melinat, E., Aron, E. N., Vallone, R. D. og Bator, R. J. (1997): »The Experimental Generation of Interpersonal Closeness: A Procedure and Some Preliminary Findings«. Personality and Social Psychology Bulletin, 23(4), 363-377.",
  app: {
    text: "De 36 spørgsmål ligger også i Snakkespil-appen til iPhone og Android, hvor I kan spille dem offline og gemme jeres favoritter.",
    href: "/app/",
    label: "Se appen",
  },
};

export default function TrekseksPage() {
  return <StudyLanding c={content} header={<SiteHeader />} footer={<SiteFooter />} />;
}
