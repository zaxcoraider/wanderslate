// Saves the demo diary's route map as a static JPEG (public/demo/map.jpg), so /demo calls no API.
// The API returns a ~1 MB PNG; macOS `sips` re-encodes it as a ~360 KB JPEG (the map has no transparency).
// Usage: npx tsx --env-file=.env.local --conditions=react-server scripts/demo-map.mts
import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { demoBook } from "@/lib/demo-book";
import { staticRouteMap } from "@/server/location";

const map = demoBook().pages.find((p) => p.kind === "map");
if (!map || map.kind !== "map") throw new Error("demo has no map page");
const png = "public/demo/map.tmp.png";
writeFileSync(png, Buffer.from(await staticRouteMap(map.points, "page")));
execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "80", png, "--out", "public/demo/map.jpg"], { stdio: "ignore" });
rmSync(png);
console.log("saved public/demo/map.jpg");
