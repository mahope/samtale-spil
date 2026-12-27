import { renderOgImage, OG_SIZE } from "@/lib/ogImage";

export const dynamic = "force-static";
export const alt = "Spørgsmålsgenerator fra Snakkespil";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderOgImage({
    title: "Træk et tilfældigt spørgsmål",
    categoryId: "dybe",
    categoryName: "Dybe",
    question: "Hvad har du ændret mening om det seneste år?",
  });
}
