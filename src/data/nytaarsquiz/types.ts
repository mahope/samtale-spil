/**
 * The New Year quiz (J4, 2.3.0): three tracks in one quiz. No text in the shared parts, so every
 * language ships only its own words (src/locales/<code>/nytaarsquiz.ts).
 */
export const SPOR = ["aaret", "boern", "par"] as const;
export type Spor = (typeof SPOR)[number];

/** A multiple-choice question as a language writes it; the answer order is the same in every language */
export interface QuizSpoergsmaal {
  spoergsmaal: string;
  svar: string[];
  /** Index into `svar` */
  rigtig: number;
  forklaring: string;
}

/** Texts of the quiz screen. `{n}`, `{total}`, `{name}`, `{names}`, `{a}`, `{b}` and `{points}` are filled in by fill() */
export interface QuizUi {
  /** Short name of the quiz, e.g. in the share text */
  name: string;
  /** One line for list rows and the New Year spotlight */
  rowText: string;
  chooseTrack: string;
  tracks: Record<Spor, { label: string; text: string }>;
  players: string;
  teams: string;
  countPlayers: string;
  countTeams: string;
  /** "Spiller {n}" */
  playerName: string;
  /** "Hold {n}" */
  teamName: string;
  start: string;
  resume: string;
  restart: string;
  /** "Spørgsmål {n} af {total}" */
  questionOf: string;
  /** "{name} svarer" */
  turn: string;
  /** Label of the answer buttons, read out by screen readers */
  answers: string;
  /** "{a} svarer i hemmelighed" */
  parAnswers: string;
  /** "{b} gætter" */
  parGuesses: string;
  parRight: string;
  parWrong: string;
  /** Shown after a right answer */
  rightAnswer: string;
  /** Shown after a wrong answer */
  wrongAnswer: string;
  parRightDone: string;
  parWrongDone: string;
  next: string;
  finish: string;
  scoreboard: string;
  /** "{points} point" */
  points: string;
  doneTitle: string;
  doneText: string;
  /** "Vinder: {names}" */
  winner: string;
  /** "Uafgjort mellem {names}" */
  tie: string;
  /** One player: "Du fik {n} af {total} rigtige" */
  soloScore: string;
  share: string;
  /** The text of the share, before the link */
  shareText: string;
  copied: string;
  again: string;
  otherTrack: string;
  /** Link to the print page; websites only */
  printLink: string;
  sourcesHeading: string;
  /** Path of the quiz on the public site (with a trailing slash), for the share link */
  sharePath: string;
}

/** Page and print texts: the websites (da, en) only */
export interface QuizWeb {
  metaTitle: string;
  metaDescription: string;
  h1: string;
  lead: string;
  faq: { q: string; a: string }[];
  faqHeading: string;
  /** Text and link label when the app promotion box does not show */
  appLink: string;
  print: {
    metaTitle: string;
    metaDescription: string;
    h1: string;
    intro: string;
    button: string;
    back: string;
    answerKeyHeading: string;
    parHint: string;
    /** "Svar" / "Answer" before a right answer in the key */
    answerLabel: string;
  };
}

/** Everything one language has of the quiz */
export interface QuizTexts {
  ui: QuizUi;
  /** Adult track, 2026 in review: the ids of this language's list (the Danish and the English list differ) */
  aaret: Record<string, QuizSpoergsmaal>;
  /** Children's track: New Year and winter */
  boern: Record<string, QuizSpoergsmaal>;
  /** Couples' track: the question the partner is guessed on */
  par: Record<string, string>;
  web?: QuizWeb;
}

/** One card of a track, resolved for the game screen */
export interface QuizKort {
  id: string;
  text: string;
  /** Empty on the couples' track */
  svar: string[];
  rigtig: number;
  forklaring: string;
}

export interface QuizKilde {
  url: string;
  titel: string;
  dato: string;
}
