"use client";

import { useCallback, useEffect, useState, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import type { SearchOverlayProps } from "@/components/SearchOverlay";
import { deckIndex } from "@/data/deckIndex";
import { FAMILY_FRIENDLY_DECKS } from "@/data/cardTypes";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { isDeckLocked } from "@/purchases/entitlements";
import { currentUnlocks } from "@/purchases/runtime";

/**
 * Search holds every question, so it is fetched once the page is idle and not with the first load
 * (issue #166). It is there before anyone needs it, also when the net is gone by then.
 */
export function LazySearch(props: SearchOverlayProps) {
  const { isOpen, onClose } = props;
  const [Search, setSearch] = useState<ComponentType<SearchOverlayProps> | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => import("@/components/SearchOverlay").then((m) => setSearch(() => m.SearchOverlay)), []);
  useEffect(() => {
    if (Search) return;
    // Opened before the page was idle, or the first try failed
    if (isOpen) {
      load().catch(() => {
        setFailed(true);
        onClose();
      });
      return;
    }
    const quietly = () => void load().catch(() => {});
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(quietly, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(quietly, 1500);
    return () => clearTimeout(t);
  }, [isOpen, load, onClose, Search]);
  if (Search) return <Search {...props} />;
  return (
    <p role="status" className={isOpen || failed ? "mt-2 w-full text-[0.95rem] text-blaek-2" : "sr-only"}>
      {isOpen ? "Henter søgning" : failed && "Søgningen kunne ikke hentes. Genindlæs siden, når I er på nettet igen."}
    </p>
  );
}

/** State behind search, "pick for us" and the family filter; the app's Spil tab uses it too. */
export function useChooserTools() {
  const router = useRouter();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [kunFamilie, setKunFamilie] = useLocalStorage<boolean>("samtale-spil-kun-familie", false);

  // The deck grid is server-rendered; the filter hides tiles with CSS (globals.css)
  useEffect(() => {
    const html = document.documentElement;
    if (kunFamilie) html.dataset.kunFamilie = "";
    else delete html.dataset.kunFamilie;
    return () => {
      delete html.dataset.kunFamilie;
    };
  }, [kunFamilie]);

  // "/" opens search, unless the user is typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const pickRandom = () => {
    const unlocks = currentUnlocks();
    const open = deckIndex.filter((d) => !isDeckLocked(d.id, unlocks));
    const pool = kunFamilie ? open.filter((d) => FAMILY_FRIENDLY_DECKS.has(d.id)) : open;
    const d = pool[Math.floor(Math.random() * pool.length)];
    router.push(`/spil/${d.id}/`);
  };

  return { isSearchOpen, setIsSearchOpen, kunFamilie, setKunFamilie, pickRandom };
}

/** Search and "pick for us": the only interactive parts of the chooser. */
export function ChooserTools() {
  const { isSearchOpen, setIsSearchOpen, kunFamilie, setKunFamilie, pickRandom } = useChooserTools();

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => setIsSearchOpen(true)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-flade px-4 font-semibold ring-1 ring-streg hover:bg-flade-2"
      >
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
        </svg>
        Søg i spørgsmål
      </button>
      <button
        type="button"
        onClick={pickRandom}
        className="inline-flex min-h-11 items-center rounded-full bg-flade px-4 font-semibold ring-1 ring-streg hover:bg-flade-2"
      >
        Vælg for os
      </button>
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-flade px-4 font-semibold ring-1 ring-streg hover:bg-flade-2">
        <input
          type="checkbox"
          checked={kunFamilie ?? false}
          onChange={(e) => setKunFamilie(e.target.checked)}
          className="h-5 w-5 accent-[var(--bord)]"
        />
        Kun familievenlige
      </label>
      <LazySearch isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </div>
  );
}
