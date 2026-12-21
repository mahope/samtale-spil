"use client";

import { useSyncExternalStore } from "react";
import { snapshot, subscribe } from "./store";

export function useFeed() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function isNew(date: string | null | undefined, now = Date.now()) {
  if (!date) return false;
  const age = now - Date.parse(date);
  return age >= 0 && age < 14 * 86400000;
}
