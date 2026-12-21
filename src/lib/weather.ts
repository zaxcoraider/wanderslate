// Weather-aware shooting tips. The numbers come from Open-Meteo (through /api/weather); the advice is ours.

export type Forecast = {
  /** Highest chance of rain (%) over the next hours of the walk. */
  rain: number;
  /** Warmest and coldest temperature (°C) over those hours. */
  hot: number;
  cold: number;
  /** Average cloud cover (%). */
  cloud: number;
  /** Strongest wind (km/h). */
  wind: number;
};

/** Up to two short tips, most useful first. Never about how people look; only light, cover, comfort and props. */
export function weatherTips(f: Forecast): { headline: string; tips: string[] } {
  const tips: string[] = [];
  let headline: string;
  if (f.rain >= 60) {
    headline = `Rain likely (${f.rain}%)`;
    tips.push("Do covered stops first: arcades, gates, cafés, station halls.");
    tips.push("An umbrella is a great prop, and wet streets give lovely reflections.");
  } else if (f.rain >= 30) {
    headline = `Showers possible (${f.rain}%)`;
    tips.push("Shoot the open-air stops early and keep a covered one for later.");
  } else if (f.cloud >= 70) {
    headline = "Cloudy, soft light";
    tips.push("Even light is kind for faces and close details. Keep plain sky out of the top of the frame.");
  } else {
    headline = "Clear skies";
    tips.push("Midday sun is harsh: stand in open shade, or face away from the sun for even light on faces.");
  }
  if (f.hot >= 30) tips.push(`Up to ${Math.round(f.hot)}°C: carry water and plan a shade break.`);
  else if (f.cold <= 3) tips.push(`Down to ${Math.round(f.cold)}°C: gloves off only for the shot, and keep a spare phone battery warm.`);
  if (f.wind >= 35) tips.push("Windy: hold hats and paper props, and brace the phone against something steady.");
  return { headline, tips: tips.slice(0, 2) };
}

/** Rounds a position to about 10 km, so the weather service never learns where exactly someone is. */
export function coarse(v: number) {
  return Math.round(v * 10) / 10;
}
