"use client";

import { useEffect } from "react";
import { track } from "@/utils/track";

/** The print button of the quiz print page. Opening the page is what is counted ("print åbnet") */
export function PrintButton({ label }: { label: string }) {
  useEffect(() => {
    track("Nytårsquiz print åbnet");
  }, []);
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-12 items-center justify-center rounded-full bg-bord px-6 font-bold text-white dark:bg-kridt dark:text-kridt-blaek"
    >
      {label}
    </button>
  );
}
