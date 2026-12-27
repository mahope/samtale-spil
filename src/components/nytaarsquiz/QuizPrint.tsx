import type { ReactNode } from "react";
import Link from "next/link";
import { quizIds } from "@/data/nytaarsquiz/ids";
import { kortFor } from "@/lib/nytaarsquiz";
import { nytaarsquiz } from "@/locale/nytaarsquiz";
import { site } from "@/locale/site";
import { PrintButton } from "./PrintButton";

const ui = nytaarsquiz.ui;
const web = nytaarsquiz.web!;
const ids = quizIds(site.lang);
const letter = (i: number) => String.fromCharCode(65 + i);

const PRINT_CSS = `
@page { size: A4; margin: 16mm 15mm; }
@media print {
  html, body { background: #fff !important; color: #000 !important; }
  .quiz-print { max-width: none !important; padding: 0 !important; font-size: 10.5pt; line-height: 1.4; }
  .quiz-print h1 { font-size: 22pt; }
  .quiz-print h2 { font-size: 15pt; break-after: avoid; }
  .quiz-print li, .quiz-print .quiz-q { break-inside: avoid; }
  .quiz-print a { color: inherit; text-decoration: none; }
}
`;

/** All three tracks as an A4 print, with the answer key at the back. Print with CSS: "Save as PDF" in the browser gives the PDF */
export function QuizPrint({ header, footer, backHref }: { header: ReactNode; footer: ReactNode; backHref: string }) {
  const tracks = [
    { spor: "aaret" as const, kort: kortFor("aaret", nytaarsquiz, ids.aaret) },
    { spor: "boern" as const, kort: kortFor("boern", nytaarsquiz, ids.boern) },
    { spor: "par" as const, kort: kortFor("par", nytaarsquiz, ids.par) },
  ];
  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="print:hidden">{header}</div>
      <main id="main-content" className="quiz-print mx-auto max-w-[44rem] px-4 pt-10 sm:px-6">
        <h1 className="text-4xl font-extrabold tracking-[-0.025em] sm:text-5xl" style={{ fontStretch: "88%" }}>
          {web.print.h1}
        </h1>
        <p className="mt-4 text-lg print:text-base">{web.print.intro}</p>
        <div className="mt-5 flex flex-wrap gap-3 print:hidden">
          <PrintButton label={web.print.button} />
          <Link href={backHref} className="inline-flex min-h-12 items-center font-semibold underline">
            {web.print.back}
          </Link>
        </div>
        {tracks.map(({ spor, kort }) => (
          <section key={spor} className="mt-10" aria-labelledby={`spor-${spor}`}>
            <h2 id={`spor-${spor}`} className="text-2xl font-bold">
              {ui.tracks[spor].label}
            </h2>
            {spor === "par" && <p className="mt-1 text-blaek-2 print:text-black">{web.print.parHint}</p>}
            <ol className="mt-4 list-decimal space-y-4 pl-6">
              {kort.map((k) => (
                <li key={k.id} className="pl-1">
                  <p className="quiz-q font-semibold">{k.text}</p>
                  {spor === "par" ? (
                    <p className="mt-2 border-b border-black/40" aria-hidden="true">
                      &nbsp;
                    </p>
                  ) : (
                    <ul className="mt-1 grid grid-cols-2 gap-x-6 gap-y-0.5">
                      {k.svar.map((s, i) => (
                        <li key={s}>
                          {letter(i)}. {s}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          </section>
        ))}
        <section className="mt-12 break-before-page" aria-labelledby="facit">
          <h2 id="facit" className="text-2xl font-bold">
            {web.print.answerKeyHeading}
          </h2>
          {tracks
            .filter((t) => t.spor !== "par")
            .map(({ spor, kort }) => (
              <div key={spor} className="mt-5">
                <h3 className="font-bold">{ui.tracks[spor].label}</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-6 text-sm">
                  {kort.map((k) => (
                    <li key={k.id} className="pl-1">
                      <span className="font-semibold">
                        {letter(k.rigtig)}. {k.svar[k.rigtig]}.
                      </span>{" "}
                      {k.forklaring}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
        </section>
      </main>
      <div className="mt-12 print:hidden">{footer}</div>
    </>
  );
}
