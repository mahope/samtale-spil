"use client";

import dynamic from "next/dynamic";
import type { WorkDeckProps } from "./WorkDeck";

// The pile is shuffled at random, so the game only renders in the browser
const WorkDeck = dynamic(() => import("./WorkDeck").then((m) => m.WorkDeck), {
  ssr: false,
  loading: () => <div className="filt min-h-dvh" />,
});

export function WorkDeckLoader(props: WorkDeckProps) {
  return <WorkDeck {...props} />;
}
