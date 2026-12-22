import { Suspense } from "react";
import { appScreenMetadata } from "@/config/site";
import { FeedGame } from "./FeedGame";

export const metadata = appScreenMetadata("Spil");

export default function Page() {
  return (
    <Suspense>
      <FeedGame />
    </Suspense>
  );
}
