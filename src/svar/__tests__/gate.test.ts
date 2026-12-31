// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createGate } from "@/svar/server/gate";

const PASSWORD = "test-lygte-og-rund-kande";
const gate = createGate(PASSWORD);
const ask = (authorization?: string) => gate(new Request("https://svar.example.test/", { headers: authorization ? { authorization } : {} }));
const basic = (text: string) => `Basic ${Buffer.from(text).toString("base64")}`;

describe("the door to the test version", () => {
  it("lets nobody in without the password", async () => {
    for (const header of [undefined, "Basic", "Basic %%%", basic(""), basic("mads:"), basic(`mads:${PASSWORD}x`), basic(PASSWORD.slice(1)), `Bearer ${PASSWORD}`]) {
      const response = await ask(header);
      expect(response?.status, header).toBe(401);
      expect(response?.headers.get("www-authenticate")).toMatch(/^Basic /);
      expect(response?.headers.get("x-robots-tag")).toBe("noindex");
    }
  });

  it("lets the password in, with any name", async () => {
    expect(await ask(basic(`mads:${PASSWORD}`))).toBeNull();
    expect(await ask(basic(`:${PASSWORD}`))).toBeNull();
  });

  it("refuses to start with a short password", () => {
    expect(() => createGate("kort")).toThrow();
    expect(() => createGate("")).toThrow();
  });
});
