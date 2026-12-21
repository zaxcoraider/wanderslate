import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { loadBook } from "@/server/book";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { checkLimit, recordUsage } from "@/server/limits";
import { cachedLine, POLLY_USD_PER_CHAR, sayLine, voiceConfigured } from "@/server/voice";
import { NARRATOR, narrationLines, planTrailer, TRAILER_LENGTHS } from "@/lib/trailer";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ length: z.union(TRAILER_LENGTHS.map((n) => z.literal(n))) });

// POST /api/diaries/:id/narration {length} → the narrator's lines for the owner's trailer, as MP3s with their start
// times. Signed in → owns the trip → within the voice limit (only when a line hasn't been said before).
export async function POST(request: Request, ctx: RouteContext<"/api/diaries/[id]/narration">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success) return fail(400, "bad_request", "That request isn't right.");
  if (!voiceConfigured()) return fail(503, "voice_off", "Narration isn't switched on yet. The trailer still has music and subtitles.");

  const { data: diary } = await adminDb().from("diaries").select("id").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  if (!diary) return fail(404, "not_found", "We couldn't find that trip.");
  const book = await loadBook(id.data, `/api/diaries/${id.data}/map`, true);
  if (!book) return fail(409, "not_assembled", "Make the storybook first.");

  const captions = Object.fromEntries(book.pages.flatMap((p) => (p.kind === "scene" ? [[p.scene, p.caption]] : [])));
  const lines = narrationLines(planTrailer(book, body.data.length), captions);
  const { voice, lang } = NARRATOR[book.style];
  const cached = await Promise.all(lines.map((l) => cachedLine(l.text, voice)));
  if (cached.some((c) => !c)) {
    const limit = await checkLimit(user.id, "voice");
    if (!limit.ok) return fail(429, limit.reason, limit.message);
  }
  try {
    let chars = 0;
    const clips = await Promise.all(
      lines.map(async (l, i) => {
        let mp3 = cached[i];
        if (!mp3) {
          const said = await sayLine(l.text, voice, lang);
          mp3 = said.mp3;
          chars += said.chars;
        }
        return { start: l.start, text: l.text, audio: Buffer.from(mp3).toString("base64") };
      }),
    );
    if (chars) await recordUsage(user.id, "voice", chars * POLLY_USD_PER_CHAR).catch(() => undefined);
    return ok({ voice, clips });
  } catch (err) {
    console.error("narration failed", err);
    return fail(502, "voice_error", "The narrator didn't answer. The trailer still has music and subtitles.");
  }
}
