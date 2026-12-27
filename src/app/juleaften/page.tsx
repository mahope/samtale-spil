import type { Metadata } from "next";
import { OG_BASE_OWN_IMAGE } from "@/config/site";
import { categories } from "@/data/categories";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { JulLanding, type JulLandingContent } from "@/components/site/JulLanding";
import { julLanguages } from "@/locales/alternates";

const title = "Samtalekort til juleaften: juleaften med børn og julespil";
const description =
  "Gratis samtalekort til juleaften, både til familier med børn og til voksne. Spørgsmål, minder og små julespil til middagen, ventetiden og dansen om træet.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/juleaften/", languages: julLanguages },
  openGraph: { ...OG_BASE_OWN_IMAGE, url: "/juleaften/", title, description },
};

const cards = (id: string) => categories.find((c) => c.id === id)!.questions.slice(0, 5).map((q) => q.text);

const content: JulLandingContent = {
  h1: "Samtalekort til juleaften",
  lead: "To gratis bunker til juleaften: en til familier med børn og en til jer, der holder jul uden børn. Spørgsmål, minder og små julespil, der gør ventetiden og middagen til noget, I gør sammen. Ingen konto, ingen reklamer og ingen betaling.",
  decks: [
    {
      deckId: "juleaften-boern",
      heading: "Juleaften med børn",
      text: "38 kort til børn fra ca. 5 år: spørgsmål, børnene kan svare på, minder fra de voksnes barndom og små julespil.",
      play: { href: "/spil/juleaften-boern/", label: "Spil juleaften med børn" },
      samplesHeading: "Fem kort fra juleaften med børn",
      samples: cards("juleaften-boern"),
    },
    {
      deckId: "juleaften-uden-boern",
      heading: "Juleaften uden børn",
      text: "38 kort til par, venner og voksne familier: traditioner, minder, året der gik og hvad jul betyder.",
      play: { href: "/spil/juleaften-uden-boern/", label: "Spil juleaften uden børn" },
      samplesHeading: "Fem kort fra juleaften uden børn",
      samples: cards("juleaften-uden-boern"),
    },
  ],
  sections: [
    {
      heading: "Sådan bruger I dem til juleaften",
      paragraphs: [
        "Med børn: læg bunken midt på bordet, og lad børnene trække kortene. Nogle spørgsmål svarer børnene på, andre stiller de til de voksne om deres egen barndoms jul, og de små julespil klarer ventetiden før og efter dansen om træet. Der er ingen spørgsmål om gaver eller om julemanden, så ingen kommer til at afsløre noget.",
        "Uden børn: læg et kort ved hver tallerken, og begynd med traditioner og anekdoter. Gem året der gik og taknemmeligheden til efter hovedretten. Bunken er ikke 18+, så den kan også bruges ved et bord med svigerforældre, og det er helt i orden at sige pas.",
      ],
    },
    {
      heading: "Julespil til hele familien",
      paragraphs: [
        "Vil I have flere julespil end kortene her, så har vi samlet lege til jul, julefrokosten og nytårsaften på siden Lege. De er uden alkohol og uden at nogen skal udstilles.",
      ],
    },
  ],
  faqHeading: "Spørgsmål og svar",
  faq: [
    { q: "Koster det noget at bruge kortene?", a: "Nej. Begge bunker er gratis på websitet og i appen, uden konto og uden reklamer." },
    { q: "Kan børn selv være med?", a: "Ja. Bunken med børn er skrevet til børn fra ca. 5 år, og de voksne læser højt. Nogle kort er små opgaver, der kan klares ved bordet." },
    { q: "Er kortene til uden børn frække?", a: "Nej. De er ikke 18+ og er skrevet, så de også kan bruges ved et bord med svigerforældre. Et par af dem anerkender forsigtigt, at julen også kan være svær." },
    { q: "Kan jeg bruge kortene 25. december?", a: "Ja. Kortene passer lige så godt til juledag, til julefrokosten og til ugen mellem jul og nytår. Den 26. december overtager bunken til nytår forsiden." },
  ],
  app: {
    text: "Begge bunker ligger også i Snakkespil-appen til iPhone og Android, hvor I kan spille dem offline og gemme jeres favoritter.",
    href: "/app/",
    label: "Se appen",
  },
};

export default function JuleaftenPage() {
  return <JulLanding c={content} header={<SiteHeader />} footer={<SiteFooter />} />;
}
