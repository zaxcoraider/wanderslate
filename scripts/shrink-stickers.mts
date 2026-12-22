// One-time: re-save the stickers already in storage as 256-colour PNGs (about a quarter of the size, looks the same).
// Same keys, so every storybook picks them up. Dry run by default; pass --apply to write.
// Usage: AWS_PROFILE=wanderslate npx tsx scripts/shrink-stickers.mts [--apply]
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { PNG } from "pngjs";
import UPNG from "upng-js";

const Bucket = "wanderslate-photos-d037bd";
const s3 = new S3Client({ region: "ap-south-1" });
const apply = process.argv.includes("--apply");
let before = 0, after = 0, changed = 0, token: string | undefined;
do {
  const page = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: "art/", ContinuationToken: token }));
  for (const o of page.Contents ?? []) {
    if (!o.Key?.endsWith(".png")) continue;
    const bytes = await (await s3.send(new GetObjectCommand({ Bucket, Key: o.Key }))).Body!.transformToByteArray();
    const png = PNG.sync.read(Buffer.from(bytes));
    if (bytes[25] === 3) continue; // already a palette PNG (colour type byte in the PNG header)
    const small = new Uint8Array(UPNG.encode([new Uint8Array(png.data).buffer], png.width, png.height, 256));
    before += bytes.length;
    if (small.length > bytes.length * 0.8) { after += bytes.length; continue; }
    after += small.length;
    changed++;
    if (apply) await s3.send(new PutObjectCommand({ Bucket, Key: o.Key, Body: small, ContentType: "image/png", CacheControl: "public, max-age=31536000, immutable" }));
  }
  token = page.NextContinuationToken;
} while (token);
console.log(`${apply ? "Shrank" : "Would shrink"} ${changed} stickers: ${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB`);
