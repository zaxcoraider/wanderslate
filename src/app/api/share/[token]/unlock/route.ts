import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { checkPassword, shareLock, unlockCookie, unlockValue } from "@/server/share";
import { visitorKey } from "@/server/visitor";

export const dynamic = "force-dynamic";

const TRIES_PER_DAY = 10;
const bodySchema = z.object({ password: z.string().min(1).max(64) });

// POST /api/share/:token/unlock {password} → remembers a correct password for this link in this browser
// (an httpOnly cookie). At most 10 tries per visitor per link per day, so it can't be guessed.
export async function POST(request: Request, ctx: RouteContext<"/api/share/[token]/unlock">) {
  const { token } = await ctx.params;
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, "bad_request", "Type the password.");
  const lock = await shareLock(token);
  if (!lock) return fail(404, "not_found", "This storybook isn't shared with a password.");

  const key = createHash("sha256").update(`${await visitorKey("share")}:${token}`).digest("hex");
  const { data: tries, error } = await adminDb().rpc("take_share_try", { p_key: key });
  if (error || typeof tries !== "number") return fail(500, "db_error", "We couldn't check the password. Try again.");
  if (tries > TRIES_PER_DAY) return fail(429, "too_many", "Too many tries today. Ask the owner for the password and try again tomorrow.");
  if (!(await checkPassword(body.data.password, lock.passHash))) return fail(403, "wrong_password", "That password isn't right.");

  (await cookies()).set(unlockCookie(token), unlockValue(token, lock.passHash), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return ok({});
}
