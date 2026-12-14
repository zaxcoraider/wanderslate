/** Walking directions to a spot in the phone's map app (Google Maps opens its app on Android and iPhone, else the web). */
export function directionsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${lat}%2C${lng}`;
}
