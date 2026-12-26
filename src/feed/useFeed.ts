"use client";

import { useSyncExternalStore } from "react";
import { isNative } from "@/lib/platform";
import { localFeedReady, snapshot, subscribe } from "./store";

export function useFeed() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

const ready = () => !isNative() || localFeedReady();
const serverReady = () => false;

export function useFeedReady() {
  const loaded = useSyncExternalStore(subscribe, ready, serverReady);
  return process.env.APP_BUILD !== "1" || loaded;
}

export function isNew(date: string | null | undefined, now = Date.now()) {
  if (!date) return false;
  const age = now - Date.parse(date);
  return age >= 0 && age < 14 * 86400000;
}
