import { Suspense } from "react";
import { appScreenMetadata } from "@/config/site";
import { screens } from "@/locale/screens";
import { FeedGame } from "./FeedGame";

export const metadata = appScreenMetadata(screens.play.title);

export default function Page() {
  return (
    <Suspense>
      <FeedGame />
    </Suspense>
  );
}
