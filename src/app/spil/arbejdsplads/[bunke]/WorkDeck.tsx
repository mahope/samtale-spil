"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IconLaas } from "@/components/app/icons";
import { dealMotion, PlayScreen } from "@/components/PlayScreen";
import { QuestionCard } from "@/components/QuestionCard";
import { useFavorites } from "@/hooks/useLocalStorage";
import { useWorkPack } from "@/purchases/workPackAccess";
import type { Question } from "@/types";
import { track } from "@/utils/track";

export interface WorkDeckProps {
  deckId: string;
  name: string;
  questions: Question[];
}

/** Shuffled, but the card that rounds off the meeting stays the last one */
export function dealWorkDeck(questions: Question[]): Question[] {
  const a = questions.slice(0, -1);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return [...a, ...questions.slice(-1)];
}

export function WorkDeck(props: WorkDeckProps) {
  const { active } = useWorkPack();
  if (!active) return <LockedWorkDeck name={props.name} />;
  return <WorkDeckCards {...props} />;
}

function LockedWorkDeck({ name }: { name: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-10 text-center" data-arbejdsplads="laast">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-flade ring-1 ring-streg" aria-hidden="true">
        <IconLaas className="h-6 w-6" />
      </span>
      <h1 className="mt-5 text-2xl font-bold tracking-[-0.015em]">{name} hører til Arbejdspladspakken</h1>
      <p className="mt-3 text-[17px] leading-snug text-blaek-2">Bunken åbner med abonnementet til arbejdspladser.</p>
      <Link
        href="/arbejdsplads/"
        className="app-press mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-bord px-6 font-bold text-white dark:bg-kridt dark:text-kridt-blaek"
      >
        Se Arbejdspladspakken
      </Link>
      <Link href="/" className="app-press mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 font-semibold ring-1 ring-streg">
        Til bunkerne
      </Link>
    </main>
  );
}

function WorkDeckCards({ deckId, name, questions }: WorkDeckProps) {
  const [pile, setPile] = useState(() => dealWorkDeck(questions));
  const [pos, setPos] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites();
  const card = pile[pos];

  const deal = () => {
    setPile(dealWorkDeck(questions));
    setPos(0);
    setIsFlipped(false);
  };

  return (
    <PlayScreen
      deckId={deckId}
      title={name}
      backHref="/arbejdsplads/"
      answered={pos}
      total={pile.length}
      onReset={deal}
      onNext={() => {
        if (pos === 0) track("Spil startet", { kategori: deckId });
        if (pos + 1 >= pile.length) return deal();
        setIsFlipped(false);
        setPos(pos + 1);
      }}
      hint="Alle må sige pas."
    >
      <AnimatePresence mode="wait">
        <motion.div key={card.id} {...dealMotion} className="w-full">
          <QuestionCard
            question={card}
            categoryName={name}
            isFlipped={isFlipped}
            onFlip={() => setIsFlipped((f) => !f)}
            isFavorite={isFavorite(card.id)}
            onToggleFavorite={() => toggleFavorite(card)}
            sharePath="/arbejdsplads/"
          />
        </motion.div>
      </AnimatePresence>
    </PlayScreen>
  );
}
