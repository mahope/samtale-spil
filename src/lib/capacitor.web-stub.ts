/**
 * Stands in for @capacitor/core in the websites' build (next.config.ts), where the native bridge never
 * exists. The plugins that shared code imports (haptics, share) only register themselves here; every call
 * to them sits behind isNative(), which is always false on the websites.
 */
export const Capacitor = {
  isNativePlatform: () => false,
  getPlatform: () => "web",
  isPluginAvailable: () => false,
};

export const registerPlugin = () => ({});

export class WebPlugin {}

export const CapacitorException = Error;

export const ExceptionCode = { Unimplemented: "UNIMPLEMENTED", Unavailable: "UNAVAILABLE" };
