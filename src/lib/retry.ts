/**
 * fetch that tries again when retrying is safe: a dropped connection or a temporary server error (408, 500, 502,
 * 503, 504). Never for answers about the request itself (400s, sign-in, daily limits) and never while the phone
 * knows it is offline (the offline queue handles that). Only use it for requests that do the same thing twice:
 * reads, saves of a whole value, and steps the server makes safe to repeat.
 */
const TEMPORARY = new Set([408, 500, 502, 503, 504]);

export async function fetchRetry(input: string, init?: RequestInit, { tries = 3, delays = [700, 2000] } = {}): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const last = attempt >= tries || (typeof navigator !== "undefined" && navigator.onLine === false);
    try {
      const res = await fetch(input, init);
      if (last || !TEMPORARY.has(res.status)) return res;
    } catch (err) {
      if (last || (err instanceof DOMException && err.name === "AbortError")) throw err;
    }
    await new Promise((r) => setTimeout(r, delays[attempt - 1] ?? delays.at(-1) ?? 1000));
  }
}

/** POST JSON with fetchRetry and read the JSON answer (null if there is none). */
export async function postJsonRetry(url: string, body: unknown): Promise<{ status: number; json: Record<string, unknown> | null }> {
  const res = await fetchRetry(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status, json: await res.json().catch(() => null) };
}
