import { afterEach, describe, expect, it, vi } from "vitest";
import * as Sentry from "@sentry/capacitor";
import { createTransport, init as reactInit } from "@sentry/react";
import type { Breadcrumb, ErrorEvent } from "@sentry/react";
import { errorOptions } from "@/lib/fejl";
import { cleanBreadcrumb, cleanEvent, cleanText, cleanUrl } from "@/lib/fejlRens";

const DSN = "https://abc@fejl.example/1";
const MARK = "Mærkefrida";
const PHONE = "+45 12 34 56 78";

/** The real Sentry.init with our options and a transport that keeps the envelopes instead of sending them */
function initWithFakeTransport() {
  const sent: string[] = [];
  Sentry.init(
    {
      ...errorOptions(DSN),
      transport: (options) =>
        createTransport(options, async ({ body }) => {
          sent.push(typeof body === "string" ? body : new TextDecoder().decode(body));
          return { statusCode: 200 };
        }),
    },
    reactInit
  );
  return sent;
}

afterEach(async () => {
  await Sentry.close();
  Sentry.getGlobalScope().clear();
  Sentry.getIsolationScope().clear();
  Sentry.getCurrentScope().clear();
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.doUnmock("@/lib/platform");
  vi.doUnmock("@sentry/capacitor");
});

describe("what is sent", () => {
  it("has the error, app and phone, and no trace of a mark put in every field", async () => {
    const sent = initWithFakeTransport();
    window.history.replaceState({}, "", `/da/spil/?navn=${MARK}#${MARK}`);
    const scope = Sentry.getCurrentScope();
    scope.setUser({ id: MARK, email: `${MARK}@example.com`, username: MARK, ip_address: "203.0.113.7" });
    scope.setTag("spiller", MARK);
    scope.setTag(MARK, "1");
    scope.setExtra("tekst", MARK);
    scope.setFingerprint([MARK]);
    scope.setTransactionName(MARK);
    scope.setContext("spil", { navn: MARK });
    scope.setContext("device", { name: MARK, id: MARK, model: "iPhone15,2", family: "iPhone" });
    scope.setContext("os", { name: "iOS", version: "18.1", hostname: MARK });
    scope.setContext("app", { app_version: "2.3.2", app_build: "1400", device_app_hash: MARK });
    scope.addAttachment({ filename: `${MARK}.txt`, data: MARK });
    scope.addEventProcessor((event) => {
      event.server_name = MARK;
      event.logger = MARK;
      event.modules = { [MARK]: "1" };
      event.request = { url: `https://x.dk/?a=${MARK}`, headers: { Cookie: MARK }, cookies: { a: MARK }, data: MARK, query_string: MARK };
      const [exception] = event.exception!.values!;
      exception.mechanism = { type: "generic", handled: false, data: { a: MARK } };
      exception.stacktrace!.frames!.push({ filename: `app:///_next/a.js?x=${MARK}`, function: "play", vars: { a: MARK }, context_line: MARK, pre_context: [MARK], post_context: [MARK] });
      return event;
    });
    Sentry.addBreadcrumb({ category: "console", message: MARK, data: { arguments: [MARK] } });
    Sentry.addBreadcrumb({ category: "ui.click", message: `button[aria-label="${MARK}"]` });
    Sentry.addBreadcrumb({ category: "navigation", message: MARK, data: { from: `/da/?q=${MARK}`, to: `/da/spil/parforhold/#${MARK}`, [MARK]: MARK } });
    Sentry.addBreadcrumb({ category: "fetch", data: { method: "POST", url: `https://u:${MARK}@x.dk/api/?a=${MARK}`, status_code: 500, body: MARK } });

    const error = new TypeError(
      `Failed "${MARK}" for ${MARK}@example.com, ${PHONE} at 55.676098, 12.568337 see https://x.dk/a?b=${MARK}\nparams: ${MARK},1`,
      { cause: new Error(`Unexpected token in "{"name":"${MARK}"}"`) }
    );
    Object.assign(error, { spiller: MARK });
    Sentry.captureException(error, { extra: { svar: MARK } });
    await Sentry.flush(2000);

    const all = sent.join("\n");
    expect(all).toContain('"type":"TypeError"');
    expect(all).toContain('"model":"iPhone15,2"');
    expect(all).toContain('"app_version":"2.3.2"');
    expect(all).toContain('"version":"18.1"');
    expect(all).toContain('"function":"play"');
    expect(all).toContain("/da/spil/parforhold/");
    for (const leak of [MARK, "203.0.113.7", "example.com", "12 34 56 78", "55.676", "12.568"]) expect(all).not.toContain(leak);
  });

  it("is errors only: no sessions, traces or client reports", async () => {
    const sent = initWithFakeTransport();
    Sentry.captureException(new Error("x"));
    // A dropped event is what a client report counts; it is sent when the page is hidden
    Sentry.getCurrentScope().addEventProcessor(() => null);
    Sentry.captureException(new Error("dropped"));
    await Sentry.flush(2000);
    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    hidden.mockRestore();
    await Sentry.flush(2000);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('"type":"event"');
    expect(errorOptions(DSN)).not.toHaveProperty("tracesSampleRate");
    expect(Sentry.getClient()!.getIntegrationByName("BrowserSession")).toBeUndefined();
    expect(Sentry.getClient()!.getIntegrationByName("Replay")).toBeUndefined();
  });
});

describe("the cleaning", () => {
  it.each([
    ["Cannot read properties of undefined (reading 'text')", "Cannot read properties of undefined (reading 'text')"],
    ["undefined is not an object (evaluating 'a.b')", "undefined is not an object (evaluating 'a.b')"],
    ["Can't find variable: foo", "Can't find variable: foo"],
    ["Can't parse 'Anna'", "Can't parse [skjult]"],
    ['JSON Parse error: Unexpected identifier "Anna"', "JSON Parse error: Unexpected identifier [skjult]"],
    [`Unexpected token 'A', ..."{"name":Anna}"... is not valid JSON`, "Unexpected token [skjult]... is not valid JSON"],
    ["Cannot use 'in' operator to search for 'a' in Anna er sød", "Cannot use [skjult] operator to search for [skjult]"],
    ["Non-Error promise rejection captured with value: Anna", "Non-Error promise rejection captured with value: [skjult]"],
    ["Failed query: select 1\nparams: Anna,42", "Failed query: select 1\nparams: [skjult]"],
    ["Key (email)=(Anna) already exists", "Key (email)=([skjult]) already exists"],
    ["Token eyJhbGciOiJIUzI1NiJ9 rejected", "Token [skjult] rejected"],
    ["at 55.67, 12.56 now", "at [skjult] now"],
    ["id 550e8400-e29b-41d4-a716-446655440000 gone", "id [skjult] gone"],
    ["Minified React error #418; visit https://react.dev/errors/418?args[]=Anna for more", "Minified React error #418; visit https://react.dev/errors/418 for more"],
  ])("%s", (text, clean) => {
    expect(cleanText(text)).toBe(clean);
  });

  // Made up. A short address and a loose code have no https:// in front and no = in them
  it.each([
    ["Cannot open /i#hemmelighed now", "Cannot open /i now"],
    ["Cannot open /i?hemmelighed now", "Cannot open /i now"],
    ["Cannot open svar.snakkespil.dk/#hemmelighed", "Cannot open svar.snakkespil.dk/"],
    ["Failed: i#hemmelighed", "Failed: i"],
    ["Bad code sv_i_kort-_kode", "Bad code [skjult]"],
    ["Bad code #sv_r_abc-DEF_ghi, sorry", "Bad code #[skjult], sorry"],
    ["Bad code sv%5Fi%5FbWFkZS11cA", "Bad code [skjult]"],
    ["Cannot open /i/sv_i_kortkode/svar", "Cannot open /i/[skjult]/svar"],
    // Our own code and React's numbers stay
    ["Cannot read private member #kort from an object", "Cannot read private member #kort from an object"],
    ["this.#kort is not a function", "this.#kort is not a function"],
    ["Loading chunk /_next/static/app.js failed", "Loading chunk /_next/static/app.js failed"],
    ["Bad locale sv_SE", "Bad locale sv_SE"],
  ])("invitation links: %s", (text, clean) => {
    expect(cleanText(text)).toBe(clean);
  });

  it("invitation links: hides the code as a part of a path and in a page change", () => {
    expect(cleanUrl("/i/sv_i_kortkode/#sv_i_kortkode")).toBe("/i/[skjult]/");
    expect(JSON.stringify(cleanBreadcrumb({ category: "navigation", data: { from: "/i#hemmelighed", to: "/i/sv_r_kortkode" } }))).not.toMatch(/hemmelighed|sv_/);
  });

  it("is quick on very long texts and leaves no half address where it cuts", () => {
    const start = performance.now();
    for (const text of ["a".repeat(50_000), "1".repeat(50_000), "a1".repeat(25_000), "/".repeat(50_000), "sv_".repeat(20_000)]) cleanText(text);
    expect(performance.now() - start).toBeLessThan(500);
    expect(cleanText(`"${"x ".repeat(992)}" frida.hansen@example.com`)).toBe("[skjult] ");
  });

  it("keeps page names in addresses and hides codes, logins and queries", () => {
    expect(cleanUrl("/da/spil/36-spoergsmaal/?question=s36-1#x")).toBe("/da/spil/36-spoergsmaal/");
    expect(cleanUrl("https://a:b@x.dk/r/a1b2c3d4e5/550e8400-e29b-41d4-a716-446655440000")).toBe("https://x.dk/r/[skjult]/[skjult]");
  });

  it("sends only the error type when it fails, and never throws", () => {
    const event = { type: undefined, user: { id: MARK }, exception: { values: [{ type: "TypeError", value: MARK }] } } as ErrorEvent;
    Object.defineProperty(event, "contexts", { get: () => { throw new Error("broken"); } });
    expect(cleanEvent(event)).toEqual({ type: undefined, exception: { values: [{ type: "TypeError" }] } });
    expect(cleanEvent(null as unknown as ErrorEvent)).toEqual({ type: undefined, exception: { values: [{ type: "Error" }] } });
    expect(cleanBreadcrumb(null as unknown as Breadcrumb)).toBeNull();
  });
});

describe("when reports start", () => {
  async function initCalls(env: Record<string, string>, native = true) {
    const init = vi.fn();
    vi.resetModules();
    vi.doMock("@/lib/platform", () => ({ isNative: () => native }));
    vi.doMock("@sentry/capacitor", () => ({ init, captureException: vi.fn() }));
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    await (await import("@/lib/fejl")).startErrorReports();
    return init.mock.calls;
  }
  const APP = { APP_BUILD: "1", NODE_ENV: "production" };

  it("only in a production build of the native app", async () => {
    expect(await initCalls(APP)).toHaveLength(1);
    expect(await initCalls(APP, false)).toHaveLength(0);
    expect(await initCalls({ ...APP, APP_BUILD: "" })).toHaveLength(0);
    expect(await initCalls({ ...APP, NODE_ENV: "development" })).toHaveLength(0);
  });

  it("uses NEXT_PUBLIC_FEJL_DSN, and an empty one turns them off", async () => {
    expect((await initCalls({ ...APP, NEXT_PUBLIC_FEJL_DSN: DSN }))[0][0].dsn).toBe(DSN);
    expect(await initCalls({ ...APP, NEXT_PUBLIC_FEJL_DSN: "" })).toHaveLength(0);
  });

  it("passes the session and client report switches on to the native SDK (patches/)", async () => {
    const { FilterNativeOptions } = await import("../../node_modules/@sentry/capacitor/dist/esm/nativeOptions.js");
    expect(FilterNativeOptions(errorOptions(DSN))).toMatchObject({ enableAutoSessionTracking: false, sendClientReports: false, sendDefaultPii: false });
  });
});
