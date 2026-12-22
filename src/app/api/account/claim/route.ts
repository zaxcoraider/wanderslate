import { z } from "zod";
import { isGuestEmail } from "@/lib/account-rules";
import { claimGuest, verifyGuest } from "@/server/account";
import { getServerUser } from "@/server/auth";
import { fail, ok } from "@/server/http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const schema = z.object({ email: z.string().max(200), password: z.string().min(1).max(128) });

// POST /api/account/claim → moves this browser's guest trips to the signed-in email account. Both sides are
// proven: the account by its session, the guest by the details only that browser holds.
export async function POST(request: Request) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Sign in again to carry on.");
  if (isGuestEmail(user.email)) return fail(409, "still_guest", "Sign in with your email first.");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "bad_request", "That request isn't right.");
  try {
    const guest = await verifyGuest(parsed.data.email, parsed.data.password);
    // Already moved (a lost answer sent again) or removed: nothing left to do.
    if (!guest) return ok({ moved: 0, gone: true });
    return ok({ moved: await claimGuest(guest, user.id) });
  } catch (err) {
    console.error("claim failed", err);
    return fail(503, "claim_failed", "You're signed in, but we couldn't move this browser's trips yet. They're safe; open My trips to try again.");
  }
}
