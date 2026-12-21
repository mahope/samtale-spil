import Link from "next/link";
import type { ReactNode } from "react";
import { DeckBack } from "@/components/deck/DeckParts";
import { TEXT_PAGE_PROSE } from "@/components/site/TextPage";

export interface JulLandingDeck {
  deckId: string;
  heading: string;
  text: string;
  /** The play button */
  play: { href: string; label: string };
  /** A few of the cards, written out so the page can be found by them */
  samplesHeading: string;
  samples: string[];
}

export interface JulLandingContent {
  h1: string;
  lead: string;
  /** One block per deck, children first */
  decks: [JulLandingDeck, JulLandingDeck];
  /** Plain explanation, one block per heading */
  sections: { heading: string; paragraphs: string[] }[];
  faqHeading: string;
  faq: { q: string; a: string }[];
  /** The place for the app banner (J2's AppPromo takes it over): a plain link until then */
  app: { text: string; href: string; label: string };
}

/**
 * Landing page for the two Christmas Eve decks, shared by snakkespil.dk/juleaften/ and goodtalkcards.com/christmas/,
 * which wrap it in their own header and footer. Server component. The play buttons come first, then how to use
 * the decks, a few sample cards, the app link and the questions people ask.
 */
export function JulLanding({ c, header, footer }: { c: JulLandingContent; header: ReactNode; footer: ReactNode }) {
  return (
    <>
      {header}
      <main id="main-content" className="mx-auto max-w-[44rem] px-4 pt-10 sm:px-6">
        <h1 className="text-4xl font-extrabold tracking-[-0.025em] sm:text-5xl" style={{ fontStretch: "88%" }}>
          {c.h1}
        </h1>
        <p className="mt-5 text-lg leading-relaxed">{c.lead}</p>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {c.decks.map((d) => (
            <li key={d.deckId} className="flex flex-col rounded-2xl bg-flade p-4 ring-1 ring-streg" data-jul-deck={d.deckId}>
              <div className="flex items-start gap-4">
                <DeckBack categoryId={d.deckId} className="h-24 w-[4.2rem] shrink-0 rounded-lg ring-1 ring-black/10" />
                <div>
                  <h2 className="text-xl font-bold">{d.heading}</h2>
                  <p className="mt-1 text-[0.95rem] leading-snug text-blaek-2">{d.text}</p>
                </div>
              </div>
              <div className="mt-auto pt-4">
                <Link
                  href={d.play.href}
                  className="inline-flex min-h-12 items-center rounded-full bg-bord px-6 font-bold text-white dark:bg-kridt dark:text-kridt-blaek"
                >
                  {d.play.label}
                </Link>
              </div>
            </li>
          ))}
        </ul>

        <div className={TEXT_PAGE_PROSE}>
          {c.sections.map((s) => (
            <section key={s.heading}>
              <h2>{s.heading}</h2>
              {s.paragraphs.map((p) => (
                <p key={p} className="mt-3">
                  {p}
                </p>
              ))}
            </section>
          ))}

          {c.decks.map((d) => (
            <section key={d.deckId} aria-labelledby={`prove-${d.deckId}`}>
              <h2 id={`prove-${d.deckId}`}>{d.samplesHeading}</h2>
              <ol className="mt-3 list-decimal space-y-2 pl-6">
                {d.samples.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ol>
            </section>
          ))}

          <section data-app-promo="jul" className="rounded-2xl bg-flade p-5 ring-1 ring-streg">
            <p className="leading-relaxed">{c.app.text}</p>
            <p className="mt-3">
              <Link href={c.app.href} className="font-bold">
                {c.app.label}
              </Link>
            </p>
          </section>

          <h2>{c.faqHeading}</h2>
          <dl className="space-y-4">
            {c.faq.map((f) => (
              <div key={f.q}>
                <dt className="font-bold">{f.q}</dt>
                <dd className="mt-1">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </main>
      {footer}
    </>
  );
}
