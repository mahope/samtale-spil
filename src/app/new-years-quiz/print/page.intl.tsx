import type { Metadata } from "next";
import { OG_BASE } from "@/config/site";
import { IntlHeader, IntlFooter } from "@/intl/Chrome";
import { QuizPrint } from "@/components/nytaarsquiz/QuizPrint";
import { quizPrintLanguages } from "@/locales/alternates";
import { nytaarsquiz } from "@/locale/nytaarsquiz";

const p = nytaarsquiz.web!.print;

export const metadata: Metadata = {
  title: { absolute: p.metaTitle },
  description: p.metaDescription,
  alternates: { canonical: "/new-years-quiz/print/", languages: quizPrintLanguages },
  openGraph: { ...OG_BASE, url: "/new-years-quiz/print/", title: p.metaTitle, description: p.metaDescription },
};

export default function NewYearsQuizPrintPage() {
  return <QuizPrint header={<IntlHeader />} footer={<IntlFooter danishHref={quizPrintLanguages.da} />} backHref="/new-years-quiz/" />;
}
