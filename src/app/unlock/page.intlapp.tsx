import { AppScreen } from "@/components/app/AppScreen";
import { Paywall } from "@/components/app/Paywall";
import { intlDecks } from "@/intl/data";
import { FREE_DECK_IDS, LOCKED_DECK_IDS } from "@/purchases/entitlements";
import { paywallDecks, paywallSamples } from "@/purchases/samples";
import { iap } from "@/locale/iap";

export const metadata = { title: iap.name };

const locked = new Set<string>(LOCKED_DECK_IDS);

/** The purchase window of the app's other languages: "All decks" (one-time purchase, src/purchases) */
export default function UnlockPage() {
  return (
    <AppScreen title={iap.name} back={{ href: "/", label: iap.locked.back }}>
      <Paywall decks={paywallDecks(intlDecks, locked)} samples={paywallSamples(intlDecks, locked)} freeCount={FREE_DECK_IDS.length} homeHref="/" />
    </AppScreen>
  );
}
