import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { OG_BASE, QUESTION_COUNT_LABEL, SITE_URL, SHOW_APP_PROMO } from "@/config/site";
import { FREE_DECK_IDS } from "@/purchases/entitlements";
import { WORK_PACK_LIVE } from "@/purchases/products";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { StoreButtons } from "@/components/site/StoreButtons";
import { QrCode } from "@/components/site/QrCode";

const title = "Snakkespil som app til iPhone og Android";
const description =
  "Hent Snakkespil-appen til iPhone og Android. Den har de samme samtalekort som hjemmesiden, virker uden internet og kræver ingen konto.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/app/", languages: { da: "https://snakkespil.dk/app/", en: "https://goodtalkcards.com/app/" } },
  openGraph: { ...OG_BASE, url: "/app/", title, description },
};

const benefits = [
  {
    title: "Virker uden internet",
    text: "Alle kortene ligger i appen. I kan spille i sommerhuset, i toget eller i flyet.",
  },
  {
    title: "Dagens spørgsmål",
    text: "Slå en påmindelse til, så kommer der et nyt spørgsmål på det tidspunkt, der passer jer. Fx lige før aftensmaden.",
  },
  {
    title: "Dine favoritter",
    text: "Gem de kort, I gerne vil tage igen. De ligger på telefonen, ikke hos os, og der er ingen konto at oprette.",
  },
];

const faq = [
  {
    q: "Er appen gratis?",
    a: `Ja. Appen er gratis at hente og bruge, med ${FREE_DECK_IDS.length} gratis bunker og alle spillene. Vil du have resten af bunkerne, er der ét valgfrit engangskøb i appen. Det er ikke et abonnement.${WORK_PACK_LIVE ? " Til teammøder findes Arbejdspladspakken, som er et særskilt årligt abonnement." : ""} Hjemmesiden er og bliver gratis.`,
  },
  { q: "Virker appen uden internet?", a: "Ja. Alle kortene ligger i appen, så den virker også uden netforbindelse." },
  { q: "Skal jeg oprette en konto?", a: "Nej. Åbn appen og træk et kort. Det, du gemmer, bliver på din telefon." },
  { q: "Er der reklamer i appen?", a: "Nej, hverken i appen eller på hjemmesiden." },
];

export default function AppPage() {
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
        <div className="flex items-center gap-4">
          <Image src="/icons/icon-192.png" alt="" width={72} height={72} className="size-[72px] rounded-2xl" />
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-[-0.025em] sm:text-5xl" style={{ fontStretch: "88%" }}>
            Snakkespil som app
          </h1>
        </div>
        <p className="mt-5 text-lg leading-relaxed">
          De samme {QUESTION_COUNT_LABEL} spørgsmål som her på siden, samlet i en app til iPhone og Android. Den passer til en
          telefon, der bliver sendt rundt om bordet.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-6">
          <StoreButtons placement="app-side" />
          {SHOW_APP_PROMO && (
            <div className="hidden items-center gap-4 rounded-2xl bg-flade p-4 ring-1 ring-streg lg:flex">
              <QrCode url={`${SITE_URL}/app/?ref=qr`} label="QR-kode til appen. Scan den med telefonens kamera." className="size-28" />
              <p className="max-w-40 text-[0.95rem] text-blaek-2">Scan koden med telefonens kamera og hent appen.</p>
            </div>
          )}
        </div>

        <h2 className="mt-14 text-2xl font-bold sm:text-3xl">Det kan appen</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {benefits.map((f) => (
            <li key={f.title} className="rounded-2xl bg-flade p-5 ring-1 ring-streg">
              <h3 className="text-lg font-bold">{f.title}</h3>
              <p className="mt-1.5 leading-relaxed text-blaek-2">{f.text}</p>
            </li>
          ))}
        </ul>

        <h2 className="mt-14 text-2xl font-bold sm:text-3xl">Spørgsmål om appen</h2>
        <div className="mt-6 divide-y divide-streg rounded-2xl ring-1 ring-streg">
          {faq.map((item) => (
            <details key={item.q} className="group p-5">
              <summary className="cursor-pointer text-lg font-bold">{item.q}</summary>
              <p className="mt-2 leading-relaxed text-blaek-2">{item.a}</p>
            </details>
          ))}
        </div>

        <p className="mt-8 text-[0.95rem] text-blaek-2">
          Læs mere under <Link href="/privatliv/" className="underline">privatliv</Link>. Vil du hellere spille her, kan du{" "}
          <Link href="/spil/" className="underline">vælge et spil</Link>.
        </p>
      </main>
      <SiteFooter englishHref="https://goodtalkcards.com/app/" />
    </>
  );
}
