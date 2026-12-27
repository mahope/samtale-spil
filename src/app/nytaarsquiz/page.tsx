import type { Metadata } from "next";
import { OG_BASE } from "@/config/site";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { QuizPage } from "@/components/nytaarsquiz/QuizPage";
import { quizLanguages } from "@/locales/alternates";
import { nytaarsquiz } from "@/locale/nytaarsquiz";

const web = nytaarsquiz.web!;

// Content for search, unlike the play screens: indexable, with its own canonical and the English twin
export const metadata: Metadata = {
  title: web.metaTitle,
  description: web.metaDescription,
  alternates: { canonical: "/nytaarsquiz/", languages: quizLanguages },
  openGraph: { ...OG_BASE, url: "/nytaarsquiz/", title: web.metaTitle, description: web.metaDescription },
};

export default function NytaarsquizPage() {
  return <QuizPage header={<SiteHeader />} footer={<SiteFooter />} printHref="/nytaarsquiz/print/" />;
}
