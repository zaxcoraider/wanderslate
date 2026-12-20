// Does a nearby Wikipedia article describe this exact stop? A wrong building is worse than a map, so the match
// is strict: the article's main name must be part of the stop's name, the stop's last word ("Church", "Tower",
// "Fountain") must be in the article title, and most of the stop's words must appear.

const FILLER = new Set(["the", "of", "and", "a", "an", "at", "in", "former", "old", "hong", "kong", "sar"]);

function words(text: string): string[] {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !FILLER.has(w));
}

export function namesMatch(stop: string, title: string): boolean {
  const mine = words(stop);
  const main = words(title.split(/[,(]/)[0] ?? "");
  const all = new Set(words(title));
  if (mine.length === 0 || main.length === 0) return false;
  const have = new Set(mine);
  if (!main.every((w) => have.has(w))) return false;
  if (!all.has(mine[mine.length - 1]!)) return false;
  return mine.filter((w) => all.has(w)).length / mine.length >= 0.6;
}

/** Only real photos: JPEGs (PNG/SVG files on Wikipedia are mostly logos, maps and drawings). */
export function isPhotoFile(name: string) {
  return /\.jpe?g$/i.test(name);
}

/** Free licences we can show with a credit line. */
export function isFreeLicence(short: string) {
  return /^(CC BY(-SA)? \d|CC0|Public domain)/i.test(short.trim());
}
