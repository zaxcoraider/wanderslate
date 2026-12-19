import type { StoryStyle } from "./schemas";

export type DiaryRow = {
  id: string;
  title: string;
  place_name: string;
  style: StoryStyle;
  scene_count: number;
  status: "draft" | "shooting" | "assembled";
  cover_quote: string | null;
  place_lat: number | null;
  preferences?: unknown;
  created_at: string;
};

export type SceneRow = {
  id: string;
  order_index: number;
  landmark_name: string;
  landmark_lat: number | null;
  landmark_lng: number | null;
  scene_title: string;
  story_beat: string | null;
  pose: string | null;
  angle: string | null;
  expression: string | null;
  prop: string | null;
  dialogue: string | null;
  original_card?: unknown;
  kept_photo_id?: string | null;
  status: "todo" | "shot" | "approved";
};
