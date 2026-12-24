/**
 * Error reports from the native apps to our own error server (it speaks Sentry's protocol, so another
 * receiver is only another address). Errors only: no traces, replay, screenshots or sessions.
 * The websites and the 18+ app build without APP_BUILD and report nothing.
 */
import type { CapacitorOptions } from "@sentry/capacitor";
import { isNative } from "@/lib/platform";
import { cleanBreadcrumb, cleanEvent } from "@/lib/fejlRens";

/** Public address, not a secret. NEXT_PUBLIC_FEJL_DSN overrides it at build time; empty turns reports off */
const DSN = process.env.NEXT_PUBLIC_FEJL_DSN ?? "https://721347b71d984b63ac93a546f2ee51fd@fejlspor.mahoje.dk/71";

export const errorOptions = (dsn: string): CapacitorOptions => ({
  dsn,
  sendDefaultPii: false,
  enableAutoSessionTracking: false,
  sendClientReports: false,
  beforeSend: cleanEvent,
  beforeBreadcrumb: cleanBreadcrumb,
});

type Capture = (error: unknown) => void;
let started: Promise<Capture | null> | null = null;

async function start(): Promise<Capture | null> {
  // Written out so the bundler sees the constants: on websites everything below is dead code
  if (process.env.APP_BUILD !== "1" || process.env.NODE_ENV !== "production") return null;
  if (!DSN || !isNative()) return null;
  try {
    const [Sentry, { init }] = await Promise.all([import("@sentry/capacitor"), import("@sentry/react")]);
    Sentry.init(errorOptions(DSN), init);
    return (error) => void Sentry.captureException(error);
  } catch {
    // the app works the same without error reports
    return null;
  }
}

/** Starts the reports once, in the background: nothing waits for it and it never throws */
export function startErrorReports(): Promise<Capture | null> {
  return (started ??= start());
}

/** Reports an error an error screen has caught */
export function reportError(error: unknown) {
  startErrorReports()
    .then((capture) => capture?.(error))
    .catch(() => {});
}
