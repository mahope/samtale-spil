import { AppScreen } from "@/components/app/AppScreen";
import { Paywall } from "@/components/app/Paywall";
import { categories } from "@/data/categories";
import { FREE_DECK_IDS, LOCKED_DECK_IDS } from "@/purchases/entitlements";
import { iap } from "@/locale/iap";

export const metadata = { title: iap.name };

const locked = new Set<string>(LOCKED_DECK_IDS);

/** The purchase window of the Snakkespil app: "Alle bunker" (one-time purchase, src/purchases) */
export default function LaasOpSide() {
  return (
    <AppScreen title={iap.name} back={{ href: "/", label: iap.locked.back }}>
      <Paywall
        deckNames={categories.filter((c) => locked.has(c.id)).map((c) => c.name)}
        freeCount={FREE_DECK_IDS.length}
        homeHref="/"
      />
    </AppScreen>
  );
}
