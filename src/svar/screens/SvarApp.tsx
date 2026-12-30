"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { AnswerKind } from "@/svar/core/limits";
import { api, CallFailed, readAnswer, type CallProblem } from "@/svar/client/api";
import type { Person, StateView } from "@/svar/server/service";
import type { AnswerLock } from "@/svar/vault";
import { AnswerScreen, Player } from "./AnswerScreen";
import { CardBack, KIND_NAME, Problem, problemText, Table, type Owner } from "./parts";

type RoundState = StateView["rounds"][number];

type View =
  | { name: "loading" }
  | { name: "start" }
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
/** A login that leads nowhere is the same as none. Everything else, like no net, is not an answer */
const NOBODY: CallProblem[] = ["no-session", "bad-link", "link-used"];
const whoIsHere = () =>
  api.state().catch((error) => {
    if (NOBODY.includes(reasonOf(error))) return null;
    throw error;
  });
const cleanAddress = () => history.replaceState(null, "", location.pathname);

export function SvarApp({ lock, demo }: { lock: AnswerLock; demo: boolean }) {
  const [view, setView] = useState<View>({ name: "loading" });
  const [problem, setProblem] = useState<CallProblem | null>(null);

  const load = useCallback(async () => {
    const secret = secretInAddress();
    try {
      if (secret.startsWith("sv_r_")) {
        const enter = async (replace: boolean) => {
          await api.useReturnLink(secret, replace);
          const state = await api.state();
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
      } else if (secret) {
        const { host, expired, place } = await api.peek(secret);
        const state = await whoIsHere();
        // Begun in this browser with this very link: goes on where they were
        if (place === "answering" && state) return setView({ name: "table", state, invitation: secret });
        if (place === "host" && !state?.partner) return setView({ name: "own-link" });
        if (!place) {
          if (expired) return setView({ name: "dead-link", problem: "link-expired" });
          const invited = (replace: boolean) => setView({ name: "invited", invitation: secret, host, replace });
          // Somebody who only began with another link has no place to lose
          return state && state.seat !== "answering" ? setView({ name: "taken", partner: state.partner, go: async () => invited(true) }) : invited(false);
        }
        // One of the two pressed their old link
        cleanAddress();
      }
      const state = await api.state();
      setView(state.seat === "answering" ? { name: "without-link", partner: state.partner! } : { name: "table", state });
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

  const act = async (action: () => Promise<unknown>) => {
    try {
      await action();
      await refresh();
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
      return <Start demo={demo} problem={problem} onStart={(person) => act(() => api.start(person))} />;
    case "invited":
      return <Invited demo={demo} problem={problem} host={view.host} invitation={view.invitation} onJoin={(person) => act(async () => {
        await api.join(view.invitation, person, view.replace);
        setView({ name: "table", state: await api.state(), invitation: view.invitation });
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
          <p className="svar-tekst">Du var ved at svare {view.partner}. Åbn linket, du fik, så er du sikker på, at svaret går til den rigtige.</p>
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
      return <TwoAtTheTable {...{ lock, demo, problem, act, refresh }} state={view.state} invitation={view.invitation} />;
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
          Svar, så åbner {host}s, når {host} har sagt ja til, at det er dig. Du behøver ingen app.
        </p>
      </div>
      <Problem problem={problem ?? failed} />
      {question ? (
        <AboutYou send="Vælg, hvordan du svarer" onSend={onJoin} />
      ) : (
        <button type="button" className="svar-knap" onClick={() => api.question(invitation).then(({ text }) => setQuestion(text), (error) => setFailed(reasonOf(error)))}>
          Se spørgsmålet
        </button>
      )}
    </Table>
  );
}

// ---- two at the table ----

interface TableProps {
  state: StateView;
  invitation?: string;
  lock: AnswerLock;
  demo: boolean;
  problem: CallProblem | null;
  act: (action: () => Promise<unknown>) => Promise<void>;
  refresh: () => Promise<void>;
}

function TwoAtTheTable({ state, invitation, lock, demo, problem, act, refresh }: TableProps) {
  const [answering, setAnswering] = useState<AnswerKind | null>(null);
  // The newest question, until the person picks an older one
  const [picked, setPicked] = useState<string | null>(null);
  const newest = state.rounds[state.rounds.length - 1];
  const round = state.rounds.find((r) => r.id === picked) ?? newest;
  const partner = state.partner;

  // Only while waiting for the other person, and only when somebody is looking
  const waiting = !answering && round.locked !== null && round.locked !== "stopped" && round.locked !== "expired";
  useEffect(() => {
    if (!waiting) return;
    const look = () => document.visibilityState === "visible" && void refresh();
    const timer = setInterval(look, 10_000);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [waiting, refresh]);

  if (answering) {
    return (
      <AnswerScreen
        round={round.id}
        question={round.question.text}
        partner={partner}
        first={answering}
        lock={lock}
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
  const open = round.theirs !== null;
  // A question to the host comes before the cards: nothing opens until it is answered
  const asksForYes = state.seat === "host" && round.waitingForYes;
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
            <Sure label="Slet mit svar" question={open ? "Dit svar forsvinder for jer begge, og du kan ikke se det andet svar mere." : "Dit svar forsvinder."} yes="Slet svaret" onYes={() => act(() => api.remove(round.id))} />
          )}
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
      {asksForYes && next}
      <div className="svar-haender" data-aaben={open}>
        <section aria-label={partner ? `${partner}s svar` : "Den andens svar"} className="svar-haand">
          {open ? (
            <OpenCard key={`${round.id}-theirs`} round={round.id} whose="theirs" kind={round.theirs!.kind} name={partner!} owner={them} lock={lock} />
          ) : (
            <CardBack owner={them} className={round.otherHasAnswered ? "" : "svar-tom"}>
              <p className="svar-ryg-tekst">{theirStatus(round, state)}</p>
            </CardBack>
          )}
        </section>
        <section aria-label="Dit svar" className="svar-haand">
          {round.mine ? (
            <OpenCard key={`${round.id}-mine-${round.mine.kind}`} round={round.id} whose="mine" kind={round.mine.kind} name="Dig" owner={me} lock={lock} />
          ) : (
            <div className="svar-plads">
              {round.canAnswer ? (
                <>
                  <p>{partner ? `Hvordan vil du svare ${partner}?` : "Du svarer først. Hvordan vil du gøre det?"}</p>
                  <button type="button" className="svar-knap" onClick={() => setAnswering("video")}>
                    Svar med video
                  </button>
                  <div className="svar-par">
                    <button type="button" className="svar-knap svar-knap-hvid" onClick={() => setAnswering("audio")}>
                      Svar med lyd
                    </button>
                    <button type="button" className="svar-knap svar-knap-hvid" onClick={() => setAnswering("text")}>
                      Skriv dit svar
                    </button>
                  </div>
                  <p className="svar-lille">Video op til 2 minutter, lyd op til 5.</p>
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

const closedText = (round: RoundState) => (round.locked === "stopped" ? "Forbindelsen er stoppet." : round.locked === "expired" ? "Spørgsmålet er udløbet." : "Du kan ikke svare på det her spørgsmål mere.");

function theirStatus(round: RoundState, { partner, seat }: StateView): string {
  if (round.locked === "stopped") return "Forbindelsen er stoppet";
  if (round.locked === "expired") return "Udløbet";
  if (!partner) return "Her ligger den andens svar";
  if (!round.otherHasAnswered) return `${partner} har ikke svaret endnu`;
  if (seat === "host" && round.waitingForYes) return `${partner} har svaret`;
  if (round.locked === "not-confirmed") return `Åbner, når ${partner} har sagt ja`;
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
  if (!round.mine || round.locked === "stopped" || round.locked === "expired") return null;
  const again = round.mine.canReplace && (
    <button type="button" className="svar-knap svar-knap-hvid" onClick={answerAgain}>
      Lav dit svar om
    </button>
  );

  if (state.seat === "host" && round.waitingForYes) {
    return (
      <div className="svar-kort svar-hvem">
        <h2>Er det {state.partner}, du sendte linket til?</h2>
        <p>
          Spørg, om der står de samme to ord på den anden skærm: <strong className="svar-ord">{state.words}</strong>
        </p>
        <div className="svar-valg">
          <button type="button" className="svar-knap" onClick={() => act(() => api.confirm(round.id))}>
            Ja, åbn svarene
          </button>
          <Sure label="Nej, slet svaret" question="Svaret slettes, og den, der sendte det, kan ikke komme ind mere. Du kan lave et nyt link." yes="Slet det" onYes={() => act(() => api.reject(round.id))} />
        </div>
      </div>
    );
  }
  if (state.seat === "host" && !state.partner) return <><Invite />{again}</>;
  if (round.locked === "not-confirmed") {
    return (
      <div className="svar-kort svar-hvem">
        <h2>Dit svar er sendt</h2>
        <p>
          Hvis {state.partner} spørger, står der de her to ord hos dig: <strong className="svar-ord">{state.words}</strong>
        </p>
        <p>Siger {state.partner} ikke ja inden syv dage, bliver dit svar slettet.</p>
        <p>Du kan kun finde dit svar igen i den her browser eller med dit returlink. Gem det nederst på siden.</p>
      </div>
    );
  }
  if (round.locked) return <>{again}</>;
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

function Invite() {
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<CallProblem | null>(null);
  const make = async () => {
    try {
      const { invitation } = await api.invite();
      setLink(`${location.origin}${location.pathname}#${invitation}`);
      setProblem(null);
    } catch (error) {
      setProblem(reasonOf(error));
    }
  };
  return (
    <div className="svar-kort svar-hvem">
      <h2>Send et link til én person</h2>
      <p>Linket virker i 72 timer. Den første, der svarer, får pladsen, og du skal sige ja, før noget åbner.</p>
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
        <p>Alle med linket kan åbne dine svar, så del det ikke. Det virker én gang og lukker siden i andre browsere.</p>
      </div>
    );
  }
  return (
    <button type="button" className="svar-stille" onClick={() => api.returnLink().then(({ returnLink }) => setLink(`${location.origin}${location.pathname}#${returnLink}`), (error) => setNote(problemText(reasonOf(error))))}>
      {note || "Gem returlink"}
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
function OpenCard({ round, whose, kind, name, owner, lock }: { round: string; whose: "mine" | "theirs"; kind: AnswerKind; name: string; owner: Owner; lock: AnswerLock }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<CallProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const answer = await readAnswer(round, whose, kind, lock);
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
