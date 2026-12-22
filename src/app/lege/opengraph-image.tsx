import { renderOgImage, OG_SIZE } from "@/lib/ogImage";

export const dynamic = "force-static";
export const alt = "Lege til festen fra Snakkespil";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderOgImage({
    title: "Lege til jul, nytår og selskaber",
    categoryId: "sjove",
    categoryName: "Lege",
    question: "Hvem ved bordet ville klare sig bedst i et quizshow?",
  });
}
