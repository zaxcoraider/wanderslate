/** Walking directions to a spot in the phone's map app (Google Maps opens its app on Android and iPhone, else the web). */
export function directionsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${lat}%2C${lng}`;
}

/** The whole walk in the phone's map app, stops in order (Google Maps takes up to nine stops between the ends). */
export function routeUrl(stops: { position: [number, number] }[]) {
  const at = ([lng, lat]: [number, number]) => `${lat}%2C${lng}`;
  const first = stops[0];
  const last = stops.at(-1);
  if (!first || !last) return null;
  const middle = stops.slice(1, -1).slice(0, 9).map((p) => at(p.position));
  return (
    `https://www.google.com/maps/dir/?api=1&travelmode=walking&origin=${at(first.position)}&destination=${at(last.position)}` +
    (middle.length ? `&waypoints=${middle.join("%7C")}` : "")
  );
}
