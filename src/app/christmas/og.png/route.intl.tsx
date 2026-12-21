import { renderJulOgImage } from "@/lib/ogImage";

export const dynamic = "force-static";

export function GET() {
  return renderJulOgImage({
    title: "Christmas Eve conversation cards",
    tagline: "Free, with and without kids",
    decks: [
      { categoryId: "juleaften-boern", categoryName: "With kids", question: "What is the best thing about Christmas Eve?" },
      { categoryId: "juleaften-uden-boern", categoryName: "Without kids", question: "What is your best Christmas tradition, and where does it come from?" },
    ],
  });
}
