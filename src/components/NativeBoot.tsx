"use client";

import { publish } from "@/feed/store";
import { startPurchases } from "@/purchases/access";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { startErrorReports } from "@/lib/fejl";
import { isNative } from "@/lib/platform";
import { noteAppDay } from "@/lib/review";
import { androidBack, registeredTabRoots } from "@/components/app/navState";
import { deepLinkTarget, existingTarget, notificationTarget, withoutBase } from "@/lib/appLang";

/** Every app's root layout marks <html data-shell="app"> and draws the app shell (src/components/app) */
const hasAppShell = () => document.documentElement.dataset.shell === "app";

/**
 * Back closes an open search, dialog or menu before it leaves the screen. They all close on
 * Escape (useFocusTrap, GameHeader) and mark the key as handled. The key goes to document only
 * (no bubbling to window), so the games' Escape-goes-back shortcut does not also fire.
 */
const closeOverlay = () => {
  const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: false, cancelable: true });
  document.dispatchEvent(esc);
  return esc.defaultPrevented;
};

/**
 * App-only start-up. On the web this renders nothing and does nothing.
 * Shared by every site; Danish-only reminders live in NativeReminders.
 */
export function NativeBoot() {
  const router = useRouter();

  useEffect(() => {
    if (!isNative()) return;
    startErrorReports();
    startPurchases();
    noteAppDay();
    if (process.env.APP_BUILD === "1") {
      void import("@/feed/start").then(m => m.startFeed(document.documentElement.lang)).catch(() => publish([]));
    }
    const html = document.documentElement;
    html.classList.add("native");
    // The root layout sets this before the first paint; this covers a bridge that loaded late
    if (hasAppShell()) html.dataset.platform = Capacitor.getPlatform();
    const cleanups: (() => void)[] = [];

    (async () => {
      const [{ StatusBar, Style }, { SplashScreen }, { App }, { LocalNotifications }] = await Promise.all([
        import("@capacitor/status-bar"),
        import("@capacitor/splash-screen"),
        import("@capacitor/app"),
        import("@capacitor/local-notifications"),
      ]);

      if (hasAppShell()) {
        // The screens draw under the status bar and pad themselves (app-shell.css), so the
        // navigation bar's colour runs to the top edge like in a native app
        StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
        // Light text on the felt (AppShell marks those screens, the 18+ age gate is one) and in
        // dark mode, dark text on paper
        let current: string | null = null;
        const syncStyle = () => {
          const felt = !!document.querySelector(".app-felt");
          const style = felt || html.classList.contains("dark") ? Style.Dark : Style.Light;
          if (style === current) return;
          current = style;
          StatusBar.setStyle({ style }).catch(() => {});
        };
        syncStyle();
        const observer = new MutationObserver(syncStyle);
        observer.observe(html, { attributes: true, attributeFilter: ["class"] });
        // Catches every route change and the shell marking a felt screen
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
        cleanups.push(() => observer.disconnect());
      } else {
        StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
        StatusBar.setBackgroundColor({ color: "#1d4a38" }).catch(() => {});
        // Style.Dark = light text, for the dark green strip
        StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
      }
      SplashScreen.hide().catch(() => {});

      // The app's web server answers unknown paths with the front page. If that
      // happened (a reload deep in the app), let the client router render the real page.
      // (In the Snakkespil app out/index.html answers and reopens the screen, see src/lib/appLang.ts.)
      const here = withoutBase(window.location.pathname);
      if (here !== "/" && document.querySelector("[data-route='forside']")) {
        router.replace(here + window.location.search);
      }

      const back = await App.addListener("backButton", ({ canGoBack }) => {
        if (closeOverlay()) return;
        // The router's path: the app's /da or /en does not count
        const path = withoutBase(window.location.pathname);
        if (path === "/") return App.exitApp();
        if (!hasAppShell()) {
          // Go back, or leave the app from the front page
          if (canGoBack) window.history.back();
          else App.exitApp();
          return;
        }
        // App shell: from another tab go to the first tab; from a pushed screen or a game go back
        const action = androidBack(path, canGoBack, registeredTabRoots());
        if (action === "exit") App.exitApp();
        else if (action === "home") router.replace("/");
        else window.history.back();
      });
      cleanups.push(() => back.remove());

      // A website link (snakkespil.dk/spil/..., goodtalkcards.com/play/...) opened in the installed app
      const link = await App.addListener("appUrlOpen", async ({ url }) => {
        const linked = deepLinkTarget(url);
        if (!linked) return;
        const target = await existingTarget(linked);
        if ("push" in target) router.push(target.push);
        else window.location.assign(target.load);
      });
      cleanups.push(() => link.remove());

      // Tapping "Dagens spørgsmål" opens that card, also when it was scheduled in the app's other language
      const tap = await LocalNotifications.addListener("localNotificationActionPerformed", (action) => {
        const url = action.notification.extra?.url;
        const target = typeof url === "string" ? notificationTarget(url) : null;
        if (!target) return;
        if ("push" in target) router.push(target.push);
        else window.location.assign(target.load);
      });
      cleanups.push(() => tap.remove());
    })();

    return () => cleanups.forEach((fn) => fn());
  }, [router]);

  return null;
}
