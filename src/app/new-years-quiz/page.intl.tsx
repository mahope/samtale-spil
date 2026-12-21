import type { Metadata } from "next";
import { OG_BASE } from "@/config/site";
import { IntlHeader, IntlFooter } from "@/intl/Chrome";
import { QuizPage } from "@/components/nytaarsquiz/QuizPage";
import { quizLanguages } from "@/locales/alternates";
import { nytaarsquiz } from "@/locale/nytaarsquiz";

const web = nytaarsquiz.web!;

export const metadata: Metadata = {
  title: { absolute: web.metaTitle },
  description: web.metaDescription,
  alternates: { canonical: "/new-years-quiz/", languages: quizLanguages },
  openGraph: { ...OG_BASE, url: "/new-years-quiz/", title: web.metaTitle, description: web.metaDescription },
};

export default function NewYearsQuizPage() {
  return <QuizPage header={<IntlHeader />} footer={<IntlFooter danishHref={quizLanguages.da} />} printHref="/new-years-quiz/print/" />;
}
