/**
 * Cleans every error report before it leaves the phone (src/lib/fejl.ts). Reports are rebuilt from the
 * few fields we want (error type, stack, app version, OS, phone model), so anything new the SDK adds
 * stays out by default. Player names and card texts must never be in a report: they sit in quotes when
 * the browser puts them in a message (JSON.parse quotes the stored text), so quoted text is hidden.
 *
 * Native crashes do not pass here; patches/@sentry%2Fcapacitor cleans those in Swift and Java.
 */
import type { Breadcrumb, ErrorEvent, EventHint, Exception, StackFrame } from "@sentry/react";

const HIDDEN = "[skjult]";

const UUID = /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi;

/** The secret codes in invitation links start with "sv_", also when they are short or percent-encoded. "sv_SE" stays */
const INVITATION = /sv(?:_|%5F)[\w%-]{6,}/gi;

/** One path segment: ids and tokens go, deck and page names ("36-spoergsmaal") stay */
const isCode = (segment: string) =>
  segment.replace(UUID, "").replace(INVITATION, "") !== segment ||
  /%|@/.test(segment) ||
  segment.split(/[-_.]/).some((part) => /^\d{5,}$/.test(part) || part.length >= 24 || (part.length >= 8 && /\d/.test(part) && /[a-z]/i.test(part)));

/** Drops everything after ? and #, login details and codes in the path */
export function cleanUrl(url: string): string {
  const [, origin = "", path] = /^([a-z][a-z0-9+.-]*:\/\/[^/?#]*)?([^?#]*)/i.exec(url)!;
  return origin.replace(/\/\/.*@/, "//") + path.split("/").map((s) => (isCode(s) ? HIDDEN : s)).join("/");
}

/** The code Safari and Chrome quote, e.g. (reading 'x') and (evaluating 'a.b'), is ours and stays */
const QUOTED_CODE = /(\((?:reading|setting|evaluating) '[^\n]*?'\))/;

/** From the first quote to the last, or to the end: JSON has quotes inside the quotes, and browsers cut long ones off */
const hideQuoted = (text: string) =>
  text
    .replace(/(["`“”„»«]|(^|\W)['‘’])[\s\S]*["'`“”»«‘’]/, `$2${HIDDEN}`)
    .replace(/(["`“”„»«]|(^|\W)['‘’])[\s\S]*$/, `$2${HIDDEN}`);

/** The patterns below get slow on very long texts, so only the start is read, up to the last whole word */
const clip = (text: string) => (text.length > 2000 ? text.slice(0, 2000).replace(/\S+$/, "") : text);

/** Hides what an error message may quote from the user or a database */
export function cleanText(text: string): string {
  return (
    clip(text)
      // Drizzle/SQL values, what somebody threw instead of an error, and Chrome's "to search for 'x' in <text>": to the end
      .replace(/\b(params|with value|with keys)\s*:[\s\S]*$/i, `$1: ${HIDDEN}`)
      .replace(/\b(to search for )[\s\S]*$/i, `$1${HIDDEN}`)
      .replace(/\)=\([^)]*\)/g, `)=(${HIDDEN})`)
      .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s"'`<>)]+/gi, cleanUrl)
      .replace(INVITATION, HIDDEN)
      // A short address without https:// in front: /i#code, i#code and /i?code. "#418" and "this.#card" are not addresses
      .replace(/([\w/%-])#[^\s"'`<>)\]]+/g, "$1")
      .replace(/(\/[\w.%-]*)\?[\w%][^\s"'`<>)]*/g, "$1")
      .replace(/([?#])[\w[\]%.-]+=[^\s"'`)]*/g, `$1${HIDDEN}`)
      .replace(/[^\s"'<>(),;:]+@[^\s"'<>(),;:]+/g, HIDDEN)
      .split(QUOTED_CODE)
      .map((part, i) => (i % 2 ? part : hideQuoted(part)))
      .join("")
      .replace(UUID, HIDDEN)
      .replace(/-?\b\d{1,3}\.\d+\s*[,;]\s*-?\d{1,3}\.\d+\b/g, HIDDEN)
      .replace(/-?\b\d{1,3}[.,]\d{3,}\b/g, HIDDEN)
      .replace(/\+?\d(?:[\s().-]?\d){6,}/g, HIDDEN)
      .replace(/\b(?=\w*\d)(?=\w*[a-z])\w{12,}\b|\b[\w-]{32,}\b/gi, HIDDEN)
      .slice(0, 500)
  );
}

/** error.name can be set to anything; a real one is a plain identifier */
const cleanType = (type: unknown) => (typeof type === "string" && /^[A-Za-z_$][\w$.]{0,59}$/.test(type) ? type : "Error");

const cleanFrame = ({ filename, function: fn, module, lineno, colno, in_app, platform, instruction_addr, addr_mode, debug_id }: StackFrame): StackFrame => ({
  // The file is part of the app, so its name stays, also when it is a hash
  filename: filename?.replace(/[?#].*$/, ""),
  function: fn,
  module,
  lineno,
  colno,
  in_app,
  platform,
  instruction_addr,
  addr_mode,
  debug_id,
});

const cleanException = ({ type, value, mechanism, stacktrace }: Exception): Exception => ({
  type: cleanType(type),
  value: value && cleanText(value),
  mechanism: mechanism && { type: mechanism.type, handled: mechanism.handled },
  stacktrace: stacktrace && { frames: stacktrace.frames?.map(cleanFrame) },
});

function pick(source: Record<string, unknown> | undefined, keys: string[]) {
  return source && Object.fromEntries(keys.filter((key) => key in source).map((key) => [key, source[key]]));
}

function rebuild(event: ErrorEvent): ErrorEvent {
  const { app, device, os } = event.contexts ?? {};
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    release: event.release,
    dist: event.dist,
    environment: event.environment,
    sdk: event.sdk && { name: event.sdk.name, version: event.sdk.version },
    // Only a thrown text gives a message, never our own code
    message: event.message && HIDDEN,
    exception: event.exception && { values: event.exception.values?.map(cleanException) },
    contexts: {
      ...(app && { app: pick(app, ["app_identifier", "app_name", "app_version", "app_build"]) }),
      ...(device && { device: pick(device, ["model", "model_id", "family", "brand", "manufacturer", "arch", "simulator"]) }),
      ...(os && { os: pick(os, ["name", "version", "build"]) }),
    },
    tags: pick(event.tags, ["event.origin", "event.environment"]) as ErrorEvent["tags"],
    breadcrumbs: event.breadcrumbs?.map(cleanBreadcrumb).filter((crumb) => crumb !== null),
  };
}

/** beforeSend: never throws. If the cleaning fails, only the error type is sent */
export function cleanEvent(event: ErrorEvent, hint?: EventHint): ErrorEvent {
  // Attachments travel next to the event
  if (hint) hint.attachments = [];
  try {
    return rebuild(event);
  } catch {
    let type = "Error";
    try {
      type = cleanType(event.exception?.values?.at(-1)?.type);
    } catch {
      // the type itself could not be read
    }
    return { type: undefined, exception: { values: [{ type }] } };
  }
}

/**
 * beforeBreadcrumb: page changes, requests and the phone's own app events, without their texts. Taps
 * and console lines are dropped, because they carry button labels and log texts.
 */
export function cleanBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  try {
    const { category, data, level, timestamp, type } = crumb;
    if (!category || !/^(navigation|fetch|xhr|app\.lifecycle|ui\.lifecycle|device\.\w+|network\.event)$/.test(category)) return null;
    const clean: Record<string, unknown> = {};
    for (const key of ["from", "to", "url"]) if (typeof data?.[key] === "string") clean[key] = cleanUrl(data[key]);
    if (typeof data?.method === "string" && /^[A-Z]{3,7}$/.test(data.method)) clean.method = data.method;
    if (typeof data?.status_code === "number") clean.status_code = data.status_code;
    return { category, level, timestamp, type, data: clean };
  } catch {
    return null;
  }
}
