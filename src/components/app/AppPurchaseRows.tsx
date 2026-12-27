"use client";

import type { ReactNode } from "react";
import { AppRow, AppSection } from "@/components/app/AppList";
import { IconLaas } from "@/components/app/icons";
import { iap } from "@/locale/iap";
import { canOffer } from "@/purchases/entitlements";
import { getPurchaseStore, usePurchaseState } from "@/purchases/access";

/**
 * "Lås alle bunker op" and "Gendan køb" on the More tab. Nothing at all on builds that do not sell
 * (websites, no store key); "Lås op" is hidden for someone who owns the purchase or is grandfathered.
 * `nothingToRestore` replaces that message where the app sells more than this purchase (Danish only).
 * Restore is always there while the app sells, so a fresh phone can fetch the purchase back.
 */
export function AppPurchaseRows({ unlockHref, nothingToRestore = iap.notices.nothingToRestore }: { unlockHref: string; nothingToRestore?: ReactNode }) {
  const state = usePurchaseState();
  if (!state.selling) return null;
  const store = getPurchaseStore();
  const notice =
    state.notice === "restored"
      ? iap.notices.restored
      : state.notice === "nothing-to-restore"
        ? nothingToRestore
        : state.notice === "restore-failed"
          ? iap.notices.restoreFailed
          : null;
  return (
    <AppSection
      title={iap.more.section}
      footer={
        <span role="status" aria-live="polite">
          {notice}
        </span>
      }
    >
      {canOffer(state) && (
        <AppRow href={unlockHref} label={iap.more.unlock} detail={iap.more.unlockDetail} icon={<IconLaas className="h-[19px] w-[19px]" />} tone="#1d4a38" />
      )}
      <AppRow
        label={iap.more.restore}
        detail={state.busy === "restoring" ? iap.working : iap.more.restoreDetail}
        onClick={() => {
          if (state.busy === "none") void store?.restore();
        }}
      />
    </AppSection>
  );
}
