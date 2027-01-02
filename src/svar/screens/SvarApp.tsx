"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { AnswerKind } from "@/svar/core/limits";
import { api, CallFailed, type CallProblem } from "@/svar/client/api";
import * as talk from "@/svar/client/talk";
import type { Person, StateView } from "@/svar/server/service";
import { canRecord } from "@/svar/client/recorder";
import { AnswerScreen, NO_FORMAT, Player } from "./AnswerScreen";
import { CardBack, KIND_NAME, Problem, problemText, Table, type Owner } from "./parts";

type RoundState = StateView["rounds"][number];

type View =
  | { name: "loading" }
  | { name: "start"; /** The person has said that the conversation here may go */ replace?: true }
  /** Logged in, but the keys are gone from this browser */
  | { name: "lost-keys"; state: StateView }
  /** The other person has made a link to let them in again */
  | { name: "reopen"; link: string; partner: string; me: string }
  | { name: "invited"; invitation: string; host: string; /** The person has said that another conversation here may go */ replace: boolean }
  | { name: "own-link" }
  /** Another conversation has its place in this browser. "go" opens the link anyway */
  | { name: "taken"; partner: string | null; go: () => Promise<void> }
  /** In the middle of answering somebody, but the page was opened without their link */
  | { name: "without-link"; partner: string }
  | { name: "dead-link"; problem: CallProblem }
  | { name: "table"; state: StateView; /** Kept in memory for "Kopiér link", until the answer is in */ invitation?: string };

const reasonOf = (error: unknown): CallProblem => (error instanceof CallFailed ? error.reason : "server-error");
/** The part after # never reaches the server or its log. It is read here and sent in the body of one call */
const secretInAddress = () => (location.hash.startsWith("#sv_") ? location.hash.slice(1) : "");
/** The secret goes after #, where the browser keeps it to itself */
const address = (secret: string) => `${location.origin}${location.pathname}#${secret}`;
/** A login that leads nowhere is the same as none. Everything else, like no net, is not an answer */
const NOBODY: CallProblem[] = ["no-session", "bad-link", "link-used"];
const whoIsHere = () =>
  api.state().then((state) => (state.replaced ? null : state), (error) => {
    if (NOBODY.includes(reasonOf(error))) return null;
    throw error;
  });
const cleanAddress = () => history.replaceState(null, "", location.pathname);

export function SvarApp({ demo }: { demo: boolean }) {
  const [view, setView] = useState<View>({ name: "loading" });
  const [problem, setProblem] = useState<CallProblem | null>(null);

  const load = useCallback(async () => {
    const secret = secretInAddress();
    try {
      if (secret.startsWith("sv_r_")) {
        const enter = async (replace: boolean) => {
          const state = await talk.comeBack(secret, replace);
          cleanAddress();
          setView({ name: "table", state });
        };
        try {
          return await enter(false);
        } catch (error) {
          if (reasonOf(error) === "would-replace") {
            const here = await whoIsHere();
            return setView({ name: "taken", partner: here?.partner ?? null, go: () => enter(true).catch((e) => setView({ name: "dead-link", problem: reasonOf(e) })) });
          }
          // The saved link was pressed again in the browser it let in
          if (reasonOf(error) !== "already-in") throw error;
          cleanAddress();
        }
      } else if (secret.startsWith("sv_g_")) {
        try {
          return setView({ name: "reopen", link: secret, ...(await talk.peekReopen(secret)) });
        } catch (error) {
          if (reasonOf(error) !== "already-in") throw error;
          cleanAddress();
        }
      } else if (secret) {
        const { host, expired, place } = await talk.peek(secret);
        const state = await whoIsHere();
        // Begun in this browser with this very link: goes on where they were
        const begun = place === "answering" && state !== null;
        if (begun && talk.hasKeys(state)) return setView({ name: "table", state, invitation: secret });
        if (place === "host" && !state?.partner) return setView({ name: "own-link" });
        // Begun, but the keys are gone: nothing is sent yet, so they begin again with new ones
        if (!place || begun) {
          if (expired) return setView({ name: "dead-link", problem: "link-expired" });
          const invited = (replace: boolean) => setView({ name: "invited", invitation: secret, host, replace });
          // Somebody who only began with another link has no place to lose
          return state && state.seat !== "answering" ? setView({ name: "taken", partner: state.partner, go: async () => invited(true) }) : invited(false);
        }
        // One of the two pressed their old link
        cleanAddress();
      }
      const state = await talk.here();
      if (state.seat === "answering") return setView({ name: "without-link", partner: state.partner! });
      setView(talk.hasKeys(state) ? { name: "table", state } : { name: "lost-keys", state });
    } catch (error) {
      const reason = reasonOf(error);
      if (secretInAddress() || !NOBODY.includes(reason)) return setView({ name: "dead-link", problem: reason });
      setProblem(reason === "no-session" ? null : reason);
      setView({ name: "start" });
    }
  }, []);

  useEffect(() => {
    // The first look at the server happens after the first paint
    const first = setTimeout(load, 0);
    window.addEventListener("hashchange", load);
    return () => {
      clearTimeout(first);
      window.removeEventListener("hashchange", load);
    };
  }, [load]);

  const refresh = useCallback(async () => {
    try {
      const state = await api.state();
      setProblem(null);
      setView((view) => {
        if (state.seat !== "answering") return { name: "table", state };
        // A guest who deleted their answer is outside again, and the link has left the address
        const invitation = view.name === "table" ? view.invitation : undefined;
        return invitation ? { name: "table", state, invitation } : { name: "without-link", partner: state.partner! };
      });
    } catch (error) {
      setProblem(reasonOf(error));
    }
  }, []);

  const act = async (action: () => Promise<unknown>, after = refresh) => {
    try {
      await action();
      await after();
    } catch (error) {
      setProblem(reasonOf(error));
    }
  };

  switch (view.name) {
    case "loading":
      return (
        <Table heading="Et øjeblik" demo={demo}>
          <p role="status">Vi finder kortet frem.</p>
        </Table>
      );
    case "start":
      return <Start demo={demo} problem={problem} onStart={(person) => act(() => api.start(person, view.replace))} />;
    case "lost-keys":
      return <LostKeys {...{ demo, problem }} state={view.state} act={(action) => act(action, load)} again={() => setView({ name: "start", replace: true })} />;
    case "reopen":
      return <Reopen {...view} demo={demo} done={(state) => {
        cleanAddress();
        setView({ name: "table", state });
      }} />;
    case "invited":
      return <Invited demo={demo} problem={problem} host={view.host} invitation={view.invitation} onJoin={(person) => act(async () => {
        setView({ name: "table", state: await talk.join(view.invitation, person, view.replace), invitation: view.invitation });
      })} />;
    case "own-link":
      return (
        <Table heading="Det er dit eget link" demo={demo}>
          <p className="svar-tekst">Send det til den, du vil svare sammen med. Den første, der svarer, får pladsen, så prøv det ikke selv.</p>
          <BackToTable load={load} />
        </Table>
      );
    case "taken":
      return (
        <Table heading={`Du har allerede en snak${view.partner ? ` med ${view.partner}` : ""} her`} demo={demo}>
          <p className="svar-tekst">Browseren kan kun huske én snak. Åbner du linket, kan du kun komme tilbage til den gamle med dit returlink, så gem det først. Du kan også åbne linket i en anden browser.</p>
          <ReturnLink />
          <div className="svar-valg">
            <BackToTable load={load} />
            <button type="button" className="svar-knap svar-knap-hvid" onClick={() => void view.go()}>
              Åbn linket alligevel
            </button>
          </div>
        </Table>
      );
    case "without-link":
      return (
        <Table heading={`Åbn linket fra ${view.partner} igen`} demo={demo}>
          <p className="svar-tekst">Du var ved at svare {view.partner}. Åbn linket, du fik, så går svaret til den, der har lavet det.</p>
          <button type="button" className="svar-knap svar-knap-hvid" onClick={() => setView({ name: "start" })}>
            Begynd selv en snak
          </button>
        </Table>
      );
    case "dead-link":
      return (
        <Table heading="Linket kan ikke bruges" demo={demo}>
          <p className="svar-tekst">{problemText(view.problem)}</p>
          <div className="svar-valg">
            <button type="button" className="svar-knap" onClick={load}>
              Prøv igen
            </button>
            <BackToTable load={load} text="Gå til forsiden" />
          </div>
        </Table>
      );
    case "table":
      if (view.state.replaced) return <Replaced {...{ demo, problem, act }} state={view.state} again={() => setView({ name: "start" })} />;
      if (view.state.seat === "asking") return <Asking {...{ demo, problem, refresh }} state={view.state} />;
      return <TwoAtTheTable {...{ demo, problem, act, refresh }} state={view.state} invitation={view.invitation} />;
  }
}

function BackToTable({ load, text }: { load: () => Promise<void>; text?: string }) {
  return (
    <button
      type="button"
      className={`svar-knap ${text ? "svar-knap-hvid" : ""}`}
      onClick={() => {
        cleanAddress();
        void load();
      }}
    >
      {text ?? "Tilbage til jeres spørgsmål"}
    </button>
  );
}

// ---- the first time ----

/** Said before anybody answers, and again where the return link is */
const ONLY_YOU_TWO =
  "Nøglen til svarene ligger kun hos jer to. Mister I begge adgangen, er svarene tabt. Før den anden har sagt ja, og efter et stop, er dit eget svar tabt, hvis bare du selv mister adgangen.";

function AboutYou({ send, onSend }: { send: string; onSend: (person: Person) => Promise<void> }) {
  const [age, setAge] = useState<Person["age"] | "under-15" | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!age || age === "under-15") return;
    setBusy(true);
    await onSend({ name: String(new FormData(event.currentTarget).get("name")), age });
    setBusy(false);
  };
  return (
    <form className="svar-kort svar-om" onSubmit={submit}>
      <label htmlFor="svar-navn">Hvad skal den anden kalde dig?</label>
      <input id="svar-navn" name="name" required maxLength={30} autoComplete="nickname" placeholder="Kaldenavn" />
      <fieldset>
        <legend>Hvor gammel er du?</legend>
        {(
          [
            ["under-15", "Under 15 år"],
            ["15-17", "15 til 17 år"],
            ["18+", "18 år eller over"],
          ] as const
        ).map(([value, name]) => (
          <label key={value} className="svar-radio">
            <input type="radio" name="age" value={value} required checked={age === value} onChange={() => setAge(value)} />
            {name}
          </label>
        ))}
      </fieldset>
      {age === "under-15" ? (
        <p role="alert">Man skal være fyldt 15 for at svare hver for sig. Alle spillene på Snakkespil kan du stadig bruge.</p>
      ) : (
        <>
          <label className="svar-radio">
            <input type="checkbox" required />
            Jeg bruger et opdigtet navn og opdigtede svar i prøven.
          </label>
          <p className="svar-lille">{ONLY_YOU_TWO}</p>
          <button type="submit" className="svar-knap" disabled={busy}>
            {send}
          </button>
        </>
      )}
    </form>
  );
}

function Start({ demo, problem, onStart }: { demo: boolean; problem: CallProblem | null; onStart: (person: Person) => Promise<void> }) {
  return (
    <Table split heading="Svar på det samme, når I hver især har tid" demo={demo}>
      <p className="svar-tekst">Du svarer med video, lyd eller tekst og sender et link til én person. I ser hinandens svar, når I begge har svaret.</p>
      <Problem problem={problem} />
      <AboutYou send="Vis dagens spørgsmål" onSend={onStart} />
    </Table>
  );
}

function Invited({ demo, problem, host, invitation, onJoin }: { demo: boolean; problem: CallProblem | null; host: string; invitation: string; onJoin: (person: Person) => Promise<void> }) {
  const [question, setQuestion] = useState<string | null>(null);
  const [failed, setFailed] = useState<CallProblem | null>(null);
  return (
    <Table split={question !== null} heading={question ?? `${host} har svaret på et spørgsmål til jer to`} headingClass={question ? "svar-spoergsmaal" : ""} demo={demo}>
      <div className="svar-over">
        <CardBack owner="host" className="svar-over-kort" />
        <p>
          Svar, så åbner {host}s, når I har ringet sammen og sammenlignet tre tal. Du behøver ingen app.
        </p>
      </div>
      <Problem problem={problem ?? failed} />
      {question ? (
        <AboutYou send="Vælg, hvordan du svarer" onSend={onJoin} />
      ) : (
        <button type="button" className="svar-knap" onClick={() => talk.question(invitation).then(({ text }) => setQuestion(text), (error) => setFailed(reasonOf(error)))}>
          Se spørgsmålet
        </button>
      )}
    </Table>
  );
}

// ---- finding back ----

function LostKeys({ state, demo, problem, act, again }: { state: StateView; demo: boolean; problem: CallProblem | null; act: TableProps["act"]; again: () => void }) {
  return (
    <Table heading="Nøglen til jeres svar er ikke her længere" demo={demo}>
      <Problem problem={problem} />
      <Taking state={state} act={act} />
      <p className="svar-tekst">Den lå kun i din browser, og vi har ikke nøglen. Nogle browsere rydder op efter en uge uden besøg.</p>
      <p className="svar-tekst">
        Har du gemt dit returlink, så åbn det her.
        {state.partner && ` Ellers kan ${state.partner} lukke dig ind igen: Bed ${state.partner} åbne siden og trykke på »Luk ${state.me} ind igen«. Har ${state.partner} heller ikke adgang mere, er svarene tabt.`}
      </p>
      {state.partner && <Leave partner={state.partner} act={act} />}
      <Sure label="Begynd forfra" question="Så får du et nyt spørgsmål og en ny nøgle. Svarene fra før kan ikke åbnes i den her browser." yes="Begynd forfra" onYes={async () => again()} />
    </Table>
  );
}

function Reopen({ link, partner, me, demo, done }: { link: string; partner: string; me: string; demo: boolean; done: (state: StateView) => void }) {
  const [problem, setProblem] = useState<CallProblem | null>(null);
  const ask = (replace: boolean) => talk.askReopen(link, replace).then(done, (error) => setProblem(reasonOf(error)));
  return (
    <Table heading={`${partner} vil lukke dig ind igen, ${me}`} demo={demo}>
      <p className="svar-tekst">
        Du får en ny nøgle i den her browser. Ring til {partner}, så I kan sammenligne tre tal. Der går et døgn, før {partner} kan lukke dig ind, og tre, hvis din gamle browser har været i brug den sidste uge. Så kan du nå at sige nej derfra, hvis det ikke er dig, der beder. Imens kan ingen af jer åbne den andens svar eller sende nye.
      </p>
      <p className="svar-tekst">Svar, du selv har sendt, og som {partner} ikke kan åbne endnu, kan du ikke se igen.</p>
      <Problem problem={problem === "would-replace" ? null : problem} />
      {problem === "would-replace" ? (
        <Sure label="Åbn linket alligevel" question="Browseren kan kun huske én snak. Du kan kun komme tilbage til den, der er her nu, med dit returlink." yes="Åbn linket" onYes={() => ask(true)} />
      ) : (
        <button type="button" className="svar-knap" onClick={() => ask(false)}>
          Bed om at komme ind
        </button>
      )}
    </Table>
  );
}

function Asking({ state, demo, problem, refresh }: { state: StateView; demo: boolean; problem: CallProblem | null; refresh: () => Promise<void> }) {
  useLookAgain(true, refresh);
  const { code, problem: wrong } = useCode(state, true);
  return (
    <Table heading={`Vent på, at ${state.partner} lukker dig ind`} demo={demo}>
      <Problem problem={problem ?? wrong} />
      <div className="svar-kort svar-hvem">
        {code ? <Numbers code={code} partner={state.partner!} /> : !wrong && <p>Ring til {state.partner}, og bed {state.partner} åbne siden. Så kommer der tre tal her, som I skal sammenligne.</p>}
        <p>{state.partner} kan lukke dig ind fra {when(state.taking!.from)}. Kom tilbage til siden i den samme browser.</p>
      </div>
    </Table>
  );
}

/** The way out from a browser that can do nothing else */
function Leave({ partner, act }: { partner: string; act: TableProps["act"] }) {
  return <Sure label="Slet mine svar, og stop" question={`Dine svar slettes hos os, og du og ${partner} kan ikke se hinandens svar mere. Har nogen gemt en kopi, kan vi ikke slette den. Det kan ikke gøres om.`} yes="Slet og stop" onYes={() => act(() => api.leave())} />;
}

/** Somebody was let in, in place of this browser. Perhaps it was not them */
function Replaced({ state, demo, problem, act, again }: { state: StateView; demo: boolean; problem: CallProblem | null; act: TableProps["act"]; again: () => void }) {
  return (
    <Table heading="Din plads er flyttet til en anden browser" demo={demo}>
      <p className="svar-tekst">{state.partner} har lukket dig ind igen et andet sted, så du kan ikke se {state.partner}s svar her mere.</p>
      <p className="svar-tekst">Var det ikke dig, så ring til {state.partner}. Du kan stadig slette dine svar og stoppe forbindelsen herfra.</p>
      <Problem problem={problem} />
      {state.rounds.map((round) => (
        <section key={round.id} aria-label={`Dit svar på »${round.question.text}«`} className="svar-haand">
          <p>{round.question.text}</p>
          <OpenCard round={round.id} whose="mine" kind={round.mine!.kind} name="Dig" owner={state.seat === "host" ? "host" : "guest"} state={state} />
        </section>
      ))}
      <Leave partner={state.partner!} act={act} />
      <button type="button" className="svar-stille" onClick={again}>
        Begynd en ny snak
      </button>
    </Table>
  );
}

// ---- is it the right person? ----

const when = (time: number) => new Date(time).toLocaleString("da-DK", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** The three numbers of this browser. Null until the other person's browser has done its part */
function useCode(state: StateView, on: boolean) {
  const [found, setFound] = useState<{ code: string | null; problem: CallProblem | null }>({ code: null, problem: null });
  useEffect(() => {
    if (!on) return;
    let current = true;
    talk.compare(state).then(
      (code) => current && setFound({ code, problem: null }),
      (error) => current && setFound({ code: null, problem: reasonOf(error) })
    );
    return () => {
      current = false;
    };
  }, [state, on]);
  return found;
}

function Numbers({ code, partner }: { code: string; partner: string }) {
  return (
    <>
      <p>
        Ring til {partner}, eller mød {partner}. Skriv ikke, for en anden kan have overtaget kontoen. Læs tallene op for hinanden:
      </p>
      <strong className="svar-ord">{code}</strong>
    </>
  );
}

/** The question both answer before anything is locked to the other person. With a time for it, the yes has to wait */
function SameNumbers({ state, heading, yes, onYes, from, no, children }: { state: StateView; heading: string; yes: string; onYes: (code: string) => Promise<void>; from?: number | null; no: ReactNode; children?: ReactNode }) {
  const [talked, setTalked] = useState(false);
  const { code, problem } = useCode(state, true);
  const partner = state.partner!;
  return (
    <div className="svar-kort svar-hvem">
      <h2>{heading}</h2>
      {children}
      <Problem problem={problem} />
      {code ? (
        <>
          <Numbers code={code} partner={partner} />
          <label className="svar-radio">
            <input type="checkbox" checked={talked} onChange={(event) => setTalked(event.target.checked)} />
            Vi har talt sammen, og jeg er sikker på, at det var {partner}.
          </label>
          {from && <p>Du kan lukke {partner} ind fra {when(from)}. Indtil da kan der siges nej fra {partner}s gamle browser.</p>}
        </>
      ) : (
        !problem && <p>Tallene kommer her, når {partner} har åbnet siden.</p>
      )}
      <div className="svar-valg">
        {code && (
          <button type="button" className="svar-knap" disabled={!talked || Boolean(from)} onClick={() => onYes(code)}>
            {yes}
          </button>
        )}
        {no}
      </div>
    </div>
  );
}

/** Looks for news when somebody comes back to the page, and every ten seconds while they wait for something */
function useLookAgain(on: boolean, refresh: () => Promise<void>, waiting = on) {
  useEffect(() => {
    if (!on) return;
    const look = () => document.visibilityState === "visible" && void refresh();
    const timer = waiting ? setInterval(look, 10_000) : undefined;
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [on, waiting, refresh]);
}

// ---- two at the table ----

interface TableProps {
  state: StateView;
  invitation?: string;
  demo: boolean;
  problem: CallProblem | null;
  act: (action: () => Promise<unknown>) => Promise<void>;
  refresh: () => Promise<void>;
}

function TwoAtTheTable({ state, invitation, demo, problem, act, refresh }: TableProps) {
  const [answering, setAnswering] = useState<AnswerKind | null>(null);
  // The newest question, until the person picks an older one
  const [picked, setPicked] = useState<string | null>(null);
  const newest = state.rounds[state.rounds.length - 1];
  const round = state.rounds.find((r) => r.id === picked) ?? newest;
  const partner = state.partner;

  // Coming back to the page is enough to be warned that somebody asks for this place
  const waiting = round.locked !== null && round.locked !== "stopped" && round.locked !== "expired";
  useLookAgain(!answering, refresh, waiting || Boolean(state.reopening || state.closed));

  if (answering && !state.closed) {
    return (
      <AnswerScreen
        round={round.id}
        question={round.question.text}
        state={state}
        first={answering}
        demo={demo}
        invitation={invitation}
        link={invitation && `${location.origin}${location.pathname}#${invitation}`}
        onBack={() => setAnswering(null)}
        onSent={() => {
          cleanAddress();
          void refresh().then(() => setAnswering(null));
        }}
      />
    );
  }

  const me: Owner = state.seat === "host" ? "host" : "guest";
  const them: Owner = me === "host" ? "guest" : "host";
  const mustCompare = talk.mustCompare(state);
  const open = round.theirs !== null && !mustCompare;
  // The question about who it is comes before the cards: nothing opens until it is answered
  const asksForYes = round.waitingForYes || mustCompare;
  const next = <Next {...{ state, round, act }} showNewest={() => setPicked(null)} answerAgain={() => setAnswering(round.mine!.kind)} />;
  return (
    <Table
      heading={round.question.text}
      headingClass="svar-spoergsmaal"
      demo={demo}
      footer={
        <>
          {round.mine && <ReturnLink />}
          {round.mine && (
            <Sure label="Slet mit svar" question={open ? "Dit svar slettes hos os, og du kan ikke se det andet svar mere. Har den anden gemt en kopi, kan vi ikke slette den." : "Dit svar forsvinder."} yes="Slet svaret" onYes={() => act(() => api.remove(round.id))} />
          )}
          {partner && state.rounds.some((r) => r.theirs) && !state.reopening?.asker && !mustCompare && <ReopenLink state={state} />}
          {partner && state.seat !== "answering" && round.locked !== "stopped" && (
            <Sure label="Stop forbindelsen" question={`Du og ${partner} kan ikke se hinandens svar mere. Det kan ikke gøres om.`} yes="Stop forbindelsen" onYes={() => act(() => api.stop())} />
          )}
        </>
      }
    >
      {state.rounds.length > 1 && (
        <nav className="svar-runder" aria-label="Jeres spørgsmål">
          {state.rounds.map((r, i) => (
            <button key={r.id} type="button" aria-current={r.id === round.id} onClick={() => setPicked(r.id)}>
              {i + 1}
              <span className="sr-only">. {r.question.text}</span>
            </button>
          ))}
        </nav>
      )}
      <Problem problem={problem} />
      {state.reopening?.asker && (
        <SameNumbers
          state={state}
          heading={`Nogen beder om at komme ind som ${partner}`}
          yes={`Ja, luk ${partner} ind`}
          onYes={(code) => act(() => talk.letIn(state, code))}
          from={state.reopening.asker.ready ? null : state.reopening.asker.from}
          no={
            <button type="button" className="svar-knap svar-knap-hvid" onClick={() => act(() => api.refuseReopen("theirs"))}>
              Nej, luk linket
            </button>
          }
        >
          <p>
            Imens kan ingen af jer åbne den andens svar eller sende nye. Kig forbi hver dag, til det er på plads: Beder nogen om din plads, eller bliver der sagt nej, ser du det kun her. Lukker du linket, åbner svarene igen for jer begge, også i {partner}s gamle browser, og du kan først lave et nyt link om en uge.
          </p>
        </SameNumbers>
      )}
      <Taking state={state} act={act} />
      {state.refused && <Disputed partner={partner!} act={act} />}
      {state.barred && (
        <div className="svar-kort svar-hvem">
          <p>Du har sagt nej til, at en anden browser overtager din plads, så ingen kan bede om den igen. Vil du kunne lukkes ind af {partner}, hvis du selv mister adgangen en dag, skal du åbne for det her.</p>
          <button type="button" className="svar-knap svar-knap-hvid" onClick={() => act(() => api.allowAgain())}>
            Tillad nye links
          </button>
        </div>
      )}
      {asksForYes && next}
      <div className="svar-haender" data-aaben={open}>
        <section aria-label={partner ? `${partner}s svar` : "Den andens svar"} className="svar-haand">
          {open ? (
            <OpenCard key={`${round.id}-theirs`} round={round.id} whose="theirs" kind={round.theirs!.kind} name={partner!} owner={them} state={state} />
          ) : (
            <CardBack owner={them} className={round.otherHasAnswered ? "" : "svar-tom"}>
              <p className="svar-ryg-tekst">{mustCompare ? "Åbner, når I har sammenlignet tallene" : theirStatus(round, state)}</p>
            </CardBack>
          )}
        </section>
        <section aria-label="Dit svar" className="svar-haand">
          {round.mine ? (
            <OpenCard key={`${round.id}-mine-${round.mine.kind}`} round={round.id} whose="mine" kind={round.mine.kind} name="Dig" owner={me} state={state} />
          ) : (
            <div className="svar-plads">
              {round.canAnswer && !mustCompare ? (
                <>
                  <p>{partner ? `Hvordan vil du svare ${partner}?` : "Du svarer først. Hvordan vil du gøre det?"}</p>
                  <Ways pick={setAnswering} />
                </>
              ) : (
                <p>{round.locked ? closedText(round) : ""}</p>
              )}
            </div>
          )}
        </section>
      </div>
      {!asksForYes && next}
    </Table>
  );
}

/** The other person's browser said no to somebody who asked for that place. Nobody here can know which of the two is right */
function Disputed({ partner, act }: { partner: string; act: TableProps["act"] }) {
  return (
    <div className="svar-kort svar-hvem" role="alert">
      <h2>Er det {partner}, der sidder i den gamle browser?</h2>
      <p>
        Nogen bad om at komme ind som {partner}, og der blev sagt nej fra {partner}s gamle browser. Enten var det ikke {partner}, der bad om det, eller også har en anden {partner}s gamle telefon. Vi kan ikke se, hvad der er rigtigt.
      </p>
      <p>Ring til {partner}, eller mød {partner}. Skriv ikke. Indtil du svarer her, kan ingen af jer åbne den andens svar eller sende nye.</p>
      <p>Er telefonen stjålet, så stop forbindelsen. Den gamle telefon kan stadig vise {partner}s eget svar, og {partner} kan kun se det et andet sted med sit returlink.</p>
      <div className="svar-valg">
        <Sure label="Telefonen er stjålet" question={`Du og ${partner} kan ikke se hinandens svar mere. Det kan ikke gøres om.`} yes="Stop, telefonen er stjålet" onYes={() => act(() => api.stop())} />
        <Sure label={`${partner} har selv sagt nej`} question={`Så åbner svarene igen for jer begge, også i den gamle browser. Sig kun ja, hvis du har talt med ${partner}, og ${partner} har telefonen.`} yes="Ja, åbn svarene igen" onYes={() => act(() => api.trustOld())} />
      </div>
    </div>
  );
}

/** Somebody asks for this person's place, or did, and this browser said no */
function Taking({ state: { taking, closed, refused, reopening, partner, me }, act }: { state: StateView; act: TableProps["act"] }) {
  if (taking) {
    return (
      <div className="svar-kort svar-hvem" role="alert">
        <h2>Er det dig, der vil ind et andet sted?</h2>
        <p>
          Nogen beder {partner} om at overtage din plads i en anden browser. Det kan ske fra {when(taking.from)}. Er det ikke dig, så sig nej nu, og ring til {partner}.
        </p>
        <p>Imens kan ingen af jer åbne den andens svar eller sende nye. Dit eget svar er stadig dit, og du kan slette det og stoppe forbindelsen.</p>
        <button type="button" className="svar-knap" onClick={() => act(() => api.refuseReopen("mine"))}>
          Nej, det er ikke mig
        </button>
      </div>
    );
  }
  if (!closed || refused || reopening?.asker) return null;
  return (
    <div className="svar-kort svar-hvem" role="alert">
      <h2>I er lukket for hinandens svar</h2>
      <p>
        Der er sagt nej herfra til, at en anden browser overtager pladsen. Svarene åbner igen for jer begge, når det er bekræftet i {partner}s browser, at det var {me}, der sagde nej. Ring til {partner}. Har en anden {partner}s telefon, kan {partner} ikke gøre det, og så er det bedst at stoppe forbindelsen. Det kan du gøre herfra.
      </p>
    </div>
  );
}

/** Only what this browser can make in a format the other person can play. "unsupported" is kept: that screen can copy the link to a real browser */
function Ways({ pick }: { pick: (kind: AnswerKind) => void }) {
  const video = canRecord("video") !== "format";
  const audio = canRecord("audio") !== "format";
  return (
    <>
      {video && (
        <button type="button" className="svar-knap" onClick={() => pick("video")}>
          Svar med video
        </button>
      )}
      <div className={audio ? "svar-par" : "svar-valg"}>
        {audio && (
          <button type="button" className={`svar-knap ${video ? "svar-knap-hvid" : ""}`} onClick={() => pick("audio")}>
            Svar med lyd
          </button>
        )}
        <button type="button" className={`svar-knap ${video || audio ? "svar-knap-hvid" : ""}`} onClick={() => pick("text")}>
          Skriv dit svar
        </button>
      </div>
      {video ? (
        <p className="svar-lille">Video op til 2 minutter, lyd op til 5.</p>
      ) : (
        <p className="svar-lille">
          {audio ? "Browseren kan ikke lave en video, alle kan se. " : "Browseren kan ikke lave video eller lyd, alle kan afspille. "}
          {NO_FORMAT}
        </p>
      )}
    </>
  );
}

const closedText = (round: RoundState) => (round.locked === "stopped" ? "Forbindelsen er stoppet." : round.locked === "expired" ? "Spørgsmålet er udløbet." : round.locked === "disputed" ? "Du kan ikke svare herfra lige nu." : "Du kan ikke svare på det her spørgsmål mere.");

function theirStatus(round: RoundState, { partner, seat }: StateView): string {
  if (round.locked === "stopped") return "Forbindelsen er stoppet";
  if (round.locked === "expired") return "Udløbet";
  if (round.locked === "disputed") return "Lukket lige nu";
  if (!partner) return "Her ligger den andens svar";
  if (!round.otherHasAnswered) return `${partner} har ikke svaret endnu`;
  if (round.waitingForYes && seat === "host") return `${partner} har svaret`;
  if (round.locked === "not-confirmed") return "Åbner, når I begge har sagt ja";
  return `${partner} har svaret. Svar selv, så åbner det`;
}

const NO_NEXT: Record<string, string> = {
  "already-today": "I har fået dagens spørgsmål. Der kommer et nyt i morgen.",
  "waiting-for-answers": "Der er spørgsmål, som venter på svar, så de nye holder pause.",
  "no-questions": "Der er ikke flere spørgsmål i prøven.",
};

/** The one thing to do now, if there is one */
function Next({ state, round, act, answerAgain, showNewest }: { state: StateView; round: RoundState; act: TableProps["act"]; answerAgain: () => void; showNewest: () => void }) {
  const [note, setNote] = useState("");
  if (round.waitingForYes || talk.mustCompare(state)) {
    const host = state.seat === "host";
    return (
      <SameNumbers
        state={state}
        heading={round.waitingForYes ? (host ? `Er det ${state.partner}, du sendte linket til?` : `Dit svar er sendt. Er det ${state.partner}, der får det?`) : `Er det ${state.partner}, der har lukket dig ind?`}
        yes="Ja, tallene er ens"
        onYes={(code) => act(() => talk.confirm(state, round.id, code))}
        no={
          !round.waitingForYes ? (
            <Sure label="Nej, stop forbindelsen" question="I kan ikke se hinandens svar mere. Det kan ikke gøres om." yes="Stop forbindelsen" onYes={() => act(() => api.stop())} />
          ) : host ? (
            <Sure label="Nej, slet svaret" question="Svaret slettes, og den, der sendte det, kan ikke komme ind mere. Du kan lave et nyt link." yes="Slet det" onYes={() => act(() => talk.reject(state, round.id))} />
          ) : (
            <Sure label="Nej, slet mit svar" question="Dit svar slettes, og ingen har kunnet åbne det." yes="Slet det" onYes={() => act(() => api.remove(round.id))} />
          )
        }
      >
        {round.waitingForYes && <p>Ingen af jer kan åbne noget, før I begge har sagt ja. Er det ikke sket inden syv dage, slettes {host ? "det andet svar" : "dit svar"}.</p>}
        {!host && round.waitingForYes && <p>Du kan kun finde dit svar igen i den her browser eller med dit returlink. Gem det nederst på siden.</p>}
      </SameNumbers>
    );
  }
  if (!round.mine || round.locked === "stopped" || round.locked === "expired") return null;
  const again = round.mine.canReplace && (
    <button type="button" className="svar-knap svar-knap-hvid" onClick={answerAgain}>
      Lav dit svar om
    </button>
  );

  if (state.seat === "host" && !state.partner) return <><Invite state={state} />{again}</>;
  if (round.locked === "not-confirmed") return <WaitForYes state={state} />;
  if (round.locked || state.closed) return <>{again}</>;
  return (
    <div className="svar-valg">
      <button
        type="button"
        className="svar-knap"
        onClick={() =>
          act(async () => {
            const { started, reason } = await api.daily();
            const newest = (await api.state()).rounds.at(-1)!;
            // Drawn now, or by the other person since this page was loaded
            const here = newest.id !== round.id;
            if (here) showNewest();
            setNote(started || here ? "" : (NO_NEXT[reason ?? ""] ?? ""));
          })
        }
      >
        Næste spørgsmål
      </button>
      <p className="svar-note" role="status">
        {note}
      </p>
    </div>
  );
}

/** This person has said yes. The other one may still be reading the numbers aloud */
function WaitForYes({ state }: { state: StateView }) {
  const { code, problem } = useCode(state, true);
  return (
    <div className="svar-kort svar-hvem">
      <h2>{state.partner} skal også sige ja</h2>
      <Problem problem={problem} />
      {code && (
        <p>
          De her tal skal stå på begge skærme: <strong className="svar-ord">{code}</strong>
        </p>
      )}
      <p>Så snart {state.partner} har sagt ja, åbner svarene.</p>
    </div>
  );
}

function Invite({ state }: { state: StateView }) {
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<CallProblem | null>(null);
  const make = async () => {
    try {
      setLink(address(await talk.invite(state)));
      setProblem(null);
    } catch (error) {
      setProblem(reasonOf(error));
    }
  };
  return (
    <div className="svar-kort svar-hvem">
      <h2>Send et link til én person</h2>
      <p>Linket virker i 72 timer. Den første, der svarer, får pladsen. Bagefter ringer I sammen og sammenligner tre tal, før noget åbner.</p>
      <Problem problem={problem} />
      {link ? <CopyLink link={link} label="Link til den anden" note={note} setNote={setNote} /> : (
        <button type="button" className="svar-knap" onClick={make}>
          Lav linket
        </button>
      )}
    </div>
  );
}

function CopyLink({ link, label, note, setNote }: { link: string; label: string; note: string; setNote: (note: string) => void }) {
  return (
    <div className="svar-link">
      <label>
        {label}
        <input readOnly value={link} onFocus={(event) => event.target.select()} />
      </label>
      <button
        type="button"
        className="svar-knap"
        onClick={() => (navigator.clipboard?.writeText(link) ?? Promise.reject()).then(() => setNote("Linket er kopieret"), () => setNote("Marker linket, og kopiér det selv"))}
      >
        Kopiér link
      </button>
      <p role="status">{note}</p>
    </div>
  );
}

function ReturnLink() {
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  if (link) {
    return (
      <div className="svar-kort svar-hvem">
        <CopyLink link={link} label="Dit returlink" note={note} setNote={setNote} />
        <p>Nøglen til jeres svar ligger i linket, og vi har den ikke. Alle med linket kan åbne svarene, så del det ikke. Det virker én gang og lukker siden i andre browsere.</p>
      </div>
    );
  }
  return (
    <>
      <p className="svar-lille">{ONLY_YOU_TWO} Gem et returlink, så du kan finde tilbage.</p>
      <button type="button" className="svar-stille" onClick={() => talk.makeReturnLink().then((secret) => setLink(address(secret)), (error) => setNote(problemText(reasonOf(error))))}>
        {note || "Gem returlink"}
      </button>
    </>
  );
}

/** For the other person, when both their browser and their return link are gone */
function ReopenLink({ state }: { state: StateView }) {
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  if (link) {
    return (
      <div className="svar-kort svar-hvem">
        <CopyLink link={link} label={`Link til ${state.partner}`} note={note} setNote={setNote} />
        <p>Send det kun til {state.partner}. Det virker i 72 timer og til én person. Ring sammen bagefter: I skal sammenligne tre tal, og der går et til tre døgn, før du kan sige ja. Når {state.partner} har åbnet linket, kan ingen af jer åbne den andens svar eller sende nye, før det er på plads.</p>
      </div>
    );
  }
  return (
    <button type="button" className="svar-stille" onClick={() => talk.makeReopenLink(state).then((secret) => setLink(address(secret)), (error) => setNote(problemText(reasonOf(error))))}>
      {note || `Luk ${state.partner} ind igen`}
    </button>
  );
}

/** Asks once more, in place, before something that cannot be undone */
function Sure({ label, question, yes, onYes }: { label: string; question: string; yes: string; onYes: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="svar-stille" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="svar-kort svar-hvem" role="group" aria-label={label}>
      <p>{question}</p>
      <div className="svar-valg">
        <button type="button" className="svar-knap svar-knap-fare" autoFocus onClick={() => onYes().then(() => setAsking(false))}>
          {yes}
        </button>
        <button type="button" className="svar-knap svar-knap-hvid" onClick={() => setAsking(false)}>
          Fortryd
        </button>
      </div>
    </div>
  );
}

/** An answer that may be seen. The bytes are fetched when somebody presses, not before */
function OpenCard({ round, whose, kind, name, owner, state }: { round: string; whose: "mine" | "theirs"; kind: AnswerKind; name: string; owner: Owner; state: StateView }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<CallProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const answer = await talk.read(state, round, whose);
      if (kind === "text") setText(await answer.text());
      setBlob(answer);
      setProblem(null);
    } catch (error) {
      setProblem(reasonOf(error));
    }
    setBusy(false);
  };
  if (!blob) {
    return (
      <CardBack owner={owner}>
        <button type="button" className="svar-vend" onClick={open} disabled={busy}>
          {busy ? "Henter svaret" : whose === "mine" ? `Se dit svar (${KIND_NAME[kind].toLowerCase()})` : `Vend ${name}s kort`}
        </button>
        <Problem problem={problem} />
      </CardBack>
    );
  }
  return (
    <div className={`svar-kort svar-forside svar-forside-${kind}`}>
      <p className="svar-navn">{name}</p>
      {kind === "text" ? <p className="svar-svartekst">{text}</p> : <Player blob={blob} kind={kind} label={whose === "mine" ? "Dit svar" : `${name}s svar`} />}
    </div>
  );
}
