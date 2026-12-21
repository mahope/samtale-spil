import { AppScreen } from "@/components/app/AppScreen";
import { AppRow, AppSection } from "@/components/app/AppList";
import { AppShelves } from "@/components/app/AppShelves";
import { DeckBack } from "@/components/deck/DeckParts";
import { intlDeckById, intlDecks, intlGroups } from "@/intl/data";
import { PickForUs } from "@/intl/app/PickForUs";
import { NytaarSpotlight } from "@/components/NytaarSpotlight";
import { nytaarsquiz } from "@/locale/nytaarsquiz";
import { JulSpotlightIntl } from "@/intl/JulSpotlightIntl";
import { danishDateKey } from "@/lib/dagDato";
import { ui } from "@/locale/ui";
import { screens } from "@/locale/screens";

const partner = intlDeckById.get("kend-din-partner")!;

const t = screens.play;
const modes = [
  { href: "/play/guess/", deck: partner.id, title: t.guessTitle, text: t.guessText },
  { href: "/play/year-in-review/", deck: "aaret", title: t.yearTitle, text: t.yearText },
  { href: "/new-years-quiz/", deck: "nytaar", title: nytaarsquiz.ui.name, text: nytaarsquiz.ui.rowText },
  { href: "/games/", deck: "venner", title: t.gamesTitle, text: t.gamesText },
];

/** The Play tab: every deck on shelves by audience, and the other ways to play */
export default function PlayTab() {
  return (
    <AppScreen title={t.title} route="forside">
      <JulSpotlightIntl variant="app" />
      <NytaarSpotlight
          buildKey={danishDateKey(new Date())}
          href={`/play/${intlDeckById.get("nytaar")!.slug}/`}
          title={screens.newYear.title}
          text={screens.newYear.text}
          play={screens.newYear.play}
          variant="app"
        />
      <NytaarSpotlight
          buildKey={danishDateKey(new Date())}
          href="/new-years-quiz/"
          title={nytaarsquiz.ui.name}
          text={nytaarsquiz.ui.rowText}
          play={nytaarsquiz.ui.start}
          variant="app"
        />
      <PickForUs decks={intlDecks.map((d) => ({ id: d.id, slug: d.slug }))} />
      <div className="mt-6">
        <AppShelves
          unlockHref="/unlock/"
          shelves={intlGroups().map((g) => ({
            id: g.id,
            title: ui.groups[g.id],
            decks: g.decks.map((d) => ({ id: d.id, name: d.name, count: d.questions.length, href: `/play/${d.slug}/` })),
          }))}
        />
      </div>
      <div className="mt-4">
        <AppSection title={t.otherWays}>
          {modes.map((m) => (
            <AppRow
              key={m.href}
              href={m.href}
              label={<span className="font-semibold">{m.title}</span>}
              detail={m.text}
              media={<DeckBack categoryId={m.deck} className="h-[52px] w-[38px] rounded-md ring-1 ring-black/10" />}
            />
          ))}
        </AppSection>
      </div>
    </AppScreen>
  );
}
