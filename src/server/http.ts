import "server-only";

import { NextResponse } from "next/server";

/** One shape for every API error: a code for code, a sentence for people. */
export function fail(status: number, code: string, message: string) {
  return NextResponse.json({ ok: false, code, message }, { status, headers: { "cache-control": "no-store" } });
}

export function ok<T extends object>(body: T) {
  return NextResponse.json({ ok: true, ...body }, { headers: { "cache-control": "no-store" } });
}
