"use client";

import { AppRow, AppSection } from "@/components/app/AppList";
import { DeckBack } from "@/components/deck/DeckParts";
import { iap } from "@/locale/iap";
import { useWorkPack } from "@/purchases/workPackAccess";

/** The way to the workplace pack from the Spil and Mere tabs. Hidden when the store says it is not for sale. */
export function WorkPackRow() {
  const { active, offered } = useWorkPack();
  if (!active && !offered) return null;
  return (
    <AppSection title="Til arbejdspladsen">
      <AppRow
        href="/arbejdsplads/"
        label={<span className="font-semibold">Arbejdspladspakken</span>}
        detail={active ? "Dine bunker til teammøder" : "Bunker til teammøder. Et årligt abonnement."}
        media={<DeckBack categoryId="arbejde-tryghed" className="h-[52px] w-[38px] rounded-md ring-1 ring-black/10" />}
      />
    </AppSection>
  );
}

/** "Nothing to restore" on the Mere tab, for someone whose only purchase may be the workplace pack */
export function NothingToRestore() {
  const { active } = useWorkPack();
  return <>{active ? "Dit abonnement på Arbejdspladspakken er aktivt. Vi fandt intet køb af Alle bunker." : iap.notices.nothingToRestore}</>;
}

/** The pack's half of the sentence about prices on the Mere tab; hidden together with the row */
export function WorkPackPriceNote() {
  const { active, offered } = useWorkPack();
  return active || offered ? <>, og Arbejdspladspakken er et abonnement</> : null;
}
