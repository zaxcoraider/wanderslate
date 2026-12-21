import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { fail, ok } from "@/server/http";
import { coarse, type Forecast } from "@/lib/weather";

export const dynamic = "force-dynamic";

const query = z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180), hours: z.coerce.number().int().min(1).max(12).default(4) });

const answer = z.object({
  hourly: z.object({
    time: z.array(z.string()),
    precipitation_probability: z.array(z.number().nullable()),
    temperature_2m: z.array(z.number().nullable()),
    cloud_cover: z.array(z.number().nullable()),
    wind_speed_10m: z.array(z.number().nullable()),
  }),
  current: z.object({ time: z.string() }),
});

/**
 * GET ?lat&lng&hours → the next few hours' weather for a walk (Open-Meteo, free, no key).
 * The position is rounded to ~10 km first, and nothing about the person is sent. Cached for 30 minutes.
 */
export async function GET(request: Request) {
  if (!(await getServerUser())) return fail(401, "signed_out", "Reload the page.");
  const q = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) return fail(400, "bad_request", "Check the place.");
  const { hours } = q.data;
  const params = new URLSearchParams({
    latitude: String(coarse(q.data.lat)),
    longitude: String(coarse(q.data.lng)),
    hourly: "precipitation_probability,temperature_2m,cloud_cover,wind_speed_10m",
    current: "temperature_2m",
    forecast_days: "2",
    timezone: "auto",
  });
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(5000), next: { revalidate: 1800 } });
    if (!res.ok) throw new Error(`open-meteo ${res.status}`);
    const data = answer.parse(await res.json());
    const h = data.hourly;
    const start = Math.max(0, h.time.findIndex((t) => t >= data.current.time.slice(0, 13)));
    const pick = (a: (number | null)[]) => a.slice(start, start + hours).filter((n): n is number => n != null);
    const rain = pick(h.precipitation_probability), temp = pick(h.temperature_2m), cloud = pick(h.cloud_cover), wind = pick(h.wind_speed_10m);
    if (!temp.length) throw new Error("no hours");
    const forecast: Forecast = {
      rain: Math.max(0, ...rain),
      hot: Math.max(...temp),
      cold: Math.min(...temp),
      cloud: cloud.length ? cloud.reduce((a, b) => a + b, 0) / cloud.length : 0,
      wind: Math.max(0, ...wind),
    };
    return ok({ forecast });
  } catch (err) {
    console.error("weather failed", err);
    return fail(502, "weather_error", "Weather isn't available right now.");
  }
}
