import { renderOgImage, OG_SIZE } from "@/lib/ogImage";

export const dynamic = "force-static";
export const alt = "Samtalespil fra Snakkespil";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderOgImage({
    title: "Vælg et samtalespil",
    categoryId: "familie",
    categoryName: "Familie",
    question: "Hvad er dit bedste minde fra en ferie?",
  });
}
