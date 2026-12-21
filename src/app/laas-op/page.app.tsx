import { AppScreen } from "@/components/app/AppScreen";
import { Paywall } from "@/components/app/Paywall";
import { categories } from "@/data/categories";
import { iap } from "@/locale/iap";

export const metadata = { title: iap.name };

/** The purchase window of the Snakkespil app: "Alle bunker" (one-time purchase, src/purchases) */
export default function LaasOpSide() {
  return (
    <AppScreen title={iap.name} back={{ href: "/", label: iap.locked.back }}>
      <Paywall
        decks={categories.map(({ id, name }) => ({ id, name }))}
        homeHref="/"
      />
    </AppScreen>
  );
}
