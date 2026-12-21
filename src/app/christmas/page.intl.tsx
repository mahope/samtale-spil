import type { Metadata } from "next";
import { OG_BASE } from "@/config/site";
import { IntlHeader, IntlFooter } from "@/intl/Chrome";
import { intlDeckById } from "@/intl/data";
import { JulLanding, type JulLandingContent } from "@/components/site/JulLanding";
import { julLanguages } from "@/locales/alternates";

const title = "Christmas Eve Conversation Cards: Christmas with Kids and without";
const description =
  "Free Christmas Eve conversation cards for families with children and for adults. Questions, memories and small Christmas games for the dinner table and the waiting.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/christmas/", languages: julLanguages },
  openGraph: { ...OG_BASE, url: "/christmas/", title, description, images: [{ url: "/christmas/og.png", width: 1200, height: 630 }] },
};

const kids = intlDeckById.get("juleaften-boern")!;
const adults = intlDeckById.get("juleaften-uden-boern")!;
const cards = (deck: typeof kids) => deck.questions.slice(0, 5).map((q) => q.text);

const content: JulLandingContent = {
  h1: "Christmas Eve Conversation Cards",
  lead: "Two free decks for Christmas Eve: one for families with children and one for grown-ups celebrating without. Questions, memories and small Christmas games that turn the waiting and the dinner into something you do together. No account, no ads and nothing to pay.",
  decks: [
    {
      deckId: "juleaften-boern",
      heading: "Christmas with Kids",
      text: "38 cards for children from about five: questions kids can answer, memories from the grown-ups' childhood and small Christmas games.",
      play: { href: `/play/${kids.slug}/`, label: "Play Christmas with kids" },
      samplesHeading: "Five cards from Christmas with Kids",
      samples: cards(kids),
    },
    {
      deckId: "juleaften-uden-boern",
      heading: "Christmas without Kids",
      text: "38 cards for couples, friends and grown-up families: traditions, memories, the year that went and what Christmas means.",
      play: { href: `/play/${adults.slug}/`, label: "Play Christmas without kids" },
      samplesHeading: "Five cards from Christmas without Kids",
      samples: cards(adults),
    },
  ],
  sections: [
    {
      heading: "How to use them on Christmas Eve",
      paragraphs: [
        "With children: put the deck in the middle of the table and let the kids draw the cards. Some questions the children answer, some they put to the grown-ups about Christmases long ago, and the small games fill the waiting before and after dinner. There are no questions about presents or Father Christmas, so nobody gives anything away.",
        "Without children: put a card by every plate and start with traditions and anecdotes. Save the year that went and the gratitude for after the main course. The deck is not 18+, so it works at a table with the in-laws too, and saying pass is perfectly fine.",
      ],
    },
    {
      heading: "More Christmas games for the family",
      paragraphs: [
        "If you want more Christmas games than these cards, we have collected party games for Christmas, office parties and New Year's Eve on the Games page. They are alcohol-free and nobody is put on the spot.",
      ],
    },
  ],
  faqHeading: "Questions and answers",
  faq: [
    { q: "Does it cost anything to use the cards?", a: "No. Both decks are free on the website and in the app, with no account and no ads." },
    { q: "Can children join in?", a: "Yes. The deck with kids is written for children from about five, and the grown-ups read aloud. Some cards are small tasks that work right at the table." },
    { q: "Are the adult cards risqué?", a: "No. They are not 18+ and are written so they can be used at a table with the in-laws. A couple of them gently acknowledge that Christmas can be hard too." },
    { q: "Can I use them on Christmas Day?", a: "Yes. The cards work just as well on December 25th, at a Christmas lunch or in the days between Christmas and New Year. On December 26th the New Year deck takes over the front page." },
  ],
  app: {
    text: "Both decks are also in the Goodtalk app for iPhone and Android, where you can play them offline and save your favorites.",
    href: "/app/",
    label: "See the app",
  },
};

export default function ChristmasPage() {
  return <JulLanding c={content} header={<IntlHeader />} footer={<IntlFooter danishHref={julLanguages.da} />} />;
}
