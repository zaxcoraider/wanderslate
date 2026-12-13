import { NextResponse } from "next/server";
import { adminDb } from "@/server/db";

export const dynamic = "force-dynamic";

// Used by the keep-warm ping. Touches the database so the backend stays awake too.
export async function GET() {
  const started = Date.now();
  const { error } = await adminDb().from("app_settings").select("key").limit(1);
  return NextResponse.json(
    { ok: !error, db: error ? "unreachable" : "ok", ms: Date.now() - started },
    { status: error ? 503 : 200, headers: { "cache-control": "no-store" } },
  );
}
