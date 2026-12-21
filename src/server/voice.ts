import "server-only";

import { createHash } from "node:crypto";
import { PollyClient, SynthesizeSpeechCommand } from "@aws-sdk/client-polly";
import { readObject, putObject, storageConfigured } from "./storage";

// Trailer narration with Amazon Polly (neural voices). The deployed app reaches Polly with its own key that can
// do nothing but synthesise speech (POLLY_ACCESS_KEY_ID / POLLY_SECRET_ACCESS_KEY, stored as Amplify secrets);
// on a developer's machine the local AWS profile is used. Every line is kept in S3 (voice/), so a line is paid once.

const REGION = process.env.POLLY_REGION ?? "ap-south-1";
/** Neural voices: $16 per million characters. */
export const POLLY_USD_PER_CHAR = 16 / 1_000_000;

export function voiceConfigured() {
  return Boolean(process.env.POLLY_ACCESS_KEY_ID && process.env.POLLY_SECRET_ACCESS_KEY) || process.env.NODE_ENV !== "production";
}

let polly: PollyClient | undefined;
function client() {
  polly ??= new PollyClient({
    region: REGION,
    ...(process.env.POLLY_ACCESS_KEY_ID && process.env.POLLY_SECRET_ACCESS_KEY
      ? { credentials: { accessKeyId: process.env.POLLY_ACCESS_KEY_ID, secretAccessKey: process.env.POLLY_SECRET_ACCESS_KEY } }
      : {}),
  });
  return polly;
}

const keyFor = (text: string, voice: string) => `voice/${createHash("sha256").update(JSON.stringify(["v1", voice, text])).digest("hex").slice(0, 32)}.mp3`;

/** A cached line, or null if it has never been said. */
export async function cachedLine(text: string, voice: string): Promise<Uint8Array | null> {
  if (!storageConfigured()) return null;
  try {
    return await readObject(keyFor(text, voice));
  } catch {
    return null;
  }
}

/** Says a line (MP3, 48 kbps) and keeps it. Returns the audio and the characters billed. */
export async function sayLine(text: string, voice: string, lang: string): Promise<{ mp3: Uint8Array; chars: number }> {
  const res = await client().send(
    new SynthesizeSpeechCommand({ Engine: "neural", VoiceId: voice as never, LanguageCode: lang as never, OutputFormat: "mp3", SampleRate: "24000", Text: text }),
  );
  const mp3 = await res.AudioStream!.transformToByteArray();
  if (storageConfigured()) await putObject(keyFor(text, voice), mp3, "audio/mpeg").catch(() => undefined);
  return { mp3, chars: res.RequestCharacters ?? text.length };
}
