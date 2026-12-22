import type { Metadata } from "next";
import Link from "next/link";
import { CardFace, DeckBack } from "@/components/deck/DeckParts";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StoreButtons } from "@/components/site/StoreButtons";
import { TEXT_PAGE_PROSE } from "@/components/site/TextPage";
import { OG_BASE } from "@/config/site";
import { workDecks } from "@/data/questions/arbejdsplads";
import { WORK_PACK_LIVE, WORK_PRICE_KR } from "@/purchases/products";

const title = "Samtalekort til teammøder på arbejdspladsen";
const cardCount = workDecks.reduce((sum, d) => sum + d.questions.length, 0);
const description = `Fire bunker samtalekort til teammøder: tryghed i teamet, nyt team, evaluering og trivsel. ${cardCount} kort i Snakkespil-appen for ${WORK_PRICE_KR} kr. om året.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/arbejdsplads/" },
  openGraph: { ...OG_BASE, url: "/arbejdsplads/", title, description },
  ...(!WORK_PACK_LIVE && { robots: { index: false, follow: true } }),
};

/** What each deck is for at work, and which of its cards the page shows (the rest are in the app) */
const USE: Record<string, { when: string; shown: number }> = {
  "arbejde-tryghed": { when: "Når de samme tre altid taler, eller når fejl bliver holdt tilbage.", shown: 9 },
  "arbejde-nyt-team": { when: "Når et team begynder, får ny leder eller får nye kolleger.", shown: 11 },
  "arbejde-evaluering": { when: "Når et projekt, en sæson eller et kvartal er slut.", shown: 13 },
  "arbejde-trivsel": { when: "Til personalemødet, når I vil tale om hverdagen, før noget brænder på.", shown: 12 },
};

const faq = [
  {
    q: "Skal alle på holdet have appen?",
    a: "Nej. Den, der holder mødet, har kortene på sin telefon og læser dem højt eller sender telefonen rundt. De andre skal hverken hente noget eller oprette en konto.",
  },
  {
    q: "Hvordan betaler vi?",
    a: "Abonnementet købes i appen og betales gennem App Store eller Google Play. Kvitteringen kommer derfra. Det følger den konto, der køber, og virker på de telefoner, der bruger samme konto i samme butik.",
  },
  {
    q: "Hvordan opsiger vi?",
    a: "Abonnementet fornyes automatisk hvert år. Opsig det under dine abonnementer i App Store eller Google Play senest 24 timer før fornyelsen. Bunkerne er åbne perioden ud.",
  },
  {
    q: "Kan arbejdsgiveren se, hvad vi svarer?",
    a: "Nej. Svarene bliver sagt højt på mødet og skrives ikke ned i appen. Alle må sige pas uden at forklare hvorfor.",
  },
  {
    q: "Erstatter kortene en APV?",
    a: "Nej. De er en hjælp til at få talt sammen. Er der problemer med arbejdsmiljøet, skal ledelsen, arbejdsmiljørepræsentanten eller tillidsrepræsentanten ind over.",
  },
];

export default function ArbejdspladsPage() {
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
        <h1 className="text-4xl font-extrabold leading-[1.05] tracking-[-0.025em] sm:text-5xl" style={{ fontStretch: "88%" }}>
          Samtalekort til teammødet
        </h1>
        <p className="mt-5 text-lg leading-relaxed">
          Arbejdspladspakken er {workDecks.length} bunker med {cardCount} kort til de samtaler, et team sjældent får taget: om at turde sige fra, om at
          begynde godt, om det, der gik galt, og om en almindelig travl uge. Træk et kort, læs det højt, og tag en runde.
        </p>

        <div className="mt-7 rounded-2xl bg-flade p-5 ring-1 ring-streg sm:p-6">
          <p className="text-2xl font-bold">{WORK_PRICE_KR} kr. om året</p>
          <p className="mt-1 leading-relaxed text-blaek-2">
            Ét abonnement til den, der holder møderne, uanset hvor mange der er med. Hent Snakkespil, og vælg Arbejdspladspakken nederst på fanen Spil.
          </p>
          <div className="mt-4">
            <StoreButtons placement="arbejdsplads" />
          </div>
        </div>

        <h2 className="mt-14 text-2xl font-bold sm:text-3xl">De fire bunker</h2>
        <ul className="mt-6 space-y-10">
          {workDecks.map((d) => (
            <li key={d.id} className="grid items-center gap-5 sm:grid-cols-[1fr_16rem]">
              <div className="flex items-start gap-4">
                <DeckBack categoryId={d.id} className="h-24 w-[4.2rem] shrink-0 rounded-lg ring-1 ring-black/10" />
                <div>
                  <h3 className="text-xl font-bold">{d.name}</h3>
                  <p className="mt-1 leading-relaxed">
                    {d.description}. {d.questions.length} kort.
                  </p>
                  <p className="mt-1 leading-relaxed text-blaek-2">{USE[d.id].when}</p>
                </div>
              </div>
              <CardFace categoryId={d.id} categoryName={d.name} question={d.questions[USE[d.id].shown]} size="md" className="min-h-56" />
            </li>
          ))}
        </ul>

        <div className={TEXT_PAGE_PROSE}>
          <h2>Et kvarter på mødet er nok</h2>
          <p>
            Vælg én bunke, og sæt 15 minutter af. Træk et kort, giv alle lidt tid til at tænke, og tag en runde, hvor man gerne må sige pas. Det
            sidste kort i hver bunke hjælper jer med at aftale én ting, I gør anderledes. Lad gerne lederen svare først på de lette kort og sidst på de
            svære.
          </p>
          <h2>Vil I prøve gratis først?</h2>
          <p>
            Bunken <Link href="/spoergsmaal/kollegaer/">Kollegaer og team</Link> er gratis her på siden. Den er god til opvarmning og til at lære hinanden
            at kende. Arbejdspladspakken går videre til selve samarbejdet.
          </p>
          <h2>Spørgsmål og svar</h2>
          <dl className="space-y-4">
            {faq.map((f) => (
              <div key={f.q}>
                <dt className="font-bold">{f.q}</dt>
                <dd className="mt-1">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
