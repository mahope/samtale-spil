"use client";

import { useFeed, useFeedReady } from "@/feed/useFeed";
import { useProgress } from "@/hooks/useLocalStorage";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QuestionCard } from "@/components/QuestionCard";
import { PlayScreen, dealMotion } from "@/components/PlayScreen";
import { useFavorites } from "@/hooks/useLocalStorage";
import { track } from "@/utils/track";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { JOKER_KEY, jokerAt, stepDeck, type DeckTurn } from "@/lib/joker";
import type { Question } from "@/types";
import { ui } from "@/locale/ui";
import { LockedDeck } from "@/components/app/LockedDeck";
import { useIsDeckLocked } from "@/purchases/access";

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface PlayDeckProps {
  deckId: string;
  name: string;
  sharePath: string;
  backHref?: string;
  questions: Question[];
  jokers?: boolean;
}

/** One deck on an international site: shuffled once, played card by card. Browser only. */
export function PlayDeck(props: PlayDeckProps) {
  const isLocked = useIsDeckLocked();
  const update = useFeed().get(props.deckId);
  const ready = useFeedReady();
  if (!ready) return <div className="filt min-h-dvh" />;
  // A paid deck opened by a link or reminder without the purchase (the apps only; websites are never locked)
  // (APP_BUILD is inlined, so the websites drop this branch and the LockedDeck code with it)
  if (process.env.APP_BUILD === "1" && isLocked(props.deckId)) return <LockedDeck deckName={update?.name ?? props.name} unlockHref="/unlock/" backHref="/" />;
  return <PlayDeckCards {...props} key={update?.hash ?? props.deckId} name={update?.name ?? props.name} questions={update?.questions ?? props.questions} />;
}

function PlayDeckCards({ deckId, name, sharePath, backHref, questions, jokers = true }: PlayDeckProps) {
  const { getCategoryProgress, markAnswered, resetCategory } = useProgress();
  const [pile, setPile] = useState(() => {
    const saved = new Set(process.env.APP_BUILD === "1" ? getCategoryProgress(deckId).answeredIds : []);
    const remaining = questions.filter(q => !saved.has(q.id));
    return shuffle(remaining.length ? remaining : questions);
  });
  const [at, setAt] = useState<DeckTurn>({ pos: 0, turn: 0 });
  const [isFlipped, setIsFlipped] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites();
  const [jokerSetting] = useLocalStorage<boolean>(JOKER_KEY, true);
  const jokerOn = jokers && (jokerSetting ?? true);
  const joker = jokerAt(at.turn, deckId, jokerOn);
  const card = joker ?? pile[at.pos];

  const next = () => {
    if (!joker && process.env.APP_BUILD === "1") {
      // A completed round stays recorded until the next round starts.
      if (at.pos === 0 && pile.length === questions.length) resetCategory(deckId);
      markAnswered(deckId, card.id);
    }
    if (at.turn === 0) track("Spil startet", { kategori: deckId });
    setIsFlipped(false);
    const step = stepDeck(at, pile.length, jokerOn, deckId);
    if (step.wrapped) setPile(shuffle(questions));
    setAt({ pos: step.pos, turn: step.turn });
  };

  return (
    <PlayScreen
      deckId={deckId}
      title={name}
      backHref={backHref}
      answered={questions.length - pile.length + at.pos}
      total={questions.length}
      onReset={() => {
        if (process.env.APP_BUILD === "1") resetCategory(deckId);
        setPile(shuffle(questions));
        setAt({ pos: 0, turn: 0 });
        setIsFlipped(false);
      }}
      onNext={next}
    >
      <AnimatePresence mode="wait">
        <motion.div key={`${card.id}-${at.turn}-${at.pos}`} {...dealMotion} className="w-full">
          <QuestionCard
            question={card}
            categoryName={joker ? ui.cardType.label.joker : name}
            isFlipped={isFlipped}
            onFlip={() => setIsFlipped((f) => !f)}
            isFavorite={isFavorite(card.id)}
            onToggleFavorite={() => toggleFavorite(card)}
            sharePath={sharePath}
          />
        </motion.div>
      </AnimatePresence>
    </PlayScreen>
  );
}
