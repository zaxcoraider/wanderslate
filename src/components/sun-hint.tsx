"use client";

import { useState } from "react";
import { goldenHourPlan, otherTimeZone, sunTimes } from "@/lib/sun";

const clock = (d: Date) =>
  d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/**
 * A one-line light tip for photographers: today's sunset, and when to set off so the last stop
 * lands in the golden hour. Worked out in the browser (it depends on the phone's clock).
 */
export function SunHint({
  position,
  minutes,
}: {
  position: [number, number];
  minutes: number;
}) {
  // Only ever mounted in the browser (the walk appears after scouting), so the clock read is safe.
  const [now] = useState(() => new Date());
  const [lng, lat] = position;
  const plan = goldenHourPlan(now, lat, lng, minutes);
  if (!plan) return null;
  const away = otherTimeZone(now, lng) ? " (your phone's time)" : "";
  let tip: string;
  if (!plan.tooLate)
    tip = `Leave by ${clock(plan.startForSunset)} to reach your last stop in the golden hour.`;
  else {
    const tomorrow = sunTimes(new Date(now.getTime() + 86_400_000), lat, lng);
    tip = tomorrow
      ? `Too late for a sunset finish today. Tomorrow's sunrise is ${clock(tomorrow.sunrise)}: soft light and quiet streets.`
      : "Too late for a sunset finish today.";
  }
  return (
    <p className="mt-3 border-l-4 border-tape pl-3 text-sm">
      <span className="title">☀ Sunset today {clock(plan.sunset)}</span>
      {away}. {tip}
    </p>
  );
}
