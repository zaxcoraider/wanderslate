"use client";

import { useEffect, useState } from "react";
import { weatherTips, type Forecast } from "@/lib/weather";

/** Weather for the next hours of the walk, as shooting advice. Quietly hidden when the weather can't be read. */
export function WeatherHint({ position, minutes }: { position: [number, number]; minutes: number }) {
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [lng, lat] = position;
  const hours = Math.min(12, Math.max(1, Math.ceil(minutes / 60)));
  useEffect(() => {
    let live = true;
    fetch(`/api/weather?lat=${lat}&lng=${lng}&hours=${hours}`)
      .then((r) => r.json())
      .then((r) => live && r?.ok && setForecast(r.forecast))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [lat, lng, hours]);
  if (!forecast) return null;
  const { headline, tips } = weatherTips(forecast);
  return (
    <div className="notice mt-3">
      <p className="title">
        ☁ {headline} · {Math.round(forecast.cold)}–{Math.round(forecast.hot)}°C
      </p>
      <ul className="mt-1 space-y-0.5">
        {tips.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-slate">Next {hours} h, from Open-Meteo.</p>
    </div>
  );
}
