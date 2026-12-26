"use client";

/** The app's one workplace pack store and its React hook. Used by the Danish half of the app only. */
import { useEffect, useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";
import { notePurchaseUi } from "@/lib/review";
import { track } from "@/utils/track";
import { WORK_EVENTS } from "./events";
import { createGateway } from "./index";
import { WORK, WORK_PACK_LIVE } from "./products";
import { createWorkPackStore, INITIAL_WORK_STATE, type WorkPackState, type WorkPackStore } from "./workPack";

let store: WorkPackStore | null = null;

/** Null on the website, on the server and while the pack is switched off: then the store is never asked about it */
export function getWorkPackStore(): WorkPackStore | null {
  if (!WORK_PACK_LIVE || process.env.APP_BUILD !== "1" || typeof window === "undefined") return null;
  store ??= createWorkPackStore({
    local: {
      get: (key) => window.localStorage.getItem(key),
      set: (key, value) => window.localStorage.setItem(key, value),
    },
    createGateway: () => createGateway(Capacitor.getPlatform(), WORK),
    onEvent: (event, props) => {
      track(event, props);
      if (event === WORK_EVENTS.bought) notePurchaseUi();
    },
  });
  return store;
}

const noSubscribe = () => () => {};
const serverState = () => INITIAL_WORK_STATE;

/** The pack's state; the first screen that uses it asks the store */
export function useWorkPack(): WorkPackState {
  const s = getWorkPackStore();
  useEffect(() => {
    void s?.start();
  }, [s]);
  return useSyncExternalStore(s ? s.subscribe : noSubscribe, s ? s.getState : serverState, serverState);
}
