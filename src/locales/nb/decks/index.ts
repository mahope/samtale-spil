import type { AppLocaleDeck } from "../../types";
import { couples } from "./couples";
import { deep } from "./deep";
import { family } from "./family";
import { friends } from "./friends";
import { jul } from "./jul";
import { more } from "./more";
import { school } from "./school";
import { seasonal } from "./seasonal";

/** Pratespill's decks: Danish deck id -> Norwegian deck, the same decks and card ids as Goodtalk (src/locales/en/decks) */
export const localeDecks: Record<string, AppLocaleDeck> = { ...couples, ...family, ...friends, ...deep, ...more, ...school, ...seasonal, ...jul };
