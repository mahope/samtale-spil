"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { MEDIA_LIMITS, TEXT_LIMITS, checkText, countCharacters, type AnswerKind, type MediaKind } from "@/svar/core/limits";
import { CallFailed, type CallProblem, type Draft } from "@/svar/client/api";
import { canRecord, Recorder, type Blocked, type StoppedBy } from "@/svar/client/recorder";
import { send as sendLocked } from "@/svar/client/talk";
import type { StateView } from "@/svar/server/service";
import { clock, Problem, Table } from "./parts";

interface Props {
  round: string;
  question: string;
  /** Whose table it is, for the keys */
  state: StateView;
  first: AnswerKind;
  demo: boolean;
  /** The link a guest came with. The answer goes to the one who made it, or nowhere */
  invitation?: string;
  /** For "Kopiér link", when the camera does not work inside a message app */
  link?: string;
  onSent: () => void;
  onBack: () => void;
}

/** One answer from beginning to "sent". Nothing leaves the phone before the person has seen it and pressed send */
export function AnswerScreen({ round, question, state, first, demo, invitation, link, onSent, onBack }: Props) {
  const [kind, setKind] = useState(first);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);

  // Who gets it stands on the button, so nobody sends to one person and thinks of another
  const sendText = state.partner ? `Send til ${state.partner}` : "Send svaret";
  if (draft) return <Sending {...{ round, draft, state, demo, invitation, onSent }} onBack={() => setDraft(null)} />;
  if (kind === "text") {
    return (
      <Table split heading={question} headingClass="svar-spoergsmaal" demo={demo} footer={<Others now="text" pick={setKind} onBack={onBack} />}>
        <WriteAnswer sendText={sendText} text={text} setText={setText} send={(blob) => setDraft({ kind: "text", mime: "text/plain", blob, seconds: 0 })} />
      </Table>
    );
  }
  return <Record key={kind} {...{ kind, question, demo, link, sendText, onBack }} pick={setKind} send={setDraft} />;
}

function Others({ now, not, pick, onBack }: { now: AnswerKind; /** Already offered as a button */ not?: AnswerKind; pick: (kind: AnswerKind) => void; onBack: () => void }) {
  const names: Record<AnswerKind, string> = { video: "Svar med video", audio: "Svar med lyd", text: "Skriv i stedet" };
  return (
    <>
      {(["video", "audio", "text"] as const)
        .filter((kind) => kind !== now && kind !== not && (kind === "text" || canRecord(kind) !== "format"))
        .map((kind) => (
          <button key={kind} type="button" className="svar-stille" onClick={() => pick(kind)}>
            {names[kind]}
          </button>
        ))}
      <button type="button" className="svar-stille" onClick={onBack}>
        Tilbage
      </button>
    </>
  );
}

// ---- text ----

function WriteAnswer({ sendText, text, setText, send }: { sendText: string; text: string; setText: (text: string) => void; send: (blob: Blob) => void }) {
  const [tried, setTried] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const problem = checkText(text);
  const left = TEXT_LIMITS.max - countCharacters(text.trim());
  const message =
    problem === "too-long" ? `Teksten er ${-left} tegn for lang.` : tried && problem ? `Skriv mindst ${TEXT_LIMITS.min} tegn, så der er noget at åbne.` : "";
  return (
    <form
      className="svar-kort svar-skriv"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (problem) field.current?.focus();
        else send(new Blob([text.trim()], { type: "text/plain" }));
      }}
    >
      <label htmlFor="svar-tekst">Dit svar</label>
      <textarea
        id="svar-tekst"
        ref={field}
        value={text}
        rows={8}
        autoComplete="off"
        aria-describedby="svar-tekst-hjaelp"
        aria-invalid={Boolean(message)}
        onChange={(event) => setText(event.target.value)}
      />
      <p id="svar-tekst-hjaelp" className={message ? "svar-felt-fejl" : "svar-felt-hjaelp"} aria-live="polite">
        {message || (left <= 200 ? `${left} tegn tilbage` : "Op til 2.000 tegn")}
      </p>
      <button type="submit" className="svar-knap">
        {sendText}
      </button>
    </form>
  );
}

// ---- video and sound ----

/** Said before anybody has recorded in vain */
export const NO_FORMAT = "Den gemmer i et format, som nogle telefoner ikke kan afspille, og vi kan ikke lave svaret om bagefter. Åbn siden på din telefon eller i Safari, eller skriv dit svar.";

const BLOCKED: Record<Blocked, (kind: MediaKind) => { title: string; text: string }> = {
  denied: (kind) => ({
    title: kind === "video" ? "Kameraet er slået fra" : "Mikrofonen er slået fra",
    text: "Du eller telefonen har sagt nej. Giv lov i browserens indstillinger for siden, og prøv igen. Du kan også svare på en anden måde.",
  }),
  missing: (kind) => ({
    title: kind === "video" ? "Vi kan ikke finde et kamera" : "Vi kan ikke finde en mikrofon",
    text: "Sæt et til, og prøv igen, eller svar på en anden måde.",
  }),
  busy: (kind) => ({
    title: kind === "video" ? "Kameraet er optaget" : "Mikrofonen er optaget",
    text: "Et opkald, en anden app eller en anden fane bruger det. Luk den, og prøv igen.",
  }),
  unsupported: () => ({
    title: "Der kan ikke optages her",
    text: "Det sker tit, når linket er åbnet inde i en beskedapp. Kopiér linket, og åbn det i Safari eller Chrome. Du kan også skrive dit svar her.",
  }),
  format: (kind) => ({
    title: kind === "video" ? "Browseren kan ikke lave en video, alle kan se" : "Browseren kan ikke lave en lydfil, alle kan høre",
    text: NO_FORMAT,
  }),
  failed: () => ({ title: "Optagelsen gik ikke i gang", text: "Der er ikke optaget noget. Prøv igen. Hjælper det ikke, så svar på en anden måde." }),
};

const HOW_TO: [string, string][] = [
  ["iPhone, Safari", "Tryk på ikonet til venstre i adressefeltet, vælg Indstillinger for websted, og tillad kamera og mikrofon."],
  ["Android, Chrome", "Tryk på ikonet til venstre i adressefeltet, vælg Tilladelser, og slå kamera og mikrofon til."],
  ["Computer", "Klik på ikonet ved adressen, tillad kamera og mikrofon, og genindlæs siden."],
];

const STOPPED: Record<Exclude<StoppedBy, null>, string> = {
  limit: "Tiden er gået, så optagelsen stoppede selv.",
  size: "Optagelsen blev for stor og stoppede selv.",
  interrupted: "Optagelsen blev afbrudt, og det her nåede vi at få med. Se det igennem, før du vælger.",
};

function Record({ kind, question, demo, link, sendText, pick, send, onBack }: { kind: MediaKind; question: string; demo: boolean; link?: string; sendText: string; pick: (kind: AnswerKind) => void; send: (draft: Draft) => void; onBack: () => void }) {
  const recorder = useMemo(() => new Recorder(kind), [kind]);
  const state = useSyncExternalStore(recorder.subscribe, recorder.getState, recorder.getState);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    // The tap on "Svar med video" is what asks
    void recorder.ask();
    return () => recorder.close();
  }, [recorder]);
  useWakeLock(state.phase === "recording");

  const max = MEDIA_LIMITS[kind].maxSeconds;
  const others = <Others now={kind} pick={pick} onBack={onBack} />;
  const stage = (card: ReactNode, controls: ReactNode, footer: ReactNode = others) => (
    <Table split heading={question} headingClass="svar-spoergsmaal svar-spoergsmaal-lille" demo={demo} footer={footer}>
      <div className={`svar-kort svar-scene svar-scene-${kind}`}>{card}</div>
      {controls}
    </Table>
  );

  switch (state.phase) {
    case "idle":
    case "asking":
      return stage(
        <p className="svar-besked" role="status">
          {kind === "video" ? "Browseren spørger, om siden må bruge kamera og mikrofon. Sig ja for at optage." : "Browseren spørger, om siden må bruge mikrofonen. Sig ja for at optage."}
        </p>,
        <p className="svar-note">Intet bliver optaget, før du selv trykker.</p>
      );

    case "resting":
      return stage(
        <p className="svar-besked" role="status">
          {kind === "video" ? "Kameraet blev slukket, da du forlod siden." : "Mikrofonen blev slukket, da du forlod siden."} Der er ikke optaget noget.
        </p>,
        <button type="button" className="svar-knap" onClick={() => void recorder.ask()}>
          {kind === "video" ? "Tænd kameraet" : "Tænd mikrofonen"}
        </button>
      );

    case "blocked": {
      const { title, text } = BLOCKED[state.why](kind);
      return stage(
        <div className="svar-besked" role="alert">
          <h2>{title}</h2>
          <p>{text}</p>
          {state.why === "denied" && (
            <details>
              <summary>Sådan giver du lov</summary>
              <dl>
                {HOW_TO.map(([where, how]) => (
                  <div key={where}>
                    <dt>{where}</dt>
                    <dd>{how}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
        </div>,
        <div className="svar-valg">
          {state.why === "unsupported" && link ? (
            <button type="button" className="svar-knap" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true), () => setCopied(false))}>
              {copied ? "Linket er kopieret" : "Kopiér link"}
            </button>
          ) : (
            state.why !== "format" &&
            state.why !== "unsupported" && (
              <button type="button" className="svar-knap" onClick={() => void recorder.ask()}>
                Prøv igen
              </button>
            )
          )}
          {state.why === "format" && kind === "video" && canRecord("audio") === "yes" && (
            <button type="button" className="svar-knap" onClick={() => pick("audio")}>
              Svar med lyd
            </button>
          )}
          <button type="button" className="svar-knap svar-knap-hvid" onClick={() => pick("text")}>
            Skriv dit svar
          </button>
        </div>,
        <Others now={kind} not="text" pick={pick} onBack={onBack} />
      );
    }

    case "ready":
    case "recording": {
      const running = state.phase === "recording";
      const gone = running ? state.seconds : 0;
      const left = Math.ceil(max - gone);
      return stage(
        <>
          {kind === "video" ? <Preview stream={state.stream} /> : <Level stream={state.stream} />}
          <div className="svar-tid" data-i-gang={running}>
            <span className="svar-ur">{running && left <= 10 ? `${left} sek. tilbage` : clock(gone)}</span>
            <span className="svar-maks">af {clock(max)}</span>
            <span className="svar-spor" style={{ transform: `scaleX(${gone / max})` }} />
          </div>
        </>,
        <div className="svar-optag">
          <button type="button" className="svar-optageknap" data-i-gang={running} onClick={() => (running ? recorder.stop() : recorder.start())}>
            <span aria-hidden="true" />
            {running ? "Stop" : "Optag"}
          </button>
          <p className="svar-note" role="status">
            {!running ? "Du ser det igennem, før du sender." : left <= 10 ? "Ti sekunder tilbage" : "Optager"}
          </p>
        </div>,
        running ? null : others
      );
    }

    case "too-short":
      return stage(
        <p className="svar-besked" role="alert">
          {state.stoppedBy === "interrupted" ? "Optagelsen blev afbrudt, før der kom noget med." : "Det var under tre sekunder, så der er ikke noget at sende."}
        </p>,
        <button type="button" className="svar-knap" onClick={() => void recorder.ask()}>
          Optag igen
        </button>
      );

    case "review":
      return stage(
        <Player blob={state.take.blob} kind={kind} label="Din optagelse" />,
        <>
          <p className="svar-note" role="status">
            {state.stoppedBy ? STOPPED[state.stoppedBy] : `${clock(state.take.seconds)} optaget. Man kan altid filme en skærm, så send kun det, du er tryg ved.`}
          </p>
          <div className="svar-valg">
            <button type="button" className="svar-knap" onClick={() => send({ kind, ...state.take })}>
              {sendText}
            </button>
            <button type="button" className="svar-knap svar-knap-hvid" onClick={() => void recorder.ask()}>
              Optag igen
            </button>
          </div>
        </>
      );
  }
}

function Preview({ stream }: { stream: MediaStream }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);
  // Muted, or the phone would howl. Mirrored, because that is how people know themselves
  return <video ref={video} className="svar-spejl" autoPlay muted playsInline aria-label="Dit kamera" />;
}

/** Bars that follow the voice, so you can see that the microphone hears you */
function Level({ stream }: { stream: MediaStream }) {
  const bars = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const context = new AudioContext();
    const analyser = new AnalyserNode(context, { fftSize: 64, smoothingTimeConstant: 0.7 });
    context.createMediaStreamSource(stream).connect(analyser);
    const levels = new Uint8Array(analyser.frequencyBinCount);
    const draw = () => {
      analyser.getByteFrequencyData(levels);
      const all = bars.current?.children ?? [];
      for (let i = 0; i < all.length; i++) (all[i] as HTMLElement).style.transform = `scaleY(${0.06 + (levels[Math.abs(i - 8) + 1] / 255) * 0.94})`;
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      void context.close();
    };
  }, [stream]);
  return (
    <div className="svar-lyd" ref={bars} role="img" aria-label="Mikrofonen er tændt">
      {Array.from({ length: 17 }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}

export function Player({ blob, kind, label }: { blob: Blob; kind: MediaKind; label: string }) {
  const [broken, setBroken] = useState(false);
  const media = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (media.current) media.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  if (broken) return <p className="svar-besked">Browseren kan ikke afspille {kind === "video" ? "videoen" : "lyden"}. Prøv i Safari eller Chrome.</p>;
  return kind === "video" ? (
    <video ref={media} className="svar-afspil" controls playsInline preload="metadata" aria-label={label} onError={() => setBroken(true)} />
  ) : (
    <div className="svar-lydafspil">
      <audio ref={media} controls preload="metadata" aria-label={label} onError={() => setBroken(true)} />
    </div>
  );
}

/** Keeps the screen on. Not every browser can, and it is only a help, so a no is ignored */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    navigator.wakeLock.request("screen").then(
      (got) => (done ? void got.release() : (lock = got)),
      () => {}
    );
    return () => {
      done = true;
      void lock?.release();
    };
  }, [on]);
}

// ---- on its way ----

function Sending({ round, draft, state, demo, invitation, onSent, onBack }: { round: string; draft: Draft; state: StateView; demo: boolean; invitation?: string; onSent: () => void; onBack: () => void }) {
  const [part, setPart] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<CallProblem | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { partner } = state;
  const sent = useRef(onSent);
  const table = useRef(state);
  useEffect(() => {
    sent.current = onSent;
    table.current = state;
  });
  useWakeLock(!problem);

  useEffect(() => {
    const stop = new AbortController();
    const stay = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", stay);
    // A moment later, so React's double run in development sends one answer and not two
    const begin = setTimeout(() => {
      sendLocked(table.current, round, draft, { onProgress: setPart, onWaiting: setWaiting, signal: stop.signal, invitation }).then(
        () => sent.current(),
        (error) => !stop.signal.aborted && setProblem(error instanceof CallFailed ? error.reason : "server-error")
      );
    }, 0);
    return () => {
      clearTimeout(begin);
      stop.abort();
      window.removeEventListener("beforeunload", stay);
    };
  }, [round, draft, attempt, invitation]);

  const percent = Math.floor(part * 100);
  return (
    <Table heading={problem ? "Svaret er ikke sendt" : waiting ? "Venter på nettet" : "Sender dit svar"} demo={demo}>
      <div className="svar-kort svar-sender">
        <progress value={part} max={1} aria-label="Afsendelse" />
        <p className="svar-procent" aria-live="polite">
          {percent - (percent % 10)} procent sendt
        </p>
        <p>
          {problem
            ? "Optagelsen er her stadig, så længe siden er åben."
            : waiting
              ? "Forbindelsen forsvandt. Vi fortsætter selv, når den er tilbage."
              : `Lad siden stå åben, til det er færdigt.${partner ? ` ${partner} kan ikke se noget endnu.` : ""}`}
        </p>
      </div>
      <Problem problem={problem} />
      {problem && (
        <div className="svar-valg">
          <button
            type="button"
            className="svar-knap"
            onClick={() => {
              setProblem(null);
              setPart(0);
              setAttempt((n) => n + 1);
            }}
          >
            Send igen
          </button>
          <button type="button" className="svar-knap svar-knap-hvid" onClick={onBack}>
            Lav et nyt svar
          </button>
        </div>
      )}
    </Table>
  );
}
