import type { StoryStyle } from "./schemas";

// Watercolor frame art per style (public/frames/<style>-cover.jpg and <style>-page.jpg).
// Original art made by the builder; list a style here only once both files are in public/frames.
// Styles not listed get a simple drawn border instead.
const WITH_ART: readonly StoryStyle[] = [];

export function frameArt(style: StoryStyle, kind: "cover" | "page"): string | null {
  return WITH_ART.includes(style) ? `/frames/${style}-${kind}.jpg` : null;
}
