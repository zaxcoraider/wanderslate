// Sunrise and sunset for a day and place, from the standard NOAA solar equations (accurate to a
// minute or two away from the poles). Returns null for days with no sunrise or no sunset.

const rad = Math.PI / 180;

export type SunTimes = { sunrise: Date; sunset: Date };

export function sunTimes(day: Date, lat: number, lng: number): SunTimes | null {
  // Days since J2000 at local solar noon for this longitude.
  const midnight = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
  const n = Math.round((midnight - Date.UTC(2000, 0, 1, 12)) / 86_400_000) - lng / 360;
  const M = (357.5291 + 0.98560028 * n) % 360; // mean anomaly
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const L = (M + C + 180 + 102.9372) % 360; // ecliptic longitude
  const noon = 2451545 + n + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad); // Julian date
  const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.44 * rad));
  const cosH = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
  if (cosH < -1 || cosH > 1) return null;
  const half = Math.acos(cosH) / rad / 360; // half the day, in days
  const toDate = (jd: number) => new Date((jd - 2440587.5) * 86_400_000);
  return { sunrise: toDate(noon - half), sunset: toDate(noon + half) };
}

/**
 * Plain advice for a walk of `minutes`: when to set off so the last stop lands in the golden hour
 * before sunset, or the first stop at sunrise. Times are shown in the phone's own time zone.
 */
export function goldenHourPlan(now: Date, lat: number, lng: number, minutes: number) {
  const sun = sunTimes(now, lat, lng);
  if (!sun) return null;
  const startForSunset = new Date(sun.sunset.getTime() - (minutes + 20) * 60_000);
  return { ...sun, startForSunset, tooLate: startForSunset.getTime() < now.getTime() };
}

/**
 * True when the phone's clock may not be in the place's time zone (planning from home): the clock
 * offset is more than 1.5 hours from the sun's offset at that longitude. A false alarm only adds a
 * harmless "(your phone's time)" label, so it errs on the side of saying it.
 */
export function otherTimeZone(now: Date, lng: number) {
  return Math.abs(-now.getTimezoneOffset() / 60 - lng / 15) > 1.5;
}
