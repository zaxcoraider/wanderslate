// Scene titles sit right under the place name, so repeating the place ("The Start: Lei Cheng Uk Han Tomb
// Museum") only makes the title long and squeezes the photo. This trims the place back out.

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "The Start: Kew Gardens" → "The Start"; "Lost at Kew Gardens" → "Lost". Keeps the title if nothing is left. */
export function sceneTitle(title: string, landmark: string): string {
  const t = title.trim();
  const place = landmark.trim();
  if (place.length < 3) return t;
  const p = escape(place);
  const trimmed = t
    .replace(new RegExp(`\\s*[:\\-–—|,]\\s*(?:the\\s+)?${p}\\s*$`, "i"), "")
    .replace(new RegExp(`^(?:the\\s+)?${p}\\s*[:\\-–—|,]\\s*`, "i"), "")
    .replace(new RegExp(`\\s+(?:at|in|by|near|on|inside|outside|beside)\\s+(?:the\\s+)?${p}\\s*$`, "i"), "")
    .trim();
  return trimmed.length >= 2 ? trimmed[0]!.toUpperCase() + trimmed.slice(1) : t;
}
