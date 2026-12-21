import { test } from "node:test";
import assert from "node:assert/strict";
import { coarse, weatherTips } from "../src/lib/weather";

const base = { rain: 0, hot: 22, cold: 15, cloud: 10, wind: 10 };

test("rain puts covered stops first and offers the umbrella as a prop", () => {
  const t = weatherTips({ ...base, rain: 80 });
  assert.match(t.headline, /Rain likely \(80%\)/);
  assert.match(t.tips[0]!, /covered/);
});

test("clear, cloudy, hot, cold and windy each give their own advice, two tips at most", () => {
  assert.equal(weatherTips(base).headline, "Clear skies");
  assert.equal(weatherTips({ ...base, cloud: 90 }).headline, "Cloudy, soft light");
  assert.match(weatherTips({ ...base, hot: 34 }).tips.join(" "), /water/);
  assert.match(weatherTips({ ...base, cold: -2 }).tips.join(" "), /-2°C/);
  assert.ok(weatherTips({ ...base, rain: 90, hot: 35, wind: 50 }).tips.length <= 2);
});

test("positions are rounded to about 10 km before leaving our server", () => {
  assert.equal(coarse(22.28156), 22.3);
  assert.equal(coarse(-33.86882), -33.9);
});
