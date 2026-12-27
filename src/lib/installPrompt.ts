/**
 * Chrome on Android offers installation through `beforeinstallprompt`, which fires once per page load,
 * often on the front page before a game is opened. AppNudge, which is in the layout of both
 * websites, imports this file, so the event is caught on every page and kept for the card on the game screen (InstallTilbud).
 * Other systems are left alone: Chrome on a computer keeps its own install icon.
 */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let saved: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function save(event: BeforeInstallPromptEvent | null) {
  saved = event;
  listeners.forEach((l) => l());
}

if (process.env.APP_BUILD !== "1" && typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    if (!/Android/i.test(navigator.userAgent)) return;
    e.preventDefault();
    save(e as BeforeInstallPromptEvent);
  });
  window.addEventListener("appinstalled", () => save(null));
}

export const hasInstallPrompt = () => saved !== null;

export function subscribeInstallPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Opens the browser's own dialog. An event can only be used once, so it is dropped whatever the answer is. */
export async function openInstallPrompt(): Promise<"accepted" | "dismissed" | "failed"> {
  const event = saved;
  if (!event) return "failed";
  try {
    await event.prompt();
    return (await event.userChoice).outcome;
  } catch {
    return "failed";
  } finally {
    save(null);
  }
}
