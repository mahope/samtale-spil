"use client";

import { useFeed, useFeedReady } from "@/feed/useFeed";
import { useProgress } from "@/hooks/useLocalStorage";
import { useState } from "react";
import { useRouter } from "next/navigation";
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
  const update = useFeed().get(props.deckId);
  const ready = useFeedReady();
  const isLocked = useIsDeckLocked();
  const deckTrial = useDeckTrial(props.deckId);
  // True once a trial card was turned in this visit: the deck then stays open until the person leaves
  const [sawTrial, setSawTrial] = useState(false);
  // (APP_BUILD is inlined, so the websites drop everything about locks and trials)
  const locked = process.env.APP_BUILD === "1" && isLocked(props.deckId) && ready;
  useLockedDeckOpened(props.deckId, locked);
  // The apps wait for the saved card feed, so a game never starts on cards that are about to change
  if (!ready) return <div className="filt min-h-dvh" />;
  const name = update?.name ?? props.name;
  // A paid deck whose three trial cards are used up, opened again by a link or reminder
  if (locked && deckTrial.exhausted && !sawTrial) return <LockedDeck deckName={name} unlockHref="/unlock/?kilde=laast-bunke" backHref="/" />;
  const trial: Trial | null = locked
    ? {
        left: deckTrial.left,
        exhausted: deckTrial.exhausted,
        canTurn: deckTrial.canTurn,
        record: (cardId) => {
          setSawTrial(true);
          deckTrial.record(cardId);
        },
      }
    : null;
  return <PlayDeckCards {...props} key={props.deckId} name={name} questions={update?.questions ?? props.questions} trial={trial} />;
}

/** The three trial cards of a locked deck (the apps only; null on websites and for decks that are open) */
interface Trial {
  left: number;
  exhausted: boolean;
  canTurn: (cardId: string) => boolean;
  record: (cardId: string) => void;
}

function PlayDeckCards({ deckId, name, sharePath, backHref, questions: latest, jokers = true, trial }: PlayDeckProps & { trial: Trial | null }) {
  // A feed update during a game takes effect the next time the deck is opened, so the card on the table stays
  const [questions] = useState(latest);
  const router = useRouter();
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
    if (!joker && process.env.APP_BUILD === "1") {
      // A completed round stays recorded until the next round starts.
      if (at.pos === 0 && pile.length === questions.length) resetCategory(deckId);
      markAnswered(deckId, card.id);
    }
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
      answered={questions.length - pile.length + at.pos}
      total={questions.length}
      onReset={() => {
        if (needsPurchase()) return;
        if (process.env.APP_BUILD === "1") resetCategory(deckId);
        setPile(shuffle(questions));
        setAt({ pos: 0, turn: 0 });
        setIsFlipped(false);
      }}
      onNext={next}
      hint={trial ? (trial.left > 0 ? iap.trialLeft(trial.left) : iap.trialDone) : undefined}
    >
      <AnimatePresence mode="wait">
        <motion.div key={`${card.id}-${at.turn}-${at.pos}`} {...dealMotion} className="w-full">
          <QuestionCard
            question={card}
            categoryName={joker ? ui.cardType.label.joker : name}
            isFlipped={isFlipped}
            onFlip={() => {
              // A card of a locked deck turned face up uses one of the three trial cards (jokers are not deck cards)
              if (process.env.APP_BUILD === "1" && trial && !isFlipped && !joker) {
                // A fourth card face up (after "shuffle again" or new cards from the feed) needs the purchase
                if (!trial.canTurn(card.id)) {
                  router.push("/unlock/?kilde=fjerde-kort");
                  return;
                }
                trial.record(card.id);
              }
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
