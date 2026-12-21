import Link from "next/link";
import type { ReactNode } from "react";
import { DeckBack } from "@/components/deck/DeckParts";
import { TEXT_PAGE_PROSE } from "@/components/site/TextPage";

export interface StudyLandingContent {
  /** Deck id, for the card back */
  deckId: string;
  h1: string;
  lead: string;
  /** The page's play button */
  play: { href: string; label: string };
  /** Plain explanation, one block per heading */
  sections: { heading: string; paragraphs: string[] }[];
  /** The questions, one list per set, in the study's order */
  sets: { heading: string; text: string; questions: string[]; startAt: number }[];
  questionsHeading: string;
  faqHeading: string;
  faq: { q: string; a: string }[];
  /** Reference to the paper, shown in full */
  sourceHeading: string;
  source: string;
  /** The place for the app banner (J2's AppPromo takes it over): a plain link until then */
  app: { text: string; href: string; label: string };
}

/**
 * Landing page for "the 36 questions": what the study was, the questions in three sets, a link to play them.
 * Shared by snakkespil.dk/36-spoergsmaal/ and goodtalkcards.com/36-questions/, which wrap it in their own
 * header and footer. Server component; the questions are written out so the page can be found by them.
 */
export function StudyLanding({ c, header, footer }: { c: StudyLandingContent; header: ReactNode; footer: ReactNode }) {
  return (
    <>
      {header}
      <main id="main-content" className="mx-auto max-w-[40rem] px-4 pt-10 sm:px-6">
        <div className="flex items-start gap-5">
          <h1 className="text-4xl font-extrabold tracking-[-0.025em] sm:text-5xl" style={{ fontStretch: "88%" }}>
            {c.h1}
          </h1>
          <DeckBack categoryId={c.deckId} className="mt-1 hidden h-24 w-[4.2rem] shrink-0 rounded-lg ring-1 ring-black/10 sm:block" />
        </div>
        <p className="mt-5 text-lg leading-relaxed">{c.lead}</p>
        <div className="mt-7">
          <Link href={c.play.href} className="inline-flex min-h-14 items-center rounded-full bg-bord px-7 text-lg font-bold text-white dark:bg-kridt dark:text-kridt-blaek">
            {c.play.label}
          </Link>
        </div>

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

          <h2 id="sporgsmaal">{c.questionsHeading}</h2>
          {c.sets.map((set) => (
            <section key={set.heading} aria-labelledby={`saet-${set.startAt}`}>
              <h3 id={`saet-${set.startAt}`} className="mt-6 text-xl font-bold">
                {set.heading}
              </h3>
              <p className="mt-2">{set.text}</p>
              <ol start={set.startAt} className="mt-3 list-decimal space-y-2 pl-6">
                {set.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ol>
            </section>
          ))}

          <section data-app-promo="36" className="rounded-2xl bg-flade p-5 ring-1 ring-streg">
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

          <h2>{c.sourceHeading}</h2>
          <p>{c.source}</p>
        </div>
      </main>
      {footer}
    </>
  );
}
