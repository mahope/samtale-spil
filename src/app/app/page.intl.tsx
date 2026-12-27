import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { OG_BASE, SITE_URL, SHOW_APP_PROMO } from "@/config/site";
import { FREE_DECK_IDS } from "@/purchases/entitlements";
import { site } from "@/locale/site";
import { IntlHeader, IntlFooter, STORE_TEXTS_EN } from "@/intl/Chrome";
import { StoreButtons } from "@/components/site/StoreButtons";
import { QrCode } from "@/components/site/QrCode";
import { INTL_CARD_COUNT } from "@/intl/data";

const title = `${site.name} app for iPhone and Android`;
const description = `Get the ${site.name} app for iPhone and Android. It has the same conversation cards as the website, works offline and needs no account.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/app/", languages: { en: "https://goodtalkcards.com/app/", da: "https://snakkespil.dk/app/" } },
  openGraph: { ...OG_BASE, url: "/app/", title, description },
};

const benefits = [
  { title: "Works offline", text: "Every card lives in the app. Play at the cabin, on the train or on a plane." },
  { title: "A question every day", text: "Turn on a reminder and a new question arrives at the time that suits you, say just before dinner." },
  { title: "Your favorites", text: "Save the cards you want to draw again. They stay on your phone, and there is no account to create." },
];

const faq = [
  {
    q: "Is the app free?",
    a: `Yes. The app is free to download and use, with ${FREE_DECK_IDS.length} free decks and every game. If you want the rest of the decks, there is one optional one-time purchase in the app. It is not a subscription. The website is and stays free.`,
  },
  { q: "Does the app work offline?", a: "Yes. Every card lives in the app, so it works without a connection too." },
  { q: "Do I need an account?", a: "No. Open the app and draw a card. What you save stays on your phone." },
  { q: "Are there ads in the app?", a: "No, neither in the app nor on the website." },
];

export default function AppPage() {
  return (
    <>
      <IntlHeader />
      <main id="main-content" className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
        <div className="flex items-center gap-4">
          <Image src="/icons/icon-192.png" alt="" width={72} height={72} className="size-[72px] rounded-2xl" />
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-[-0.025em] sm:text-5xl" style={{ fontStretch: "88%" }}>
            {site.name} as an app
          </h1>
        </div>
        <p className="mt-5 text-lg leading-relaxed">
          The same {INTL_CARD_COUNT.toLocaleString("en-US")} questions as on this website, in an app for iPhone and Android. It suits
          a phone that gets passed around the table.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-6">
          <StoreButtons texts={STORE_TEXTS_EN} placement="app-side" />
          {SHOW_APP_PROMO && (
            <div className="hidden items-center gap-4 rounded-2xl bg-flade p-4 ring-1 ring-streg lg:flex">
              <QrCode url={`${SITE_URL}/app/?ref=qr`} label="QR code for the app. Scan it with your phone's camera." className="size-28" />
              <p className="max-w-40 text-[0.95rem] text-blaek-2">Scan the code with your phone&apos;s camera and get the app.</p>
            </div>
          )}
        </div>

        <h2 className="mt-14 text-2xl font-bold sm:text-3xl">What the app does</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {benefits.map((f) => (
            <li key={f.title} className="rounded-2xl bg-flade p-5 ring-1 ring-streg">
              <h3 className="text-lg font-bold">{f.title}</h3>
              <p className="mt-1.5 leading-relaxed text-blaek-2">{f.text}</p>
            </li>
          ))}
        </ul>

        <h2 className="mt-14 text-2xl font-bold sm:text-3xl">Questions about the app</h2>
        <div className="mt-6 divide-y divide-streg rounded-2xl ring-1 ring-streg">
          {faq.map((item) => (
            <details key={item.q} className="group p-5">
              <summary className="cursor-pointer text-lg font-bold">{item.q}</summary>
              <p className="mt-2 leading-relaxed text-blaek-2">{item.a}</p>
            </details>
          ))}
        </div>

        <p className="mt-8 text-[0.95rem] text-blaek-2">
          Read more in our <Link href="/privacy/" className="underline">privacy policy</Link>. Prefer to play here? <Link href="/play/" className="underline">Choose a deck</Link>.
        </p>
      </main>
      <IntlFooter danishHref="https://snakkespil.dk/app/" />
    </>
  );
}
