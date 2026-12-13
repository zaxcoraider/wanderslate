// Saves the demo diary's route map as a static PNG (public/demo/map.png), so /demo calls no API.
// Usage: npx tsx --env-file=.env.local --conditions=react-server scripts/demo-map.mts
import { writeFileSync } from "node:fs";
import { demoBook } from "@/lib/demo-book";
import { staticRouteMap } from "@/server/location";

const map = demoBook().pages.find((p) => p.kind === "map");
if (!map || map.kind !== "map") throw new Error("demo has no map page");
writeFileSync("public/demo/map.png", Buffer.from(await staticRouteMap(map.points, "page")));
console.log("saved public/demo/map.png");
