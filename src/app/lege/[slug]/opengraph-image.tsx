import { legeSider, legeDeck } from "@/data/lege";
import { renderOgImage, OG_SIZE } from "@/lib/ogImage";

export const dynamic = "force-static";
export const alt = "Lege og kort fra Snakkespil";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return legeSider.map((s) => ({ slug: s.slug }));
}

export default async function OpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const side = legeSider.find((s) => s.slug === slug)!;
  return renderOgImage({
    title: side.h1.split(":")[0],
    categoryId: legeDeck(slug),
    categoryName: "Leg",
    question: side.kort[0].text,
  });
}
