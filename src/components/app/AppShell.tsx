"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { TabBar, type TabSpec } from "./TabBar";
import { currentPlatform, isPopping, isStill, markPop, normalizePath, recordNavigation, registerTabRoots, slideDirection, type Direction } from "./navState";
import { withoutBase } from "@/lib/appLang";

/** Where the user had scrolled to on each screen, so a tab comes back where it was left */
const scrollPositions = new Map<string, number>();

/**
 * The app around every screen: a tab bar (hidden on the full-screen game table), the slide
 * between screens, and Material ripples on Android. Screens draw their own navigation bar
 * with AppScreen. Generic: each app passes its tabs from its root layout (src/components/app/tabs.ts).
 */
export function AppShell({ tabs, fullscreen, children }: { tabs: TabSpec[]; fullscreen: string[]; children: ReactNode }) {
  const pathname = normalizePath(usePathname() ?? "/");
  const roots = tabs.map((t) => t.href);
  const isGameRoute = fullscreen.some((p) => pathname.startsWith(p));
  // A game route hides the tab bar only while it shows the felt board: its setup screen shares
  // the route with the game, so the shell watches the mounted content instead of the URL, and a
  // setup screen in AppScreen (paper or felt, issue #108) gets the tab bar and its own insets.
  // Game routes start on the felt, so the first paint never flashes a tab bar over the board.
  const [onFelt, setOnFelt] = useState(isGameRoute);
  const [hasPage, setHasPage] = useState(false);
  const isFullscreen = isGameRoute && onFelt;

  const depth = (path: string) => (roots.includes(path) ? 0 : path.split("/").filter(Boolean).length);
  const [nav, setNav] = useState<{ path: string; dir: Direction; tab: string; restore: boolean }>(() => ({
    path: pathname,
    dir: "none",
    tab: tabFor(pathname, tabs, null),
    restore: false,
  }));
  if (nav.path !== pathname) {
    const tab = tabFor(pathname, tabs, nav.tab);
    const dir = slideDirection({
      fromDepth: depth(nav.path),
      toDepth: depth(pathname),
      fromTab: nav.tab,
      toTab: tab,
      popping: isPopping(),
      still: isStill(),
    });
    // Coming back (also after an edge swipe, which has no slide) or to a tab: restore its scroll
    const restore = isPopping() || dir === "tab";
    setNav({ path: pathname, dir, tab, restore });
    // Each screen starts from the felt default until the effect below has looked at its content
    setOnFelt(isGameRoute);
    setHasPage(false);
  }

  const rootsKey = roots.join(" ");
  useEffect(() => registerTabRoots(rootsKey.split(" ")), [rootsKey]);

  useEffect(() => {
    recordNavigation(pathname);
    if (!nav.restore) return;
    const y = scrollPositions.get(pathname);
    if (!y) return;
    // After the router has scrolled the new screen to the top
    const frame = requestAnimationFrame(() => window.scrollTo(0, y));
    return () => cancelAnimationFrame(frame);
  }, [pathname, nav.restore]);

  // Games on the felt get a felt strip under the status bar (app-shell.css, NativeBoot), and a
  // screen that draws its own navigation bar (AppScreen) keeps the shell from padding it twice.
  // The classes are toggled on the element as well, so a content change inside the same route
  // (setup screen -> felt board) is dressed correctly before React has rendered the new state.
  const screenRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = screenRef.current;
    if (!el) return;
    const update = () => {
      // A setup screen in AppScreen is felt-toned too (.app-page.filt), but it is not the board
      const feltNow = !!el.querySelector(":scope > .filt:not(.app-page), :scope > main.filt:not(.app-page)");
      const pageNow = !!el.querySelector(":scope > .app-page");
      el.classList.toggle("app-felt", isGameRoute && feltNow);
      el.classList.toggle("app-page-screen", pageNow);
      setOnFelt(feltNow);
      setHasPage(pageNow);
    };
    update();
    if (!isGameRoute) return;
    const observer = new MutationObserver(update);
    observer.observe(el, { childList: true });
    return () => observer.disconnect();
  }, [pathname, isGameRoute]);

  useEffect(() => {
    // Remember each screen's scroll position as it changes (the router scrolls a new screen to
    // the top only after the URL has changed, so the old screen keeps its value), and spot steps back
    let frame = 0;
    const save = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        scrollPositions.set(normalizePath(withoutBase(window.location.pathname)), window.scrollY);
      });
    };
    const onPop = () => markPop();
    // A Material ripple from the touch point on rows, tiles and tabs (Android only)
    const ripple = (e: PointerEvent) => {
      if (currentPlatform() !== "android") return;
      const host = (e.target as Element | null)?.closest?.("[data-ripple]") as HTMLElement | null;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const dot = document.createElement("span");
      dot.className = "app-ripple";
      dot.style.width = dot.style.height = `${size}px`;
      dot.style.left = `${e.clientX - rect.left - size / 2}px`;
      dot.style.top = `${e.clientY - rect.top - size / 2}px`;
      host.appendChild(dot);
      dot.addEventListener("animationend", () => dot.remove());
    };
    window.addEventListener("scroll", save, { passive: true });
    window.addEventListener("popstate", onPop);
    document.addEventListener("pointerdown", ripple);
    return () => {
      window.removeEventListener("scroll", save);
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("pointerdown", ripple);
    };
  }, []);

  return (
    <>
      <div
        key={pathname}
        ref={screenRef}
        className={`app-screen app-${nav.dir}${isFullscreen ? " app-felt" : " app-has-tabbar"}${hasPage ? " app-page-screen" : ""}`}
      >
        {children}
      </div>
      {!isFullscreen && <TabBar tabs={tabs} active={nav.tab} pathname={pathname} />}
    </>
  );
}

/**
 * The tab a screen belongs to: a tab root is its own tab; other screens stay on the tab the
 * user came from (like a pushed screen on iOS), or fall back to the tab that owns the path.
 */
function tabFor(path: string, tabs: TabSpec[], current: string | null): string {
  const root = tabs.find((t) => t.href === path);
  if (root) return root.href;
  if (current) return current;
  const owner = tabs.find((t) => t.owns?.some((p) => path.startsWith(p)));
  return (owner ?? tabs[0]).href;
}
