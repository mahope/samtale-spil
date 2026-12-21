import Link from "next/link";
import { SHOW_APP_PROMO } from "@/config/stores";
import type { StorePlacement } from "@/config/stores";
import { site } from "@/locale/site";
import { StoreButtons } from "./StoreButtons";

/**
 * A box that sends website visitors to the app, with store buttons. Put it on a page with the
 * `placement` that names the page ("36", "quiz", ...): it is the `placement` property of the
 * click event and the campaign in the store URL. Websites only: the app build shows nothing.
 */
export function AppPromo({ placement, className = "" }: { placement: StorePlacement; className?: string }) {
  const texts = site.promo;
  if (!SHOW_APP_PROMO || !texts) return null;
  return (
    <aside aria-label={texts.title} className={`rounded-2xl bg-flade p-5 ring-1 ring-streg ${className}`}>
      <h2 className="text-lg font-bold">{texts.title}</h2>
      <p className="mt-1 text-[0.95rem] text-blaek-2">{texts.text}</p>
      <div className="mt-4">
        <StoreButtons texts={{ ios: texts.ios, android: texts.android }} placement={placement} />
      </div>
      <Link href="/app/" className="mt-3 inline-flex min-h-8 items-center text-[0.95rem] font-semibold underline">
        {texts.more}
      </Link>
    </aside>
  );
}
