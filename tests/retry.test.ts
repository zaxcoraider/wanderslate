import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchRetry } from "../src/lib/retry";

function fakeFetch(answers: (number | "drop")[]) {
  const calls: number[] = [];
  globalThis.fetch = (async () => {
    const a = answers[calls.length] ?? 200;
    calls.push(1);
    if (a === "drop") throw new TypeError("fetch failed");
    return new Response("{}", { status: a });
  }) as typeof fetch;
  return calls;
}

test("retries dropped connections and temporary server errors, then succeeds", async () => {
  const calls = fakeFetch(["drop", 503, 200]);
  const res = await fetchRetry("/x", undefined, { delays: [1, 1] });
  assert.equal(res.status, 200);
  assert.equal(calls.length, 3);
});

test("never retries answers about the request: limits, sign-in, refusals", async () => {
  for (const status of [400, 401, 403, 404, 409, 429]) {
    const calls = fakeFetch([status, 200]);
    assert.equal((await fetchRetry("/x", undefined, { delays: [1] })).status, status);
    assert.equal(calls.length, 1, `status ${status}`);
  }
});

test("gives up after the last try with the last answer or error", async () => {
  let calls = fakeFetch([500, 500, 500, 200]);
  assert.equal((await fetchRetry("/x", undefined, { delays: [1, 1] })).status, 500);
  assert.equal(calls.length, 3);
  calls = fakeFetch(["drop", "drop", "drop"]);
  await assert.rejects(fetchRetry("/x", undefined, { delays: [1, 1] }), TypeError);
  assert.equal(calls.length, 3);
});

test("memo keeps answers, including null and false, and drops the oldest past its size", async () => {
  const { memo } = await import("../src/lib/memo");
  const m = memo<string | null | boolean>(2);
  assert.equal(m.set("a", null), null);
  m.set("b", false);
  assert.equal(m.has("a"), true);
  assert.equal(m.get("b"), false);
  m.set("c", "x");
  assert.equal(m.has("a"), false);
  assert.equal(m.get("c"), "x");
});
