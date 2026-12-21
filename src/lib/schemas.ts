import { z } from "zod";

export const STORY_STYLES = ["adventure", "heist", "romance", "mystery", "comedy", "scifi"] as const;
export type StoryStyle = (typeof STORY_STYLES)[number];

export const STYLE_INFO: Record<StoryStyle, { name: string; tagline: string }> = {
  heist: { name: "Heist", tagline: "A case file. You're casing the city." },
  romance: { name: "Romance", tagline: "Pressed flowers and letters home." },
  mystery: { name: "Mystery", tagline: "Noir panels. Someone is watching." },
  adventure: { name: "Adventure", tagline: "A map, a quest, and a treasure at the end." },
  comedy: { name: "Comedy", tagline: "Everything goes wrong, beautifully." },
  scifi: { name: "Sci-fi", tagline: "A time traveller discovers the city." },
};

export const SCENE_MIN = 4;
export const SCENE_MAX = 8;

export const newDiarySchema = z.object({
  place_name: z.string().trim().min(2, "Type where you're going: a city, area or landmark.").max(200),
  style: z.enum(STORY_STYLES),
  scene_count: z.number().int().min(SCENE_MIN).max(SCENE_MAX),
  place_lat: z.number().min(-90).max(90).nullable(),
  place_lng: z.number().min(-180).max(180).nullable(),
});
export type NewDiary = z.infer<typeof newDiarySchema>;

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
/** The small review copy made in the browser (1024 px). */
export const SMALL_MAX_BYTES = 2 * 1024 * 1024;
/** Extra shots: bonus photos per scene, besides the main take. */
export const EXTRAS_PER_SCENE = 4;

export const uploadRequestSchema = z.object({
  scene_id: z.uuid(),
  content_type: z.enum(PHOTO_TYPES),
  size: z.number().int().positive().max(PHOTO_MAX_BYTES),
  small_size: z.number().int().positive().max(SMALL_MAX_BYTES),
});
