import { renderJulOgImage, OG_SIZE } from "@/lib/ogImage";

export const dynamic = "force-static";
export const alt = "Samtalekort til juleaften fra Snakkespil";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderJulOgImage({
    title: "Samtalekort til juleaften",
    tagline: "Gratis, med og uden børn",
    decks: [
      { categoryId: "juleaften-boern", categoryName: "Med børn", question: "Hvad er det bedste ved juleaften?" },
      { categoryId: "juleaften-uden-boern", categoryName: "Uden børn", question: "Hvad er din bedste juletradition, og hvor kommer den fra?" },
    ],
  });
}
