import { AppScreen } from "@/components/app/AppScreen";
import { QuizGame } from "@/components/nytaarsquiz/QuizGame";
import { nytaarsquiz } from "@/locale/nytaarsquiz";

export const metadata = { title: nytaarsquiz.ui.name };

/** The New Year quiz in the Danish app: the same game as on the website, without print and sources */
export default function NytaarsquizScreen() {
  return (
    <AppScreen title={nytaarsquiz.ui.name} back={{ href: "/", label: "Spil" }}>
      <div className="px-4 pb-8">
        <QuizGame />
      </div>
    </AppScreen>
  );
}
