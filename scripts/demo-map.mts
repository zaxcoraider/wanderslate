// Saves the demo diary's route map as a static WebP (public/demo/map.webp), so /demo calls no API.
// The API returns a ~1 MB PNG; `cwebp` re-encodes it as a ~145 KB WebP (the map has no transparency).
// Usage: npx tsx --env-file=.env.local --conditions=react-server scripts/demo-map.mts
import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { demoBook } from "@/lib/demo-book";
import { staticRouteMap } from "@/server/location";

const map = demoBook().pages.find((p) => p.kind === "map");
if (!map || map.kind !== "map") throw new Error("demo has no map page");
const png = "public/demo/map.tmp.png";
writeFileSync(png, Buffer.from(await staticRouteMap(map.points, "page")));
execFileSync("cwebp", ["-quiet", "-q", "78", png, "-o", "public/demo/map.webp"], { stdio: "ignore" });
rmSync(png);
console.log("saved public/demo/map.webp");
