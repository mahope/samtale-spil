import { AppScreen } from "@/components/app/AppScreen";
import { Paywall } from "@/components/app/Paywall";
import { intlDecks } from "@/intl/data";
import { iap } from "@/locale/iap";

export const metadata = { title: iap.name };

/** The purchase window of the app's other languages: "All decks" (one-time purchase, src/purchases) */
export default function UnlockPage() {
  return (
    <AppScreen title={iap.name} back={{ href: "/", label: iap.locked.back }}>
      <Paywall decks={intlDecks.map(({ id, name }) => ({ id, name }))} homeHref="/" />
    </AppScreen>
  );
}
