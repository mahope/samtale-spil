import type { ReactNode } from "react";
import { AppPromo } from "@/components/site/AppPromo";
import { TEXT_PAGE_PROSE } from "@/components/site/TextPage";
import { AARET_KILDER } from "@/data/nytaarsquiz/aaret-2026";
import { quizIds } from "@/data/nytaarsquiz/ids";
import { nytaarsquiz } from "@/locale/nytaarsquiz";
import { site } from "@/locale/site";
import { QuizGame } from "./QuizGame";

const web = nytaarsquiz.web!;
const locale = site.lang === "da" ? "da-DK" : "en-GB";
const dayFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" });

/** The date of a source: a day, a month, or nothing when the article shows none ("u.d.") */
function sourceDate(dato: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dato)) return ` (${dayFmt.format(new Date(dato))})`;
  if (/^\d{4}-\d{2}$/.test(dato)) return ` (${monthFmt.format(new Date(`${dato}-01`))})`;
  return "";
}

/** The quiz page of the websites: the game, the sources of the 2026 questions, the app, and the questions people ask */
export function QuizPage({ header, footer, printHref }: { header: ReactNode; footer: ReactNode; printHref: string }) {
  const ui = nytaarsquiz.ui;
  const adult = quizIds(site.lang).aaret;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: web.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <>
      {header}
      <main id="main-content" className="mx-auto max-w-[44rem] px-4 pt-10 sm:px-6">
        <h1 className="text-4xl font-extrabold tracking-[-0.025em] sm:text-5xl" style={{ fontStretch: "88%" }}>
          {web.h1}
        </h1>
        <p className="mt-5 text-lg leading-relaxed">{web.lead}</p>
        <QuizGame printHref={printHref} />
        <section className="mt-12" aria-labelledby="kilder">
          <h2 id="kilder" className="text-2xl font-bold">
            {ui.sourcesHeading}
          </h2>
          <ol className={`${TEXT_PAGE_PROSE} !mt-4 list-decimal space-y-2 pl-6 text-sm`}>
            {adult.map((id) => (
              <li key={id} className="pl-1">
                {AARET_KILDER[id].kilder.map((k, i) => (
                  <span key={k.url}>
                    {i > 0 && "; "}
                    <a href={k.url} rel="noopener">
                      {k.titel}
                    </a>
                    {sourceDate(k.dato)}
                  </span>
                ))}
              </li>
            ))}
          </ol>
        </section>
        <AppPromo placement="quiz" className="mt-12" />
        <section className="mt-12" aria-labelledby="faq">
          <h2 id="faq" className="text-2xl font-bold">
            {web.faqHeading}
          </h2>
          <div className="mt-4 space-y-5">
            {web.faq.map((f) => (
              <div key={f.q}>
                <h3 className="font-bold">{f.q}</h3>
                <p className="mt-1 text-blaek-2">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      </main>
      {footer}
    </>
  );
}
