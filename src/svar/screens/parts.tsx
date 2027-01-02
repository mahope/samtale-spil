"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/Logo";
import type { AnswerKind } from "@/svar/core/limits";
import type { CallProblem } from "@/svar/client/api";

export const KIND_NAME: Record<AnswerKind, string> = { video: "Video", audio: "Lyd", text: "Tekst" };

/** Each of the two has their own card back all the way through, so you can see whose card it is without reading */
export const BACKS = {
  host: { pattern: "ruder", mark: "1" },
  guest: { pattern: "buer", mark: "2" },
} as const;
export type Owner = keyof typeof BACKS;

export function CardBack({ owner, className = "", children }: { owner: Owner; className?: string; children?: ReactNode }) {
  return <div className={`svar-ryg svar-ryg-${owner} monster monster-${BACKS[owner].pattern} ${className}`}>{children}</div>;
}

/** The green table. Moves focus to the heading when the screen changes, so a screen reader follows along */
export function Table({ heading, headingClass = "", split = false, children, footer, demo }: { heading: ReactNode; headingClass?: string; /** On a wide screen: words to the left, the card to the right */ split?: boolean; children: ReactNode; footer?: ReactNode; demo: boolean }) {
  const title = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else title.current?.focus();
  }, [heading]);
  return (
    <div className="svar-bord filt">
      {demo && (
        <p className="svar-proeve">
          <strong>Prøveudgave.</strong> Dine svar låses her i browseren på en ny måde, som ingen uden for Mahoje har gennemgået endnu. De forsvinder, når serveren genstarter, så brug kun opdigtede navne og svar.
        </p>
      )}
      <header className="svar-top">
        <LogoMark size={30} />
        <span className="font-display">Snakkespil</span>
      </header>
      <main id="main-content" className={`svar-main ${split ? "svar-delt" : ""}`}>
        <h1 ref={title} tabIndex={-1} className={headingClass}>
          {heading}
        </h1>
        {children}
      </main>
      {footer && <footer className="svar-bund">{footer}</footer>}
    </div>
  );
}

const PROBLEMS: Partial<Record<CallProblem, string>> = {
  offline: "Der er ikke forbindelse til serveren. Se efter, om du er på nettet, og prøv igen.",
  "no-session": "Den her browser er ikke logget på længere. Er svarene her endnu, kommer du ind med dit returlink. De slettes efter 90 dage, og efter syv dage, hvis den anden ikke har sagt ja.",
  "bad-link": "Linket virker ikke. Det kan være erstattet af et nyere.",
  "link-expired": "Linket er udløbet. Bed om et nyt.",
  "link-used": "Linket er allerede brugt. Er det dig, der har svaret, så åbn siden i den samme browser eller med dit returlink.",
  "own-link": "Det er dit eget link. Send det til den, du vil svare sammen med.",
  "would-replace": "Browseren har allerede en snak med en anden. Genindlæs siden, så kan du vælge, hvad der skal ske med den.",
  "wrong-link": "Linket i adressen hører ikke til det spørgsmål, du svarer på. Åbn linket igen.",
  "window-closed": "Der er gået mere end syv dage, så spørgsmålet er lukket.",
  "already-opened": "Et af svarene er åbnet, så dit kan ikke skiftes ud mere.",
  finished: "Du har slettet dit svar, efter at I havde åbnet dem. Spørgsmålet er slut for dig.",
  stopped: "Forbindelsen er stoppet. I kan ikke se hinandens svar længere.",
  "too-big": "Svaret fylder mere end 80 MB. Optag et kortere.",
  "too-long": "Svaret er for langt.",
  "too-short": "Svaret er for kort.",
  "no-key": "Nøglen til det svar forsvandt med den gamle browser, så det kan ikke åbnes her.",
  "wrong-key": "Nøglen passer ikke. Se efter, om hele linket er kommet med, og prøv igen.",
  changed: "Svaret er blevet ændret eller er ikke kommet helt frem, så vi viser det ikke. Prøv at hente det igen.",
  "someone-else": "Der sidder en anden end den, du sammenlignede tal med. Er det dig, der har lavet linket, så sig nej, og lav et nyt.",
  "compare-first": "I skal sammenligne tallene, før der kan sendes eller åbnes noget.",
  "compare-lost": "Linket er lavet i en anden browser, så tallene kan ikke regnes ud her. Sig nej, og lav et nyt link.",
  "answer-changed": "Et af svarene er skiftet ud imens. Genindlæs siden, og prøv igen.",
  "too-many-links": "Der er lavet for mange links i den her snak. Begynd en ny.",
  wait: "Ventetiden er ikke gået endnu. Den, der har pladsen, skal kunne nå at sige nej.",
  "owner-said-no": "Der er sagt nej fra den browser, der har pladsen. Du kan først lave et nyt link, når der er trykket »Tillad nye links« i den.",
  "asked-lately": "Nogen har bedt om den plads inden for den sidste uge. Du kan lave et nyt link, når der er gået en uge.",
  disputed: "To browsere siger, at en af pladserne er deres. Imens kan ingen af jer åbne den andens svar, sende nye eller lukke nogen ind. Ring til den anden.",
  replaced: "Din plads er flyttet til en anden browser. Genindlæs siden.",
  "keys-missing": "Nøglen til jeres svar er ikke i den her browser. Brug dit returlink.",
  "nothing-arriving": "Afsendelsen blev afbrudt, måske af en anden fane. Send svaret igen.",
};
export const problemText = (problem: CallProblem) => PROBLEMS[problem] ?? "Det gik galt hos os. Prøv igen om lidt.";

export function Problem({ problem }: { problem: CallProblem | null }) {
  // Always on the page, so the text is read out when it appears
  return (
    <p role="alert" className="svar-fejl" hidden={!problem}>
      {problem && problemText(problem)}
    </p>
  );
}

export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
