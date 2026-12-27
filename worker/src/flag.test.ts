import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "./index";
import cards from "./cards.json";
import { localeDecks } from "../../src/locales/sv/decks";

const deck = Object.values(localeDecks)[0];
const [id, text] = Object.entries(deck.cards)[0];
const env = () => ({
  TURNSTILE_SECRET: "test", RESEND_API_KEY: "test", UMAMI_API_KEY: "test",
  MAIL_TO: "test@example.com", MAIL_FROM: "test@example.com",
  FLAG_LIMIT: { limit: vi.fn().mockResolvedValue({ success: true }) },
});
const request = (body: unknown = {}, query = "?sprog=sv", host = "goodtalkcards.com") =>
  new Request(`https://${host}/api/flag${query}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, aarsag: "stavefejl", token: "test", ...body as object }),
  });
const run = (req: Request, bindings = env()) => worker.fetch(req, bindings, {} as ExecutionContext);
afterEach(() => vi.unstubAllGlobals());

describe("card report language", () => {
  it("exports the actual Swedish card and deck and includes them in the mail", async () => {
    expect(cards[id].l.sv).toEqual({ t: text, c: deck.name });
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ success: true, hostname: "localhost" }))
      .mockResolvedValueOnce(Response.json({ id: "mail" }));
    vi.stubGlobal("fetch", fetch);
    expect((await run(request({ sprog: "sv" }))).status).toBe(200);
    const mail = JSON.parse(fetch.mock.calls[1][1].body);
    expect(mail.subject).toContain("Pratspel");
    expect(mail.html).toContain(text);
    expect(mail.html).toContain(deck.name);
  });

  it("localizes rate limiting before reading the body", async () => {
    const bindings = env();
    bindings.FLAG_LIMIT.limit.mockResolvedValue({ success: false });
    const response = await run(request(), bindings);
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ fejl: "För många rapporter just nu. Försök igen om en stund." });
  });

  it("localizes oversized and malformed requests", async () => {
    for (const [body, status, fejl] of [
      ["x".repeat(4001), 413, "Meddelandet är för långt."],
      ["{", 400, "Ogiltig förfrågan."],
      ["null", 400, "Ogiltig förfrågan."],
      ["[]", 400, "Ogiltig förfrågan."],
    ] as const) {
      const response = await run(new Request("https://goodtalkcards.com/api/flag?sprog=sv", { method: "POST", body }));
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ fejl });
    }
  });

  it("localizes an oversized Content-Length before reading the body", async () => {
    const req = request();
    req.headers.set("Content-Length", "4001");
    const response = await run(req);
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ fejl: "Meddelandet är för långt." });
  });

  it.each([
    [{ id: "Not a card" }, 400, "Okänt kort eller orsak."],
    [{ aarsag: "unknown" }, 400, "Okänt kort eller orsak."],
    [{ kommentar: "x".repeat(301) }, 400, "Kommentaren får vara högst 300 tecken."],
    [{ kommentar: "https://example.com" }, 400, "Kommentaren får inte innehålla länkar."],
    [{ token: "" }, 403, "Vi kunde inte bekräfta att du är en människa. Försök igen."],
  ])("localizes validation errors for %j", async (body, status, fejl) => {
    const response = await run(request(body));
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ fejl });
  });

  it("localizes a rejected mail delivery", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(Response.json({ success: true, hostname: "localhost" }))
      .mockResolvedValueOnce(new Response(null, { status: 503 })));
    const response = await run(request());
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ fejl: "Rapporten kunde inte skickas. Försök igen senare." });
  });

  it("localizes unexpected upstream errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const response = await run(request());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ fejl: "Något gick fel. Försök igen senare." });
  });

  it("still accepts the body locale from older apps", async () => {
    const response = await run(request({ sprog: "sv", token: "" }, ""));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ fejl: "Vi kunde inte bekräfta att du är en människa. Försök igen." });
  });

  it.each(["", "?sprog=xx", "?sprog=constructor"])("keeps English fallback for %s", async (query) => {
    const response = await run(request({ token: "" }, query));
    expect(await response.json()).toEqual({ fejl: "We couldn't confirm that you're human. Please try again." });
  });

  it("keeps the Danish website in Danish", async () => {
    const response = await run(request({ token: "" }, "?sprog=sv", "snakkespil.dk"));
    expect(await response.json()).toEqual({ fejl: "Vi kunne ikke bekræfte, at du er et menneske. Prøv igen." });
  });
});

describe("a card the Worker does not know yet", () => {
  /** Sends the report past the human check and returns the mail, or null if none was sent */
  async function report(body: object, query = "", host = "snakkespil.dk") {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ success: true, hostname: "snakkespil.dk" }))
      .mockResolvedValueOnce(Response.json({ id: "mail" }));
    vi.stubGlobal("fetch", fetch);
    const response = await run(request(body, query, host));
    const mail = fetch.mock.calls[1] ? JSON.parse(fetch.mock.calls[1][1].body) as { subject: string; html: string } : null;
    return { status: response.status, mail, calls: fetch.mock.calls.length };
  }
  const NOTE = "Kortet findes ikke i tjenestens kortliste";

  it("is mailed with its id and a note, so a report is not lost when the site is newer", async () => {
    const { status, mail } = await report({ id: "ny-bunke-12", kommentar: "Mangler et ord" });
    expect(status).toBe(200);
    expect(mail!.subject).toBe("Snakkespil: stavefejl eller sprog (ny-bunke-12)");
    expect(mail!.html).toContain(NOTE);
    expect(mail!.html).toContain("ny-bunke-12");
    expect(mail!.html).toContain("Mangler et ord");
    expect(mail!.html).not.toContain("undefined");
  });

  it("is mailed from Goodtalk and an app language too, with the right brand", async () => {
    const en = await report({ id: "ny-bunke-12" }, "", "goodtalkcards.com");
    expect(en.mail!.subject).toContain("Goodtalk");
    expect(en.mail!.html).toContain(NOTE);
    const sv = await report({ id: "ny-bunke-12" }, "?sprog=sv", "goodtalkcards.com");
    expect(sv.mail!.subject).toContain("Pratspel");
    expect(sv.mail!.html).toContain(NOTE);
    expect(en.mail!.html + sv.mail!.html).not.toContain("undefined");
  });

  it("keeps the Danish text when only the reported language is missing", async () => {
    const [danishOnly, card] = Object.entries(cards as Record<string, { t: string; e?: string; l?: Record<string, unknown> }>)
      .find(([, c]) => !c.e && !c.l && /^[^&<>"']+$/.test(c.t))!;
    for (const query of ["", "?sprog=sv"]) {
      const { status, mail } = await report({ id: danishOnly }, query, "goodtalkcards.com");
      expect(status).toBe(200);
      expect(mail!.html).toContain(card.t);
      expect(mail!.html).toContain("Teksten på det rapporterede sprog findes ikke i tjenestens kortliste");
      expect(mail!.html).not.toContain("undefined");
    }
  });

  it("leaves the mail for a known card without the note", async () => {
    const { mail } = await report({});
    expect(mail!.html).not.toContain("tjenestens kortliste");
  });

  it.each([
    ["empty", ""],
    ["a space", "ny bunke-1"],
    ["capitals", "Ny-1"],
    ["a line break at the end", "ny-1\n"],
    ["a header after a line break", "ny-1\r\nBcc: a@example.com"],
    ["a Unicode line break", "ny-1\u2028x"],
    ["markup", "<b>ny</b>"],
    ["a quote", 'ny"1'],
    ["an address", "example.com"],
    ["a path", "../ny-1"],
    ["Danish letters", "nyt\u00e5r-1"],
    ["a dash at the end", "ny-"],
    ["two dashes", "ny--1"],
    ["41 characters", "a".repeat(41)],
    ["a player's own card", "custom-1766800000000-abc123"],
    ["a number", 12],
    ["a list", ["ny-1"]],
  ])("is refused when the id is %s", async (_name, bad) => {
    const { status, calls } = await report({ id: bad });
    expect(status).toBe(400);
    expect(calls).toBe(0);
  });

  it("accepts 40 characters, and names of built-in properties are only text", async () => {
    expect((await report({ id: "a".repeat(40) })).status).toBe(200);
    const { status, mail } = await report({ id: "constructor" });
    expect(status).toBe(200);
    expect(mail!.html).toContain(NOTE);
  });

  it("still needs a known reason, a comment without links and the human check", async () => {
    expect((await report({ id: "ny-1", aarsag: "ukendt" })).status).toBe(400);
    expect((await report({ id: "ny-1", kommentar: "se www.example.com" })).status).toBe(400);
    expect(await report({ id: "ny-1", token: "" })).toMatchObject({ status: 403, mail: null, calls: 0 });
  });

  it("fits every card in the list, so the format never refuses a real one", () => {
    for (const known of Object.keys(cards)) expect(known).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(Math.max(...Object.keys(cards).map((k) => k.length))).toBeLessThanOrEqual(40);
  });
});
