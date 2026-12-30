"use client";

import { SvarApp } from "@/svar/screens/SvarApp";
import { demoLock } from "@/svar/vault";

// The lock is chosen here and nowhere else in the browser
export default function SvarPage() {
  return <SvarApp lock={demoLock} demo={demoLock.protectsAgainst === "nothing"} />;
}
