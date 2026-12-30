/**
 * The door to a test version on the net: one shared password in front of everything, the files included.
 * Basic authentication, because the browser asks by itself and the link's part after # survives it.
 */
export type Gate = (request: Request) => Promise<Response | null>;

const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));

export function createGate(password: string): Gate {
  if (password.length < 16) throw new Error("The password for the test version needs at least 16 characters");
  const right = digest(password);
  return async (request) => {
    const [scheme, code = ""] = (request.headers.get("authorization") ?? "").split(" ");
    let given = "";
    if (/^basic$/i.test(scheme)) {
      try {
        // Any user name will do
        given = new TextDecoder().decode(Uint8Array.from(atob(code), (c) => c.charCodeAt(0))).replace(/^[^:]*:/, "");
      } catch {
        // not base64: the same as a wrong password
      }
    }
    const [a, b] = [await digest(given), await right];
    // Compares all of it, so the time taken tells nothing
    if (a.reduce((sum, byte, i) => sum | (byte ^ b[i]), 0) === 0) return null;
    return new Response("Prøven er lukket.", {
      status: 401,
      headers: { "www-authenticate": 'Basic realm="Snakkespil", charset="UTF-8"', "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", "referrer-policy": "no-referrer" },
    });
  };
}
