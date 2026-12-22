import { renderOgImage, OG_SIZE } from "@/lib/ogImage";

export const dynamic = "force-static";
export const alt = "Spørgsmål til samtaler fra Snakkespil";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderOgImage({
    title: "Spørgsmål, der får snakken i gang",
    categoryId: "venner",
    categoryName: "Venner",
    question: "Hvad er det bedste råd, du nogensinde har fået?",
  });
}
