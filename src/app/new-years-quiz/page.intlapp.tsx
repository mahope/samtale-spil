import { AppScreen } from "@/components/app/AppScreen";
import { QuizGame } from "@/components/nytaarsquiz/QuizGame";
import { nytaarsquiz } from "@/locale/nytaarsquiz";
import { screens } from "@/locale/screens";

export const metadata = { title: nytaarsquiz.ui.name };

/** The New Year quiz in every app language except Danish: the same game as on the website, without print and sources */
export default function NewYearsQuizScreen() {
  return (
    <AppScreen title={nytaarsquiz.ui.name} back={{ href: "/", label: screens.play.title }}>
      <div className="px-4 pb-8">
        <QuizGame />
      </div>
    </AppScreen>
  );
}
