/** Limits of one answer. The recorder, the text field and the server use the same numbers. */
export const MEDIA_LIMITS = {
  video: { maxSeconds: 120, minSeconds: 3 },
  audio: { maxSeconds: 300, minSeconds: 3 },
} as const;
export const MAX_BYTES = 80 * 1024 * 1024;
export const TEXT_LIMITS = { min: 20, max: 2000 } as const;
/** 2,000 of the longest emoji, with room for what the lock adds. The server cannot count the characters */
export const MAX_TEXT_BYTES = 96 * 1024;
/** The most a lock adds to an answer: a header of a few thousand bytes and 16 for each 64 kB */
export const LOCK_ROOM = 64 * 1024;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
export const TIMES = {
  /** An invitation link works this long */
  invitation: 72 * HOUR,
  /** The link that lets somebody back in works this long */
  reopen: 72 * HOUR,
  /** The person whose place it is has this long to say that it is not them, before anybody is let in */
  objection: DAY,
  /** And this long when a browser of theirs was here within "inUse": then it is less likely that they lost it */
  longObjection: 3 * DAY,
  inUse: 7 * DAY,
  /** After the wait the other person has this long to let them in */
  letIn: 2 * DAY,
  /** After a no from that place, nobody can make a new link for it this long */
  afterNo: 7 * DAY,
  /** A round takes answers this long */
  answerWindow: 7 * DAY,
  /** The two have this long to say yes to each other. Then the guest's answer is deleted */
  sayYes: 7 * DAY,
  /** Someone who began before the window or the link closed gets this long to finish sending */
  sendGrace: HOUR,
  /** After this a round and its answers are gone */
  keep: 90 * DAY,
} as const;

const graphemes = new Intl.Segmenter("da", { granularity: "grapheme" });
/** Characters as a person counts them: an emoji is one, not two */
export const countCharacters = (text: string) => [...graphemes.segment(text)].length;

export type MediaKind = keyof typeof MEDIA_LIMITS;
export type AnswerKind = MediaKind | "text";
export type AnswerProblem = "too-short" | "too-long" | "too-big" | "empty";

export function checkText(text: string): AnswerProblem | null {
  const n = countCharacters(text.trim());
  if (n === 0) return "empty";
  if (n < TEXT_LIMITS.min) return "too-short";
  return n > TEXT_LIMITS.max ? "too-long" : null;
}

export function checkMedia(kind: MediaKind, seconds: number, bytes: number): AnswerProblem | null {
  if (!(bytes > 0)) return "empty";
  if (bytes > MAX_BYTES) return "too-big";
  if (!(seconds >= MEDIA_LIMITS[kind].minSeconds)) return "too-short";
  // The recorder stops itself at the limit; the last piece can run a moment over
  return seconds > MEDIA_LIMITS[kind].maxSeconds + 2 ? "too-long" : null;
}
