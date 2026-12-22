import { renderOgImage, OG_SIZE } from "@/lib/ogImage";

export const dynamic = "force-static";
export const alt = "Samtalekort til print fra Snakkespil";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderOgImage({
    title: "Gratis samtalekort til print",
    categoryId: "boern",
    categoryName: "Børn",
    question: "Hvis du kunne have en superkraft, hvilken skulle det være?",
  });
}
