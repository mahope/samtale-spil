"use client";

/**
 * Small native helpers that are safe to import everywhere: on the web they fall
 * back to browser APIs or do nothing. Reminder scheduling lives in ./native.ts,
 * which pulls in the question data and is loaded on demand.
 */
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Share } from "@capacitor/share";
import { ui } from "@/locale/ui";

export const isNative = () => Capacitor.isNativePlatform();

/** "ios" or "android" inside the app; "web" in a browser, also with the ?platform= preview */
export function nativePlatform(): "ios" | "android" | "web" {
  if (!isNative()) return "web";
  const p = Capacitor.getPlatform();
  return p === "ios" || p === "android" ? p : "web";
}

/**
 * Opens a page outside the app (a store page). Capacitor hands a top-level navigation to another
 * host to the system: UIApplication.open on iOS, an ACTION_VIEW intent on Android, so the App
 * Store or the Play Store app opens.
 */
export function openExternal(url: string) {
  window.location.href = url;
}

export async function tap(strength: "let" | "fast" = "let") {
  if (!isNative()) return;
  try {
    await Haptics.impact({ style: strength === "let" ? ImpactStyle.Light : ImpactStyle.Medium });
  } catch {
    // haptics are a nicety
  }
}

/** Native share sheet in the app, Web Share or clipboard on the web. */
export async function shareText(text: string, url?: string): Promise<"delt" | "kopieret" | "afbrudt"> {
  try {
    if (isNative()) {
      await Share.share({ text, url, dialogTitle: ui.share.dialogTitle });
      return "delt";
    }
    if (navigator.share) {
      await navigator.share({ text, url });
      return "delt";
    }
    await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
    return "kopieret";
  } catch {
    return "afbrudt";
  }
}

/** "2.1.0 (57)" from the installed app, or null on the web */
export async function appVersion(): Promise<string | null> {
  if (!isNative()) return null;
  try {
    const { App } = await import("@capacitor/app");
    const info = await App.getInfo();
    return `${info.version} (${info.build})`;
  } catch {
    return null;
  }
}
