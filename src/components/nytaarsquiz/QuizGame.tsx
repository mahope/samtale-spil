"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { quizIds } from "@/data/nytaarsquiz/ids";
import { SPOR, type QuizKort, type Spor } from "@/data/nytaarsquiz/types";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useShare } from "@/hooks/useShare";
import {
  MAX_SPILLERE,
  QUIZ_KEY,
  besvar,
  erFaerdig,
  erRigtigt,
  fill,
  gaetter,
  iTur,
  kortFor,
  laes,
  minSpillere,
  naeste,
  nyRunde,
  vindere,
  type Gemt,
  type Runde,
} from "@/lib/nytaarsquiz";
import { nytaarsquiz } from "@/locale/nytaarsquiz";
import { site } from "@/locale/site";
import { track } from "@/utils/track";

const ui = nytaarsquiz.ui;
const ids = quizIds(site.lang);
const TRACKS: Record<Spor, QuizKort[]> = {
  aaret: kortFor("aaret", nytaarsquiz, ids.aaret),
  boern: kortFor("boern", nytaarsquiz, ids.boern),
  par: kortFor("par", nytaarsquiz, ids.par),
};
const COUNTS: Record<Spor, number> = { aaret: TRACKS.aaret.length, boern: TRACKS.boern.length, par: TRACKS.par.length };

const BUTTON = "inline-flex min-h-12 items-center justify-center rounded-full px-6 font-bold";
const PRIMARY = `${BUTTON} bg-bord text-white dark:bg-kridt dark:text-kridt-blaek`;
const SECONDARY = `${BUTTON} bg-flade ring-1 ring-streg hover:bg-flade-2`;

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function Cross() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/** Players or teams, one to eight, and a start button */
function Setup({ spor, onStart, resume }: { spor: Spor; onStart: (r: Runde) => void; resume?: () => void }) {
  const min = minSpillere(spor);
  const [antal, setAntal] = useState(Math.max(min, 2));
  const [hold, setHold] = useState(false);
  const count = Math.min(MAX_SPILLERE, Math.max(min, antal));
  return (
    <section className="mt-6 rounded-2xl bg-flade p-5 ring-1 ring-streg" aria-label={ui.tracks[spor].label}>
      <p className="text-blaek-2">{ui.tracks[spor].text}</p>
      <div className="mt-5 flex gap-2" role="group" aria-label={`${ui.players} / ${ui.teams}`}>
        {[false, true].map((h) => (
          <button
            key={String(h)}
            type="button"
            aria-pressed={hold === h}
            onClick={() => setHold(h)}
            className={`min-h-11 rounded-full px-4 font-semibold ring-1 ring-streg ${hold === h ? "bg-bord text-white dark:bg-kridt dark:text-kridt-blaek" : "bg-white dark:bg-transparent"}`}
          >
            {h ? ui.teams : ui.players}
          </button>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <span id="quiz-antal" className="font-semibold">
          {hold ? ui.countTeams : ui.countPlayers}
        </span>
        <button type="button" className={`${SECONDARY} !min-h-11 !px-4`} aria-label="-" disabled={count <= min} onClick={() => setAntal(count - 1)}>
          -
        </button>
        <output aria-labelledby="quiz-antal" className="min-w-6 text-center text-xl font-bold">
          {count}
        </output>
        <button type="button" className={`${SECONDARY} !min-h-11 !px-4`} aria-label="+" disabled={count >= MAX_SPILLERE} onClick={() => setAntal(count + 1)}>
          +
        </button>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className={PRIMARY} onClick={() => onStart(nyRunde(spor, count, hold))}>
          {ui.start}
        </button>
        {resume && (
          <button type="button" className={SECONDARY} onClick={resume}>
            {ui.resume}
          </button>
        )}
      </div>
    </section>
  );
}

export function QuizGame({ printHref }: { printHref?: string }) {
  const [stored, setStored] = useLocalStorage<{ spor: Spor | null; runder: Gemt }>(QUIZ_KEY, { spor: null, runder: {} });
  const saved = useMemo(() => laes(JSON.stringify(stored), COUNTS), [stored]);
  const [ny, setNy] = useState<Spor | null>(null);
  const { share, copied } = useShare();
  const spor: Spor = saved.spor ?? "aaret";
  const runde = saved.runder[spor];
  const kort = TRACKS[spor];

  const put = (s: Spor | null, runder: Gemt) => setStored({ spor: s, runder });
  const setRunde = (r: Runde | undefined) => {
    const runder = { ...saved.runder };
    if (r) runder[spor] = r;
    else delete runder[spor];
    put(spor, runder);
  };
  const pick = (s: Spor) => {
    setNy(null);
    put(s, saved.runder);
  };
  const name = (r: Runde, i: number) => fill(r.hold ? ui.teamName : ui.playerName, { n: i + 1 });
  const start = (r: Runde) => {
    setNy(null);
    setRunde(r);
    track("Nytårsquiz startet", { spor });
  };

  const tabs = (
    <div role="group" aria-label={ui.chooseTrack} className="mt-6 grid gap-2 sm:grid-cols-3">
      {SPOR.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={spor === s}
          onClick={() => pick(s)}
          className={`min-h-12 rounded-2xl px-4 py-2 text-left font-bold ring-1 ring-streg ${spor === s ? "bg-bord text-white dark:bg-kridt dark:text-kridt-blaek" : "bg-flade hover:bg-flade-2"}`}
        >
          {ui.tracks[s].label}
        </button>
      ))}
    </div>
  );

  let body;
  if (!runde || ny === spor) {
    body = <Setup spor={spor} onStart={start} resume={runde ? () => setNy(null) : undefined} />;
  } else if (erFaerdig(runde, kort.length)) {
    const win = vindere(runde.point);
    const names = win.map((i) => name(runde, i)).join(", ");
    body = (
      <section className="mt-6 rounded-2xl bg-flade p-6 text-center ring-1 ring-streg" aria-live="polite">
        <h2 className="text-3xl font-extrabold" style={{ fontStretch: "88%" }}>
          {ui.doneTitle}
        </h2>
        <p className="mt-3 text-blaek-2">{ui.doneText}</p>
        <p className="mt-4 text-lg font-bold">
          {runde.spillere === 1
            ? fill(ui.soloScore, { n: runde.point[0], total: kort.length })
            : fill(win.length === 1 ? ui.winner : ui.tie, { names })}
        </p>
        <Scoreboard r={runde} name={(i) => name(runde, i)} />
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" className={PRIMARY} onClick={() => void share(ui.shareText, ui.sharePath)}>
            {ui.share}
          </button>
          <button type="button" className={SECONDARY} onClick={() => setRunde(undefined)}>
            {ui.again}
          </button>
        </div>
        <p role="status" className="mt-3 min-h-6 text-sm text-blaek-2">
          {copied ? ui.copied : ""}
        </p>
      </section>
    );
  } else {
    const card = kort[runde.indeks];
    const answered = runde.svaret !== null;
    const last = runde.indeks === kort.length - 1;
    const advance = () => {
      const next = naeste(runde);
      if (erFaerdig(next, kort.length)) track("Nytårsquiz gennemført", { spor, spillere: next.spillere });
      setRunde(next);
    };
    const who = name(runde, iTur(runde));
    body = (
      <section className="mt-6" aria-label={ui.tracks[spor].label}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold text-blaek-2">
          <span>{fill(ui.questionOf, { n: runde.indeks + 1, total: kort.length })}</span>
          <span>{spor === "par" ? fill(ui.parAnswers, { a: who }) : runde.spillere > 1 ? fill(ui.turn, { name: who }) : ""}</span>
        </div>
        {spor === "par" && <p className="mt-1 text-sm font-semibold text-blaek-2">{fill(ui.parGuesses, { b: name(runde, gaetter(runde)) })}</p>}
        <div className="mt-3 rounded-2xl bg-flade p-5 ring-1 ring-streg">
          <h2 className="text-2xl font-bold leading-snug">
            {card.text}
          </h2>
          {spor === "par" ? (
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" className={PRIMARY} disabled={answered} onClick={() => setRunde(besvar(runde, spor, card, 1))}>
                {ui.parRight}
              </button>
              <button type="button" className={SECONDARY} disabled={answered} onClick={() => setRunde(besvar(runde, spor, card, 0))}>
                {ui.parWrong}
              </button>
            </div>
          ) : (
            <ul className="mt-5 grid gap-2" aria-label={ui.answers}>
              {card.svar.map((svar, i) => {
                const right = answered && i === card.rigtig;
                const wrong = answered && i === runde.svaret && i !== card.rigtig;
                return (
                  <li key={svar}>
                    <button
                      type="button"
                      disabled={answered}
                      onClick={() => setRunde(besvar(runde, spor, card, i))}
                      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 py-2 text-left font-semibold ring-1 ring-streg disabled:cursor-default ${
                        right
                          ? "bg-emerald-100 text-emerald-950 ring-2 !ring-emerald-700 dark:bg-emerald-900 dark:text-emerald-50"
                          : wrong
                            ? "bg-red-100 text-red-950 ring-2 !ring-red-700 dark:bg-red-950 dark:text-red-50"
                            : "bg-white hover:bg-flade-2 dark:bg-transparent"
                      }`}
                    >
                      <span>{svar}</span>
                      {right ? <Check /> : wrong ? <Cross /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {answered && (
            <div className="mt-5" role="status" aria-live="polite">
              <p className="font-bold">
                {spor === "par"
                  ? erRigtigt(runde, spor, card)
                    ? fill(ui.parRightDone, { b: name(runde, gaetter(runde)) })
                    : ui.parWrongDone
                  : erRigtigt(runde, spor, card)
                    ? ui.rightAnswer
                    : ui.wrongAnswer}
              </p>
              {spor !== "par" && <p className="mt-1 text-blaek-2">{card.forklaring}</p>}
            </div>
          )}
        </div>
        {answered && (
          <div className="mt-4">
            <button type="button" className={PRIMARY} onClick={advance}>
              {last ? ui.finish : ui.next}
            </button>
          </div>
        )}
        {runde.spillere > 1 && <Scoreboard r={runde} name={(i) => name(runde, i)} />}
        <div className="mt-6">
          <button type="button" className="min-h-11 text-sm font-semibold underline" onClick={() => setNy(spor)}>
            {ui.restart}
          </button>
        </div>
      </section>
    );
  }

  return (
    <div>
      {tabs}
      {body}
      {printHref && (
        <p className="mt-8">
          <Link href={printHref} className="inline-flex min-h-11 items-center font-semibold underline">
            {ui.printLink}
          </Link>
        </p>
      )}
    </div>
  );
}

function Scoreboard({ r, name }: { r: Runde; name: (i: number) => string }) {
  return (
    <div className="mt-5">
      <h3 className="text-sm font-bold">{ui.scoreboard}</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {r.point.map((p, i) => (
          <li key={i} className="rounded-full bg-white px-3 py-1 text-sm font-semibold ring-1 ring-streg dark:bg-transparent">
            {name(i)}: {fill(ui.points, { points: p })}
          </li>
        ))}
      </ul>
    </div>
  );
}
