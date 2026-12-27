"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { QuestionCard } from "@/components/QuestionCard";
import { PlayScreen, dealMotion } from "@/components/PlayScreen";
import { InstallTilbud } from "@/components/InstallTilbud";
import { useFavorites } from "@/hooks/useLocalStorage";
import { track } from "@/utils/track";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { JOKER_KEY, jokerAt, stepDeck, type DeckTurn } from "@/lib/joker";
import type { Question } from "@/types";
import { ui } from "@/locale/ui";
import { LockedDeck } from "@/components/app/LockedDeck";
import { useDeckTrial, useIsDeckLocked, useLockedDeckOpened } from "@/purchases/access";
import { iap } from "@/locale/iap";
import { noteDeckCompleted } from "@/lib/review";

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
  const deckTrial = useDeckTrial(props.deckId);
  // True once a trial card was turned in this visit: the deck then stays open until the person leaves
  const [sawTrial, setSawTrial] = useState(false);
  // (APP_BUILD is inlined, so the websites drop everything about locks and trials)
  const locked = process.env.APP_BUILD === "1" && isLocked(props.deckId);
  useLockedDeckOpened(props.deckId, locked);
  // A paid deck whose three trial cards are used up, opened again by a link or reminder
  if (locked && deckTrial.exhausted && !sawTrial) return <LockedDeck deckName={props.name} unlockHref="/unlock/?kilde=laast-bunke" backHref="/" />;
  const trial: Trial | null = locked
    ? {
        left: deckTrial.left,
        exhausted: deckTrial.exhausted,
        record: (cardId) => {
          setSawTrial(true);
          deckTrial.record(cardId);
        },
      }
    : null;
  return <PlayDeckCards {...props} trial={trial} />;
}

/** The three trial cards of a locked deck (the apps only; null on websites and for decks that are open) */
interface Trial {
  left: number;
  exhausted: boolean;
  record: (cardId: string) => void;
}

function PlayDeckCards({ deckId, name, sharePath, backHref, questions, jokers = true, trial }: PlayDeckProps & { trial: Trial | null }) {
  const router = useRouter();
  const [pile, setPile] = useState(() => shuffle(questions));
  const [at, setAt] = useState<DeckTurn>({ pos: 0, turn: 0 });
  const [isFlipped, setIsFlipped] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites();
  const [jokerSetting] = useLocalStorage<boolean>(JOKER_KEY, true);
  const jokerOn = jokers && (jokerSetting ?? true);
  const joker = jokerAt(at.turn, deckId, jokerOn);
  const card = joker ?? pile[at.pos];

  // The trial cards are used up: any new card (the next one, or a reshuffle) is the purchase screen
  const needsPurchase = () => {
    if (process.env.APP_BUILD === "1" && trial?.exhausted) {
      router.push("/unlock/?kilde=fjerde-kort");
      return true;
    }
    return false;
  };

  const next = () => {
    if (needsPurchase()) return;
    if (at.turn === 0) track("Spil startet", { kategori: deckId });
    setIsFlipped(false);
    const step = stepDeck(at, pile.length, jokerOn, deckId);
    if (step.wrapped) {
      setPile(shuffle(questions));
      noteDeckCompleted();
    }
    setAt({ pos: step.pos, turn: step.turn });
  };

  return (
    <PlayScreen
      deckId={deckId}
      title={name}
      backHref={backHref}
      answered={at.pos}
      total={pile.length}
      onReset={() => {
        if (needsPurchase()) return;
        setPile(shuffle(questions));
        setAt({ pos: 0, turn: 0 });
        setIsFlipped(false);
      }}
      onNext={next}
      hint={trial ? (trial.left > 0 ? iap.trialLeft(trial.left) : iap.trialDone) : undefined}
      footer={<InstallTilbud />}
    >
      <AnimatePresence mode="wait">
        <motion.div key={`${card.id}-${at.turn}-${at.pos}`} {...dealMotion} className="w-full">
          <QuestionCard
            question={card}
            categoryName={joker ? ui.cardType.label.joker : name}
            isFlipped={isFlipped}
            onFlip={() => {
              // A card of a locked deck turned face up uses one of the three trial cards (jokers are not deck cards)
              if (trial && !isFlipped && !joker) trial.record(card.id);
              setIsFlipped((f) => !f);
            }}
            isFavorite={isFavorite(card.id)}
            onToggleFavorite={() => toggleFavorite(card)}
            sharePath={sharePath}
          />
        </motion.div>
      </AnimatePresence>
    </PlayScreen>
  );
}
