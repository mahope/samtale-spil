import type { Metadata } from "next";
import { OG_BASE } from "@/config/site";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { QuizPrint } from "@/components/nytaarsquiz/QuizPrint";
import { quizPrintLanguages } from "@/locales/alternates";
import { nytaarsquiz } from "@/locale/nytaarsquiz";

const p = nytaarsquiz.web!.print;

export const metadata: Metadata = {
  title: p.metaTitle,
  description: p.metaDescription,
  alternates: { canonical: "/nytaarsquiz/print/", languages: quizPrintLanguages },
  openGraph: { ...OG_BASE, url: "/nytaarsquiz/print/", title: p.metaTitle, description: p.metaDescription },
};

export default function NytaarsquizPrintPage() {
  return <QuizPrint header={<SiteHeader />} footer={<SiteFooter />} backHref="/nytaarsquiz/" />;
}
