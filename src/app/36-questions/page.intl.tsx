import type { Metadata } from "next";
import { OG_BASE } from "@/config/site";
import { IntlHeader, IntlFooter } from "@/intl/Chrome";
import { intlDeckById } from "@/intl/data";
import { StudyLanding, type StudyLandingContent } from "@/components/site/StudyLanding";
import { trekseksLanguages } from "@/locales/alternates";

const title = "36 Questions That Bring You Closer: The Study and the List";
const description =
  "The 36 questions from Arthur Aron's closeness study, in plain English and in three sets. Read what the study found, and play the questions free online.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/36-questions/", languages: trekseksLanguages },
  openGraph: { ...OG_BASE, url: "/36-questions/", title, description },
};

const deck = intlDeckById.get("36-spoergsmaal")!;
const questions = deck.questions.map((q) => q.text);

const content: StudyLandingContent = {
  deckId: "36-spoergsmaal",
  h1: "36 Questions That Bring You Closer",
  lead: "In 1997 the psychologist Arthur Aron and his colleagues had two strangers at a time put 36 questions to each other, each one more personal than the last. Here are the questions in our own words, in the same three sets, so you can try it yourselves.",
  play: { href: `/play/${deck.slug}/`, label: "Play the 36 questions" },
  sections: [
    {
      heading: "What was the study?",
      paragraphs: [
        "Aron and his colleagues wanted to know whether closeness between two people can be created in a laboratory. Each participant met a stranger and the two spent 45 minutes together. Some pairs took turns answering the 36 questions. Other pairs were given questions for ordinary small talk.",
        "Afterwards the participants rated how close they felt to the other person. The pairs who had asked the 36 questions felt closer than the pairs who had made small talk. The paper is called \"The Experimental Generation of Interpersonal Closeness\", and it is about closeness, not about falling in love.",
        "The questions became known as the ones that make people fall in love, especially after an essay in The New York Times in 2015. It makes a good story, but the study did not promise love. It showed that people can grow closer by taking turns telling each other about themselves and getting a little more personal with each question.",
      ],
    },
    {
      heading: "How to use the questions",
      paragraphs: [
        "Go through them in order. They get deeper as you go, and that is the point: you open up a little at a time, and it feels less daunting once you have warmed up. You both answer every question, and you take turns going first.",
        "Set aside about an hour. It is perfectly fine to skip a question or leave the last set for another day. If a question touches a sore spot, take it slowly. This is a conversation game for company and closeness, not therapy.",
      ],
    },
  ],
  questionsHeading: "The 36 questions",
  sets: [
    { heading: "Set I: light and curious", text: "Warm up with your days, your dreams and small choices.", questions: questions.slice(0, 12), startAt: 1 },
    { heading: "Set II: personal", text: "Now it is about memories, friendship and what matters to you.", questions: questions.slice(12, 24), startAt: 13 },
    { heading: "Set III: close", text: "The last questions are the most vulnerable. Take your time.", questions: questions.slice(24, 36), startAt: 25 },
  ],
  faqHeading: "Questions and answers",
  faq: [
    { q: "Does it cost anything to play the 36 questions?", a: "No. On the website the deck is free, with no account and no ads." },
    { q: "Will they really make you fall in love?", a: "The study measured closeness between strangers, not love. The questions can make it easier to talk about what matters, but they can't promise anything." },
    { q: "How long does it take?", a: "In the study the questions took 45 minutes. Plan for an hour if you want room to answer properly." },
    { q: "Are these the original questions?", a: "They are reworded in our own words, but the order and the content follow the three sets from the study." },
  ],
  sourceHeading: "Source",
  source:
    "Aron, A., Melinat, E., Aron, E. N., Vallone, R. D., & Bator, R. J. (1997). The Experimental Generation of Interpersonal Closeness: A Procedure and Some Preliminary Findings. Personality and Social Psychology Bulletin, 23(4), 363-377.",
  app: {
    text: "The 36 questions are also in the Goodtalk app for iPhone and Android, where you can play them offline and save your favorites.",
    href: "/app/",
    label: "See the app",
  },
};

export default function ThirtySixQuestionsPage() {
  return <StudyLanding c={content} header={<IntlHeader />} footer={<IntlFooter danishHref={trekseksLanguages.da} />} />;
}
