import { publish } from "./store";
import { refresh } from "./refresh";
import release from "./release.json";

let started = false;
export async function startFeed(lang: string) {
  if (started) return;
  started = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const decks = await refresh(lang, release, window.localStorage, async (path) => {
      const response = await fetch("https://snakkespil.dk/content/v1/" + path, {
        signal: controller.signal,
        credentials: "omit",
        redirect: "error",
      });
      if (!response.ok) throw Error("Feed unavailable");
      return response.text();
    });
    publish(decks ?? []);
  } finally {
    clearTimeout(timer);
  }
}
